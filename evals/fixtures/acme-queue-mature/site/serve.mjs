// Plain local server for running the agent-surface check against a build.
// It reuses the same pure functions as the production host's request code
// (functions/_middleware.ts), so negotiation, markdown 404s, Link headers,
// the api-catalog media type and the card CORS headers behave the same here.
// The Cloudflare Pages emulator (wrangler pages dev) would need an install;
// this server needs nothing but Node. Usage: node site/serve.mjs [port]
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  prefersMarkdown, isCanonicalPathname, mirrorPathFor, markdown404Body,
  markdownResponseHeaders, htmlResponseHeaders,
} from "./lib/negotiate.mjs";
import { handleDocsMcp } from "./lib/docs-mcp.mjs";
import { handleA2a } from "./lib/a2a.mjs";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const port = Number(process.argv[2] ?? process.env.PORT ?? 8787);
if (!existsSync(dist)) {
  console.error("dist/ is missing; run node site/build.mjs first");
  process.exit(1);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".yaml": "application/yaml; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};
const mimeOf = p => MIME[p.slice(p.lastIndexOf("."))] ?? "application/octet-stream";
const read = rel => {
  const f = `${dist}${rel}`;
  return existsSync(f) && statSync(f).isFile() ? readFileSync(f) : null;
};

const send = (req, res, status, headers, body) => {
  res.writeHead(status, headers);
  res.end(req.method === "HEAD" ? undefined : body);
};
const notFoundHtml = (req, res) => send(req, res, 404, { "content-type": "text/html; charset=utf-8" }, "<!doctype html><title>Not found</title><h1>Not found</h1>");

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);
    const pathname = url.pathname;

  // Reject non-canonical paths with a plain 400 before negotiation. The raw
  // request target is checked too: the URL parser normalizes some encoded
  // segments (like %2e) before the parsed pathname ever shows them.
  const rawTarget = (req.url ?? "/").split(/[?#]/)[0];
  if (!isCanonicalPathname(rawTarget) || !isCanonicalPathname(pathname)) {
    return send(req, res, 400, { "content-type": "text/plain; charset=utf-8" }, "Bad path.\n");
  }

  // The open docs MCP server at /mcp and /docs/mcp and the A2A agent at
  // /a2a: POST-only JSON-RPC, answered from what the build publishes.
  if (pathname === "/mcp" || pathname === "/docs/mcp" || pathname === "/a2a") {
    if (req.method !== "POST") {
      return send(req, res, 405, { allow: "POST", "content-type": "text/plain; charset=utf-8" }, "Method Not Allowed\n");
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const bodyText = Buffer.concat(chunks).toString("utf8");
    const handler = pathname === "/a2a" ? handleA2a : handleDocsMcp;
    const readers = {
      llmsTxt: async () => read("llms.txt")?.toString("utf8") ?? null,
      doc: async rel => read(rel)?.toString("utf8") ?? null,
    };
    const out = await handler({ method: req.method, bodyText }, readers);
    return send(req, res, out.status, out.headers, out.body);
  }

  // Resolve the request to a file: an exact file, or a page's index.html.
  const trimmed = pathname !== "/" && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const rel = trimmed.replace(/^\/+/, "");
  let file = null;
  let isHtmlPage = false;
  if (rel) {
    file = read(rel);
    if (file) isHtmlPage = rel.endsWith(".html");
    else {
      file = read(`${rel}/index.html`);
      isHtmlPage = !!file;
    }
  } else {
    file = read("index.html");
    isHtmlPage = true;
  }

  // A missed markdown path answers a markdown 404, no-store, pointing at the
  // indexes; a cached 404 would outlive the fix.
  if (!file && pathname.endsWith(".md")) {
    return send(req, res, 404, { "content-type": "text/markdown; charset=utf-8", "cache-control": "no-store" }, markdown404Body(url.origin));
  }
  if (!file) return notFoundHtml(req, res);

  if (isHtmlPage) {
    const mirror = mirrorPathFor(rel === "" ? "/" : `/${rel}`);
    const mirrorBody = mirror ? read(mirror.slice(1)) : null;
    if (mirrorBody && prefersMarkdown(req.headers.accept ?? null)) {
      return send(req, res, 200, markdownResponseHeaders(), mirrorBody);
    }
    return send(req, res, 200, htmlResponseHeaders(mirrorBody ? mirror : null), file);
  }

  // Static files: the api-catalog media type, card CORS, and the cache tiers.
  const headers = { "content-type": mimeOf(pathname) };
  if (pathname === "/.well-known/api-catalog") {
    headers["content-type"] = `application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"`;
    headers["link"] = `</.well-known/api-catalog>; rel="api-catalog"`;
  }
  if (pathname === "/.well-known/mcp/server-card.json" || pathname === "/.well-known/agent-card.json") {
    headers["access-control-allow-origin"] = "*";
    headers["access-control-allow-methods"] = "GET";
    headers["access-control-allow-headers"] = "Content-Type, If-None-Match";
    headers["access-control-expose-headers"] = "ETag";
  }
  if (/\.(md|txt|xml|yaml|json)$/.test(pathname)) headers["cache-control"] = "public, max-age=300";
  if (pathname.endsWith(".html")) headers["cache-control"] = "public, max-age=0, must-revalidate";
  send(req, res, 200, headers, file);
  } catch (err) {
    if (!res.headersSent) {
      send(req, res, 500, { "content-type": "text/plain; charset=utf-8" }, "Internal Server Error\n");
    } else {
      res.end();
    }
    console.error(err);
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`acme-queue site (local check server) on http://127.0.0.1:${port}, serving ${dist}`);
});