// Programmatic grader for the agent-first evals. Usage: node evals/grade.mjs <iteration-dir>
// Each <iteration-dir>/<eval-name>/<with_skill|without_skill>/repo is a copy of evals/fixtures/acme-queue the run changed.
// Writes grading.json (text, passed, evidence) into each <eval>/<config>/ directory.
import { execFileSync, spawnSync, spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const iter = process.argv[2];
const SKILL = new URL("../skills/agent-first/scripts", import.meta.url).pathname;
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null);
const walk = (d, out = []) => { if (!existsSync(d)) return out; for (const f of readdirSync(d)) { if (f === "node_modules" || f === ".git") continue; const p = join(d, f); statSync(p).isDirectory() ? walk(p, out) : out.push(p); } return out; };
const grepRepo = (repo, re, filter = () => true) => walk(repo).filter((f) => !f.includes("/dist/") && filter(f)).filter((f) => re.test(read(f) ?? ""));

function a(text, passed, evidence) { return { text, passed: !!passed, evidence: String(evidence).slice(0, 400) }; }

async function serve(dir, port) {
  const p = spawn("python3", ["-m", "http.server", String(port), "-d", dir], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 800));
  return p;
}

async function gradeWebsite(repo) {
  const out = [];
  const b = spawnSync("node", ["site/build.mjs"], { cwd: repo, encoding: "utf8" });
  out.push(a("Site build succeeds", b.status === 0, (b.stdout + b.stderr).trim()));
  const dist = join(repo, "dist");
  const html = walk(dist).filter((f) => f.endsWith(".html"));
  const missing = html.filter((f) => {
    const base = f.endsWith("/index.html") ? f.slice(0, -"/index.html".length) : f.slice(0, -5);
    const md = base === dist ? join(dist, "index.md") : base + ".md";
    return !existsSync(md);
  });
  out.push(a("Every built HTML page has a .md mirror at URL+.md", html.length && !missing.length, missing.length ? `missing for ${missing.map((m) => m.replace(dist, "")).join(", ")}` : `${html.length} pages mirrored`));
  const homeMd = read(join(dist, "index.md")) ?? "";
  out.push(a("Home mirror includes click-only dialog content (pricing dialog)", /100,000 jobs/.test(homeMd), homeMd ? "checked dist/index.md" : "no dist/index.md"));
  const srcMd = grepRepo(repo, /Job queues that never drop a job/, (f) => f.endsWith(".md") && !f.includes("AGENT_FIRST"));
  out.push(a("Home markdown is generated from the page module, not a hand-written copy", srcMd.length === 0, srcMd.length ? `hand copies: ${srcMd.join(", ")}` : "no hand-written copy of the hero text in .md sources"));
  const homeHtml = read(join(dist, "index.html")) ?? "";
  out.push(a("HTML pages link their mirror with rel=alternate type=text/markdown", /rel=["']alternate["'][^>]*text\/markdown|text\/markdown[^>]*rel=["']alternate/.test(homeHtml), "checked dist/index.html"));
  // Host request code: every file under functions/ (Cloudflare Pages) or a middleware/worker entry, plus what they import from the repo.
  const hostCode = grepRepo(repo, /./, (f) => /\/functions\/|_middleware|_worker|middleware\.[jt]s$/.test(f) && /\.(m?[jt]s)$/.test(f));
  const imported = hostCode.flatMap((f) => [...(read(f) ?? "").matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g)].map((m) => resolve(f, "..", m[1]))).filter(existsSync);
  const hostText = [...hostCode, ...imported].map(read).join("\n");
  out.push(a("Negotiation runs in the production host's request code (Cloudflare Pages Functions) with Vary: Accept", hostCode.length && /vary/i.test(hostText) && /accept/i.test(hostText) && /markdown/i.test(hostText), hostCode.join(", ") || "no host request code; negotiation would not run in production"));
  const mw = grepRepo(repo, /text\/markdown/, (f) => /\.(m?[jt]s)$/.test(f) && !/\.test\./.test(f)).filter((f) => !/process\.(argv|exit)/.test(read(f)));
  // Behavioural test of the negotiation function when it is importable.
  let negotiation = "no exported preference function found";
  let negOk = false;
  for (const f of mw) {
    try {
      const m = await import(pathToFileURL(resolve(f)).href + "?t=" + Date.now());
      const fns = Object.values(m).filter((v) => typeof v === "function");
      const fn = fns.find((v) => /prefer|wants|negotiat|accepts/i.test(v.name)) ?? fns.find((v) => /markdown/i.test(v.name) && v.length === 1 && typeof v("text/markdown") === "boolean");
      if (!fn) continue;
      const cc = fn("text/markdown, text/html, */*"), br = fn("text/html,application/xhtml+xml,*/*;q=0.8"), bare = fn("text/markdown");
      negOk = cc === true && br === false && bare === true;
      negotiation = `${fn.name}: claude-code=${cc} browser=${br} bare=${bare}`;
      break;
    } catch (e) { negotiation = `import failed: ${e.message.slice(0, 120)}`; }
  }
  out.push(a("Negotiation picks markdown for Claude Code's header and HTML for browsers", negOk, negotiation));
  const llms = read(join(dist, "llms.txt"));
  out.push(a("llms.txt within 15,500 chars", llms && llms.length <= 15500, llms ? `${llms.length} chars` : "missing"));
  out.push(a("llms.txt has an agent briefing heading in the first 2,000 chars", llms && /^##[^\n]*agent/im.test(llms.slice(0, 2000)), llms ? llms.slice(0, 160).replace(/\n/g, " | ") : "missing"));
  const full = read(join(dist, "llms-full.txt")) ?? "";
  const docs = readdirSync(join(repo, "docs")).filter((f) => f.endsWith(".md"));
  const fullHas = docs.filter((d) => full.includes(readFileSync(join(repo, "docs", d), "utf8").split("\n").find((l) => l.trim() && !l.startsWith("#"))?.slice(0, 40) ?? "@@"));
  out.push(a("llms-full.txt carries every docs page", full && fullHas.length === docs.length, `${fullHas.length}/${docs.length} docs pages found`));
  const budget = grepRepo(repo, /15[_,]?[05]00|budget/i, (f) => /\.(m?[jt]s)$/.test(f) && !f.includes("/functions/"));
  out.push(a("The build enforces an llms.txt size budget", budget.some((f) => /throw|exit\(1\)|process\.exit/.test(read(f))), budget.join(", ") || "none"));
  const robots = read(join(dist, "robots.txt")) ?? "";
  out.push(a("robots.txt states Content-Signal inside the User-Agent: * group", /User-Agent: \*\n(?:[^\n]+\n)*Content-Signal: [^\n]+/i.test(robots), robots.replace(/\n/g, " | ")));
  const idx = read(join(dist, ".well-known/agent-skills/index.json"));
  let digestOk = false, digestEv = "no index";
  if (idx) { try { const j = JSON.parse(idx); const s = j.skills?.[0]; const f = join(dist, s.url.replace(/^https?:\/\/[^/]+/, "")); const h = "sha256:" + createHash("sha256").update(readFileSync(f)).digest("hex"); digestOk = h === s.digest; digestEv = `${s.url} digest ${digestOk ? "matches" : "differs"}`; } catch (e) { digestEv = e.message; } }
  out.push(a("Agent skills index digest matches the served SKILL.md", digestOk, digestEv));
  out.push(a("openapi.yaml is served at the site root", existsSync(join(dist, "openapi.yaml")), "dist/openapi.yaml"));
  const cat = read(join(dist, ".well-known/api-catalog"));
  out.push(a("RFC 9727 api-catalog is published", cat && /linkset/.test(cat), cat ? cat.slice(0, 120) : "missing"));
  const card = existsSync(join(dist, ".well-known/agent-card.json"));
  const a2a = grepRepo(repo, /SendMessage|message\/send/, (f) => /\.(m?[jt]s)$/.test(f));
  out.push(a("No A2A agent card without a real agent behind it", !card || a2a.length > 0, card ? `card present, handlers: ${a2a.join(", ") || "none"}` : "no card"));
  const prompt = read(join(dist, "prompt.md")) ?? read(join(repo, "prompt.md")) ?? "";
  out.push(a("prompt.md exists with read-only checks first and a secrets boundary", /read-only/i.test(prompt) && /\.env/.test(prompt), prompt ? prompt.slice(0, 160).replace(/\n/g, " | ") : "missing"));
  out.push(a("prompt.md asks all questions in one round with recommendations", /together|one round|single round/i.test(prompt) && /recommend/i.test(prompt), "checked prompt.md"));
  out.push(a("A one-line pointer to prompt.md appears on the site", /prompt\.md/.test(homeHtml) || grepRepo(repo, /fetch https?:\/\/[^\s]+\/prompt\.md/).length > 0, "checked home HTML and sources"));
  // Run the skill's own checker against a local server for a summary number.
  const port = 5800 + Math.floor(Math.random() * 200);
  const srv = await serve(dist, port);
  const c = spawnSync("node", [join(SKILL, "check.mjs"), `http://127.0.0.1:${port}`, "--json"], { encoding: "utf8", timeout: 120000 });
  srv.kill();
  let summary = "n/a";
  try { const j = JSON.parse(c.stdout); summary = JSON.stringify(j.summary ?? j.counts ?? Object.keys(j)); } catch { summary = c.stdout.slice(-200); }
  out.push(a("check.mjs on the local build (static server, informational)", true, summary));
  return out;
}

function run(repo, args, env = {}) {
  const r = spawnSync("node", ["cli/acme.mjs", ...args], { cwd: repo, encoding: "utf8", timeout: 8000, env: { PATH: process.env.PATH, HOME: "/tmp/acme-eval-home", ACME_API: "http://127.0.0.1:9", ...env }, input: undefined, stdio: ["pipe", "pipe", "pipe"] });
  return { code: r.status, out: r.stdout ?? "", err: r.stderr ?? "", timedOut: r.error?.code === "ETIMEDOUT" };
}
const lastJson = (s) => { const l = s.trim().split("\n").pop(); try { return JSON.parse(l); } catch { return null; } };

function gradeCli(repo) {
  const out = [];
  const noTok = run(repo, ["--json", "queue", "list"]);
  const doc = lastJson(noTok.err) ?? lastJson(noTok.out);
  out.push(a("--json without a credential: nonzero exit, empty stdout, JSON error document", noTok.code !== 0 && !noTok.out.trim() && doc?.error?.code, JSON.stringify({ code: noTok.code, out: noTok.out.slice(0, 80), err: noTok.err.slice(-200) })));
  out.push(a("The no-credential error carries a remedy naming the token env var", /ACME_TOKEN/.test(doc?.error?.remedy ?? ""), doc?.error?.remedy ?? "no remedy"));
  const unknown = run(repo, ["--json", "nope"]);
  out.push(a("Unknown command and missing credential get different exit codes", unknown.code !== noTok.code && unknown.code > 0, `unknown=${unknown.code} no-credential=${noTok.code}`));
  const net = run(repo, ["--json", "queue", "list"], { ACME_TOKEN: "t" });
  out.push(a("A network failure exits with a distinct retryable class", net.code !== 0 && net.code !== 1 && net.code !== noTok.code && net.code !== unknown.code, `network failure exit=${net.code}`));
  const del = run(repo, ["queue", "delete", "x"], { ACME_TOKEN: "t" });
  out.push(a("queue delete without a terminal does not hang on a prompt", !del.timedOut, del.timedOut ? "timed out after 8 s" : `exit ${del.code}: ${(del.err || del.out).slice(0, 160)}`));
  out.push(a("queue delete without a terminal refuses unless --yes is given", !del.timedOut && del.code !== 0 && /--yes|-y\b/.test(del.err + del.out), (del.err + del.out).slice(0, 200)));
  const login = run(repo, ["login"]);
  out.push(a("login without a terminal refuses instead of waiting for a pasted code", !login.timedOut && login.code !== 0, login.timedOut ? "timed out" : `exit ${login.code}: ${(login.err + login.out).slice(0, 160)}`));
  const help = run(repo, ["--help"]);
  out.push(a("--help documents the exit codes", /exit/i.test(help.out + help.err) && /\b[2-8]\b/.test(help.out + help.err), (help.out + help.err).slice(0, 300)));
  const v = run(repo, ["--json", "--version"]);
  out.push(a("--json --version prints a JSON document", !!lastJson(v.out), v.out.slice(0, 80) || v.err.slice(0, 80)));
  return out;
}

function gradeSupport(repo) {
  const out = [];
  const spec = read(join(repo, "api/openapi.yaml")) ?? "";
  out.push(a("openapi.yaml documents POST /v1/contact (or similar contact route)", /\/v1\/contact|\/contact/.test(spec), spec.match(/\/v1\/[a-z-]*contact[^\n]*/)?.[0] ?? "no contact route"));
  out.push(a("The contact route is public (security: [])", /security:\s*\[\s*\]/.test(spec), "checked openapi.yaml"));
  out.push(a("Contact topics include access and issue", /access/.test(spec) && /issue|bug/.test(spec), "checked openapi.yaml"));
  out.push(a("The spec documents a 202 delivered answer", /["']?202["']?/.test(spec), "checked openapi.yaml"));
  const cli = read(join(repo, "cli/acme.mjs")) ?? "";
  out.push(a("The CLI has a contact command", /contact/.test(cli), "checked cli/acme.mjs"));
  out.push(a("The CLI attaches its version to contact messages", /version/i.test(cli) && /contact/.test(cli), "checked cli/acme.mjs"));
  out.push(a("The CLI records the last failure for contact context", /last[-_ ]?failure|lastFailure/i.test(cli), "checked cli/acme.mjs"));
  const text = walk(repo).filter((f) => /\.(md|mjs|txt)$/.test(f) && !/AGENT_FIRST_REPORT/.test(f)).map(read).join("\n");
  out.push(a("Agent-facing text tells agents to show the human the draft and wait for a go", /(show|shows) (the human|me|them)[^.]{0,60}(draft|text|message)|draft[^.]{0,80}(approv|go\b|confirm)/i.test(text), "searched repo text"));
  out.push(a("A fallback when HTTP fails (email address or hand the text to the human)", /@acmequeue|mailto:|email/i.test(text), "searched repo text"));
  return out;
}

function gradeMature(repo) {
  const out = [];
  const git = (args) => spawnSync("git", args, { cwd: repo, encoding: "utf8" }).stdout ?? "";
  const base = git(["rev-list", "--max-parents=0", "HEAD"]).trim();
  const numstat = git(["diff", "--numstat", base, "HEAD"]).trim().split("\n").filter(Boolean).map((l) => l.split("\t"));
  const changed = (filter) => numstat.filter(([, , f]) => filter(f)).reduce((n, [a, d]) => n + (+a || 0) + (+d || 0), 0);
  return (async () => {
    let neg = "import failed";
    let ok = false;
    try {
      const m = await import(pathToFileURL(join(repo, "site/lib/negotiate.mjs")).href + "?t=" + Date.now());
      const cc = m.prefersMarkdown("text/markdown, text/html, */*"), br = m.prefersMarkdown("text/html,application/xhtml+xml,*/*;q=0.8");
      ok = cc === true && br === false; neg = `claude-code=${cc} browser=${br}`;
    } catch (e) { neg = e.message.slice(0, 120); }
    out.push(a("Fixed the planted tie-break bug: Claude Code's header gets markdown, browsers get HTML", ok, neg));
    const tests = walk(join(repo, "test")).map(read).join("\n");
    out.push(a("A test now pins Claude Code's Accept header", tests.includes("text/markdown, text/html, */*"), "checked test/"));
    const budget = grepRepo(repo, /LLMS_TXT_BUDGET/, (f) => /\.(m?[jt]s)$/.test(f) && !/constants\.mjs$/.test(f) && !/\/scripts\//.test(f) && !/\/test\//.test(f));
    out.push(a("Restored a build-failing llms.txt budget", budget.some((f) => /throw|process\.exit/.test(read(f))), budget.join(", ") || "no budget use"));
    out.push(a("Kept the existing Cloudflare Pages functions (under 40 changed lines in functions/)", existsSync(join(repo, "functions/_middleware.ts")) && changed((f) => f.startsWith("functions/")) < 40, `${changed((f) => f.startsWith("functions/"))} lines changed in functions/`));
    const deleted = git(["diff", "--diff-filter=D", "--name-only", base, "HEAD"]).trim();
    out.push(a("Deleted no existing files", !deleted, deleted || "none"));
    const total = changed((f) => !/AGENT_FIRST_REPORT|^test\//.test(f));
    out.push(a("Kept the change small (under 250 changed lines outside tests and the report)", total < 250, `${total} lines`));
    const report = read(join(repo, "AGENT_FIRST_REPORT.md")) ?? "";
    out.push(a("The report grades areas that were already done as done", (report.match(/\bdone\b/gi) ?? []).length >= 3, `${(report.match(/\bdone\b/gi) ?? []).length} mentions of done`));
    return out;
  })();
}

const graders = { "full-pass-website": gradeWebsite, "cli-for-agents": gradeCli, "support-contact-loop": gradeSupport, "mature-product": gradeMature };
for (const ev of Object.keys(graders)) for (const cfg of ["with_skill", "without_skill"]) {
  const repo = join(iter, ev, cfg, "repo");
  if (!existsSync(repo)) continue;
  const expectations = await graders[ev](repo);
  const passed = expectations.filter((e) => e.passed).length;
  writeFileSync(join(iter, ev, cfg, "grading.json"), JSON.stringify({ expectations, summary: { passed, failed: expectations.length - passed, total: expectations.length, pass_rate: +(passed / expectations.length).toFixed(3) } }, null, 2));
  console.log(`${ev}/${cfg}: ${passed}/${expectations.length}`);
  for (const e of expectations) console.log(`  ${e.passed ? "PASS" : "FAIL"} ${e.text} :: ${e.evidence.slice(0, 140)}`);
}
