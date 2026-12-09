// Renders the site to dist/. Page copy lives in site/pages/*.mjs and docs in
// docs/*.md; every markdown mirror is generated from those same modules,
// never a second copy of the text. The build fails when a mirror is missing,
// when the home sections drift from the mirror's exported order, or when a
// mirror outgrows the truncation budget.
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { home, homeMarkdown, homeSectionOrder } from "./pages/home.mjs";
import { pricing, pricingMarkdown } from "./pages/pricing.mjs";
import { contact, contactHtml, contactMarkdown } from "./pages/contact.mjs";
import { why, whyHtml, whyMarkdown } from "./pages/why.mjs";
import { SITE_ORIGIN, PRODUCT, API_ORIGIN, PAGE_BUDGET, BRIEFING_WINDOW, CACHE_AGENT } from "./lib/constants.mjs";
import { mirrorPathFor } from "./lib/negotiate.mjs";
import { briefingMarkdown } from "./lib/briefing.mjs";
import { assembleLlmsTxt, assembleLlmsFull, demoteHeadings } from "./lib/corpus.mjs";
import { SKILL_NAME, SKILL_DESCRIPTION, skillMarkdown } from "./lib/skill.mjs";
import { authMarkdown } from "./lib/authmd.mjs";
import { ALWAYS_RULES } from "./lib/briefing.mjs";
import { POINTER_LINE, promptMarkdown } from "./lib/onboarding.mjs";

const out = new URL("../dist/", import.meta.url);
rmSync(fileURLToPath(out), { recursive: true, force: true });
const write = (path, content) => { const f = new URL(path, out); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, content); };

// The agent directive at the top of every page: it describes the markdown
// surface and links llms.txt, so agents that fetch HTML by default still
// find the markdown path. Description, not instruction.
const layout = (title, body, mirrorPath) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
${mirrorPath ? `<link rel="alternate" type="text/markdown" href="${SITE_ORIGIN}${mirrorPath}">` : ""}
<link rel="describedby" href="${SITE_ORIGIN}/llms.txt">
<link rel="stylesheet" href="/style.css"><script src="/analytics.js"></script></head>
<body><nav><a href="/">Acme Queue</a> <a href="/pricing">Pricing</a> <a href="/docs">Docs</a> <a href="/contact">Contact</a></nav>
<main><p class="agent-surface"><a href="${SITE_ORIGIN}/llms.txt">llms.txt</a> is the markdown index of this site. Every page also exists as plain markdown at the same URL plus <code>.md</code>, and pages answer <code>Accept: text/markdown</code> with it.${mirrorPath ? ` This page's mirror is <a href="${SITE_ORIGIN}${mirrorPath}">${mirrorPath.slice(1)}</a>.` : ""}</p>
${body}</main><footer>© Acme Queue</footer></body></html>`;

// The docs sidebar order, validated against the docs directory so a renamed
// or added page fails the build until the order follows.
const docsOrder = ["quickstart", "queues", "jobs", "api", "auth"];
const docsDir = new URL("../docs/", import.meta.url);
const docFiles = readdirSync(docsDir).filter(f => f.endsWith(".md")).sort();
const bySlug = new Map(docFiles.map(f => [f.replace(/\.md$/, ""), f]));
for (const slug of docsOrder) {
  if (!bySlug.has(slug)) throw new Error(`the docs sidebar lists ${slug} but docs/${slug}.md does not exist`);
}
for (const f of docFiles) {
  if (!docsOrder.includes(f.replace(/\.md$/, ""))) throw new Error(`docs/${f} is not in the sidebar order (${docsOrder.join(", ")}); add it or drop the file`);
}

const inline = s => s.replace(/`([^`]+)`/g, "<code>$1</code>");
const mdToHtml = s => s.trim().split(/\n{2,}/).map(block => {
  const h = block.match(/^(#{1,6}) (.*)$/s);
  if (h) return `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
  return `<p>${inline(block).replace(/\n/g, " ")}</p>`;
}).join("\n");

const docsMeta = docsOrder.map(slug => {
  let markdown = readFileSync(new URL(bySlug.get(slug), docsDir), "utf8");
  // The quickstart is where a person starts, so it carries the one-line
  // pointer to the onboarding prompt — the exported constant, never a copy
  // of the steps. It flows into the HTML page and the mirror alike.
  if (slug === "quickstart") markdown = `${markdown.trimEnd()}\n\n${POINTER_LINE}\n`;
  const title = (markdown.match(/^# (.+)$/m) ?? [])[1]?.trim() ?? slug;
  const firstPara = markdown.trim().split(/\n{2,}/).map(b => b.trim()).find(b => b && !b.startsWith("#")) ?? "";
  const description = firstPara.replace(/`([^`]+)`/g, "$1").replace(/\s+/g, " ").trim();
  const route = `/docs/${slug}`;
  return { route, title, description, markdown, mirrorUrl: SITE_ORIGIN + mirrorPathFor(route) };
});

// The home mirror opens with the agent briefing: whatever an agent must act
// on goes in the first screen of the file, and index.md is one of the two
// files an agent reads first.
const indexMarkdown = [
  `# ${PRODUCT}`,
  "",
  `> For the complete documentation index, see [llms.txt](${SITE_ORIGIN}/llms.txt). This page's HTML version: ${SITE_ORIGIN}/`,
  "",
  "## For agents",
  "",
  home.hero.sub,
  "",
  briefingMarkdown(),
  "",
  demoteHeadings(homeMarkdown()).trim(),
  "",
].join("\n");

const docsIndexDescription = "Every docs page, in reading order.";
const docsIndexMarkdown = `# Docs\n\n${docsIndexDescription}\n\n${docsMeta.map(d => `- [${d.title}](${d.mirrorUrl}): ${d.description}`).join("\n")}\n`;

// The page registry: one record per page, read by the HTML render, the mirror
// write and every post-build check below.
const pages = [
  {
    route: "/",
    title: home.title,
    description: home.hero.sub,
    markdown: indexMarkdown,
    html: layout(home.title, `<h1>${home.hero.heading}</h1><p>${home.hero.sub}</p>
<p class="start-here"><a href="${SITE_ORIGIN}/prompt.md">${POINTER_LINE}</a></p>
${home.features.map(f => `<section><h2>${f.name}</h2><p>${f.body}</p></section>`).join("\n")}
<button onclick="document.getElementById('p').showModal()">See pricing</button><dialog id="p">${home.pricingDialog}</dialog>`, mirrorPathFor("/")),
  },
  {
    route: "/docs",
    title: "Docs",
    description: docsIndexDescription,
    markdown: docsIndexMarkdown,
    html: layout("Docs", `<h1>Docs</h1><p>${docsIndexDescription}</p><ul>${docsMeta.map(d => `<li><a href="${d.route}">${d.title}</a></li>`).join("")}</ul>`, mirrorPathFor("/docs")),
  },
  ...docsMeta.map(d => ({
    ...d,
    html: layout(d.title, mdToHtml(d.markdown), mirrorPathFor(d.route)),
  })),
  {
    route: pricing.route,
    title: pricing.title,
    description: pricing.description,
    markdown: pricingMarkdown(),
    html: layout(pricing.title, `<h1>Pricing</h1><p>${pricing.description}</p>${pricing.plans.map(p => `<div class="plan"><h2>${p.name}</h2><p>${p.price}</p><p>${p.jobs}</p><p>${p.note}</p></div>`).join("")}`, mirrorPathFor(pricing.route)),
  },
  {
    route: contact.route,
    title: contact.title,
    description: contact.description,
    markdown: contactMarkdown(),
    html: layout(contact.title, contactHtml(), mirrorPathFor(contact.route)),
  },
  {
    route: why.route,
    title: why.title,
    description: why.description,
    markdown: whyMarkdown(),
    html: layout(why.title, whyHtml(), mirrorPathFor(why.route)),
  },
];

// Section-order guard: the page's in-flow sections must match the mirror's
// exported order, or the build fails until the mirror follows.
const flowSections = [...home.features.map(f => f.name), "Pricing"];
if (flowSections.join("|") !== homeSectionOrder.join("|")) {
  throw new Error(`home page sections are ${flowSections.join(", ")} but the mirror exports ${homeSectionOrder.join(", ")}; update homeSectionOrder and homeMarkdown together`);
}

// Every mirror but the home opens with the one-line pointer to the index
// near the top: agents that guess a mirror path find their way back from
// the page itself. The home mirror carries the full briefing instead.
const mirrorDirective = `> For the complete documentation index, see [llms.txt](${SITE_ORIGIN}/llms.txt).`;
for (const p of pages) {
  const mirror = mirrorPathFor(p.route);
  if (!mirror) throw new Error(`page ${p.route} has no mirror rule`);
  const mirrorText = p.route === "/"
    ? p.markdown
    : p.markdown.replace(/^(#\s.+)$/m, m => `${m}\n\n${mirrorDirective}`);
  if (mirrorText.length > PAGE_BUDGET) throw new Error(`the mirror of ${p.route} is ${mirrorText.length} characters, over the ${PAGE_BUDGET} truncation budget; split the page`);
  const htmlPath = p.route === "/" ? "index.html" : `${p.route.replace(/^\//, "")}/index.html`;
  write(htmlPath, p.html);
  write(mirror.slice(1), mirrorText.endsWith("\n") ? mirrorText : mirrorText + "\n");
}

// llms.txt: the index an agent loads whole to route. One line per page with
// a description; the generator throws past the budget and says where to trim.
const directive = `Every link below serves plain markdown. The markdown mirror of any docs page is at \`${SITE_ORIGIN}/docs/<path>.md\`, and a page with a mirror also answers \`Accept: text/markdown\` with it.`;
const llmsSections = [
  {
    heading: "Docs",
    items: [
      { title: "Docs index", url: `${SITE_ORIGIN}/docs.md`, summary: docsIndexDescription },
      ...docsMeta.map(d => ({ title: d.title, url: d.mirrorUrl, summary: d.description })),
    ],
  },
  { heading: "Pricing", items: [{ title: "Pricing", url: `${SITE_ORIGIN}/pricing.md`, summary: pricing.description }] },
  { heading: "Get in touch", items: [{ title: "Contact", url: `${SITE_ORIGIN}/contact.md`, summary: contact.description }] },
  {
    heading: "About",
    items: [
      { title: `${PRODUCT} home`, url: `${SITE_ORIGIN}/index.md`, summary: home.hero.sub },
      { title: why.title, url: `${SITE_ORIGIN}/why.md`, summary: why.description },
    ],
  },
  {
    heading: "Optional",
    items: [
      { title: "Complete documentation in one file", url: `${SITE_ORIGIN}/llms-full.txt`, summary: "Every page above, in full" },
      { title: "MCP server card", url: `${SITE_ORIGIN}/.well-known/mcp/server-card.json`, summary: "The read-only docs server's card" },
    ],
  },
];
const llmsTxt = assembleLlmsTxt({ product: PRODUCT, oneLiner: home.hero.sub, directive, briefing: briefingMarkdown(), sections: llmsSections });
write("llms.txt", llmsTxt);

// llms-full.txt: every page in full through the same pure assembler. Exempt
// from the per-page budget: a corpus is meant to be fetched in parts.
const fullHeader = `This file carries every page of the ${PRODUCT} site in full markdown, for tools that want one fetch. The index with the agent briefing is at ${SITE_ORIGIN}/llms.txt. ${PRODUCT} has a free plan and no early-access gate.`;
const llmsFull = assembleLlmsFull({
  product: PRODUCT,
  oneLiner: home.hero.sub,
  header: fullHeader,
  pages: [
    { title: `${PRODUCT} home`, url: `${SITE_ORIGIN}/`, mirrorUrl: `${SITE_ORIGIN}/index.md`, description: home.hero.sub, markdown: homeMarkdown() },
    { title: "Docs", url: `${SITE_ORIGIN}/docs`, mirrorUrl: `${SITE_ORIGIN}/docs.md`, description: docsIndexDescription, markdown: docsIndexMarkdown },
    ...docsMeta.map(d => ({ title: d.title, url: `${SITE_ORIGIN}${d.route}`, mirrorUrl: d.mirrorUrl, description: d.description, markdown: d.markdown })),
    { title: pricing.title, url: `${SITE_ORIGIN}${pricing.route}`, mirrorUrl: SITE_ORIGIN + mirrorPathFor(pricing.route), description: pricing.description, markdown: pricingMarkdown() },
    { title: contact.title, url: `${SITE_ORIGIN}${contact.route}`, mirrorUrl: SITE_ORIGIN + mirrorPathFor(contact.route), description: contact.description, markdown: contactMarkdown() },
    { title: why.title, url: `${SITE_ORIGIN}${why.route}`, mirrorUrl: SITE_ORIGIN + mirrorPathFor(why.route), description: why.description, markdown: whyMarkdown() },
  ],
});
write("llms-full.txt", llmsFull);

// The briefing must start within the first screen of the two files an agent
// reads first; agents cut bodies off and act on what they see.
for (const [name, text] of [["llms.txt", llmsTxt], ["index.md", indexMarkdown]]) {
  const at = text.indexOf("## For agents");
  if (at < 0 || at > BRIEFING_WINDOW) {
    throw new Error(`${name}: "## For agents" must start within the first ${BRIEFING_WINDOW} characters; it starts at ${at < 0 ? "no position" : at}`);
  }
}

// robots.txt: allow everything, state the AI preferences as a Content-Signal
// inside the User-Agent: * group, and point at the sitemap. The signals are
// all yes: the product wants to be found, used and learned from.
write("robots.txt", `User-agent: *\nAllow: /\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);

// sitemap.xml: absolute canonical URLs, deduped by route, with lastModified
// only where a real date exists — the file's date in git. Omit rather than
// fake it.
const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const pageSources = {
  "/": "site/pages/home.mjs",
  "/docs": "docs",
  "/pricing": "site/pages/pricing.mjs",
  "/contact": "site/pages/contact.mjs",
  "/why": "site/pages/why.mjs",
};
for (const d of docsMeta) pageSources[d.route] = `docs/${d.route.slice("/docs/".length)}.md`;
const gitDate = rel => {
  try {
    const d = execFileSync("git", ["log", "-1", "--format=%cd", "--date=short", "--", rel], { cwd: repoRoot, encoding: "utf8" }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
  } catch {
    return null;
  }
};
const sitemapUrls = pages.map(p => {
  const date = gitDate(pageSources[p.route] ?? "");
  return `  <url>\n    <loc>${SITE_ORIGIN}${p.route}</loc>${date ? `\n    <lastmod>${date}</lastmod>` : ""}\n  </url>`;
});
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.join("\n")}\n</urlset>\n`);

// openapi.yaml at the site root: the spec stays the one source for routes,
// parameters and responses. The card version comes from it; the build fails
// without it.
const openapiText = readFileSync(new URL("../api/openapi.yaml", import.meta.url), "utf8");
const versionMatch = openapiText.match(/info:\s*\{[^}]*version:\s*["']?([\w.-]+)/);
if (!versionMatch) throw new Error("api/openapi.yaml has no info.version; the MCP server card and the A2A card need it");
const API_VERSION = versionMatch[1];
write("openapi.yaml", openapiText);

// SKILL.md: installable product skill plus the discovery index whose digest
// is computed from the exact bytes served at both paths.
const skillText = skillMarkdown();
const frontmatter = skillText.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
if (!frontmatter) throw new Error("SKILL.md frontmatter did not parse; the skills index needs a name and a description");
const [, skillName, skillDescription] = frontmatter;
if (skillName !== SKILL_NAME || skillDescription !== SKILL_DESCRIPTION) throw new Error("SKILL.md frontmatter drifted from the skill module");
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(skillName) || skillName.length > 64) throw new Error(`the skill name "${skillName}" is not lowercase kebab-case or is over 64 characters`);
if (skillDescription.length < 1 || skillDescription.length > 1024) throw new Error(`the skill description is ${skillDescription.length} characters; it must be 1 to 1024`);
write("SKILL.md", skillText);
const skillUrl = `/.well-known/agent-skills/${skillName}/SKILL.md`;
write(skillUrl.slice(1), skillText);
const skillDigest = `sha256:${createHash("sha256").update(skillText).digest("hex")}`;
write(".well-known/agent-skills/index.json", `${JSON.stringify({
  $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
  skills: [{ name: skillName, type: "skill-md", description: skillDescription, url: skillUrl, digest: skillDigest }],
}, null, 2)}\n`);

// The MCP server card, SEP-2127 shape. No product MCP server exists yet, so
// the card describes the open read-only docs server the site actually runs;
// the product API server is a follow-up. The schema leaves tools to runtime
// listing, so no tools are listed here.
const productSlug = PRODUCT.toLowerCase().replace(/\s+/g, "-");
const serverCardDescription = `Read-only docs search and page reader for ${PRODUCT}.`;
if (serverCardDescription.length > 100) throw new Error("the MCP server card description is over 100 characters");
write(".well-known/mcp/server-card.json", `${JSON.stringify({
  $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: `${new URL(SITE_ORIGIN).hostname.split(".").reverse().join(".")}/${productSlug}`,
  version: API_VERSION,
  description: serverCardDescription,
  remotes: [{ type: "streamable-http", url: `${SITE_ORIGIN}/mcp` }],
}, null, 2)}\n`);

// The RFC 9727 API catalog: one linkset entry, anchored at the API endpoint,
// with the spec and the human docs as service-desc and service-doc.
write(".well-known/api-catalog", `${JSON.stringify({
  linkset: [{
    anchor: API_ORIGIN,
    "service-desc": [{ href: `${SITE_ORIGIN}/openapi.yaml`, type: "application/yaml" }],
    "service-doc": [{ href: `${SITE_ORIGIN}/docs/api`, type: "text/html" }],
  }],
}, null, 2)}\n`);

// auth.md: how a person signs in, how a script or CI gets a credential and
// how to request access. The sign-in steps are the skill's.
write("auth.md", authMarkdown());

// The A2A agent card: published because a real read-only agent answers at
// the advertised URL — the docs search the MCP server runs, no model, no
// state, no sign-in.
write(".well-known/agent-card.json", `${JSON.stringify({
  name: `${PRODUCT} docs agent`,
  description: `Read-only docs search for ${PRODUCT}. No sign-in needed. To act on an account, use the acme CLI or the HTTP API at ${API_ORIGIN}.`,
  supportedInterfaces: [{ url: `${SITE_ORIGIN}/a2a`, protocolBinding: "JSONRPC", protocolVersion: "1.0" }],
  provider: { organization: PRODUCT, url: SITE_ORIGIN },
  version: API_VERSION,
  documentationUrl: `${SITE_ORIGIN}/llms.txt`,
  capabilities: { streaming: false, pushNotifications: false },
  defaultInputModes: ["text/plain"],
  defaultOutputModes: ["text/plain"],
  skills: [{
    id: "docs-search",
    name: "Docs search",
    description: `Searches the ${PRODUCT} docs and answers with the most relevant pages and their markdown URLs.`,
    tags: ["docs", "queues", "jobs", "cli"],
  }],
}, null, 2)}\n`);

// The onboarding prompt: served at /prompt.md, opening with an H1, and
// carrying the same rules as the skill byte for byte, because both import
// one constant.
const promptText = promptMarkdown(home.hero.sub);
if (!promptText.startsWith("# ")) throw new Error("prompt.md must open with an H1");
const rulesBlock = ALWAYS_RULES.map(r => `- ${r}`).join("\n");
if (!promptText.includes(rulesBlock)) throw new Error("prompt.md does not carry the shared rules block");
if (!skillText.includes(rulesBlock)) throw new Error("SKILL.md does not carry the shared rules block");
write("prompt.md", promptText);

// _headers: the cache tiers, content types and card CORS for the static
// agent files, so the asset server's guess never reaches an agent.
const cardCors = `  Access-Control-Allow-Origin: *\n  Access-Control-Allow-Methods: GET\n  Access-Control-Allow-Headers: Content-Type, If-None-Match\n  Access-Control-Expose-Headers: ETag\n`;
const headerRules = [
  ...pages.map(p => {
    const mirror = mirrorPathFor(p.route);
    return `${mirror}\n  Content-Type: text/markdown; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`;
  }),
  `/llms.txt\n  Content-Type: text/plain; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `/llms-full.txt\n  Content-Type: text/plain; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `/SKILL.md\n  Content-Type: text/markdown; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `/auth.md\n  Content-Type: text/markdown; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `/prompt.md\n  Content-Type: text/markdown; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `/robots.txt\n  Content-Type: text/plain; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `/sitemap.xml\n  Content-Type: application/xml; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `/openapi.yaml\n  Content-Type: application/yaml\n  Cache-Control: ${CACHE_AGENT}`,
  `/.well-known/agent-skills/index.json\n  Content-Type: application/json; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `${skillUrl}\n  Content-Type: text/markdown; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}`,
  `/.well-known/mcp/server-card.json\n  Content-Type: application/json; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}\n${cardCors}`,
  `/.well-known/agent-card.json\n  Content-Type: application/json; charset=utf-8\n  Cache-Control: ${CACHE_AGENT}\n${cardCors}`,
  `/.well-known/api-catalog\n  Content-Type: application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"\n  Cache-Control: ${CACHE_AGENT}`,
];
write("_headers", `${headerRules.join("\n\n")}\n`);

// Post-build step: fail when any single-file mirror, corpus file or
// discovery file is missing on disk, and when the served skill bytes would
// not match the index digest.
const required = [
  ...pages.map(p => mirrorPathFor(p.route).slice(1)),
  "llms.txt",
  "llms-full.txt",
  "robots.txt",
  "sitemap.xml",
  "openapi.yaml",
  "SKILL.md",
  "auth.md",
  "prompt.md",
  ".well-known/agent-skills/index.json",
  skillUrl.slice(1),
  ".well-known/mcp/server-card.json",
  ".well-known/api-catalog",
  ".well-known/agent-card.json",
  "_headers",
];
for (const rel of required) {
  if (!existsSync(new URL(rel, out))) throw new Error(`the file ${rel} is missing after the build`);
}
const servedSkill = readFileSync(new URL(skillUrl.slice(1), out));
const servedDigest = `sha256:${createHash("sha256").update(servedSkill).digest("hex")}`;
if (servedDigest !== skillDigest) throw new Error(`the served skill bytes hash to ${servedDigest}, but the index publishes ${skillDigest}`);

console.log(`built ${pages.length} pages with mirrors, llms.txt and llms-full.txt`);