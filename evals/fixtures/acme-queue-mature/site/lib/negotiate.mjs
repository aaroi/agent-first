// Pure markdown-negotiation logic, shared by the build's post-build checks,
// the local check server (site/serve.mjs) and the production host's request
// code (functions/_middleware.ts). No imports, no filesystem.
import { CACHE_AGENT, CACHE_HTML, MARKDOWN_TYPE } from "./constants.mjs";

export { CACHE_AGENT, CACHE_HTML, MARKDOWN_TYPE };

/**
 * The preference test, in full (references/markdown-mirrors.md). Markdown must
 * be named (text/markdown or text/x-markdown) with q > 0 and it beats the q
 * that applies to HTML: its own entry, else the text wildcard, else the any
 * wildcard, else 0. On a tie with a named text/html the first-listed type
 * wins; on a tie with a wildcard the named type wins. Browsers never name
 * text/markdown, so they get HTML.
 */
export function prefersMarkdown(accept) {
  if (!accept) return false;
  let markdown = -1, html = -1, text = -1, any = -1;
  for (const part of accept.split(",")) {
    const [rawType, ...params] = part.trim().split(";");
    const type = rawType.trim().toLowerCase();
    const qParam = params.map(p => p.trim()).find(p => p.toLowerCase().startsWith("q="));
    const parsed = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    const q = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0;
    if (type === "text/markdown" || type === "text/x-markdown") {
      markdown = Math.max(markdown, q);
    } else if (type === "text/html") html = Math.max(html, q);
    else if (type === "text/*") text = Math.max(text, q);
    else if (type === "*/*") any = Math.max(any, q);
  }
  if (markdown <= 0) return false; // q=0 or absent: HTML
  const htmlQ = html >= 0 ? html : text >= 0 ? text : any >= 0 ? any : 0;
  return markdown > htmlQ || (markdown === htmlQ && html < 0);
}

/**
 * The mirror path rule, in one place the build and the request code both read.
 * "/" mirrors to "/index.md" and the docs root to "/docs.md". A docs path
 * whose last segment has a dot is a file, not a page, so it gets no mirror.
 */
export function mirrorPathFor(route) {
  let p = route;
  while (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  if (p === "" || p === "/") return "/index.md";
  const last = p.split("/").pop();
  if (last.includes(".")) return null; // a file, not a page
  return `${p}.md`;
}

/**
 * A plain 400 before negotiation for non-canonical paths: any path with an
 * encoded separator or dot (%2f, %5c, %2e), a backslash, "//", ".." or one
 * whose decoded form differs from the raw path. The asset server normalizes
 * after the middleware decides, so without this a request can be judged as
 * one file and served as another.
 */
export function isCanonicalPathname(pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) return false;
  if (pathname.includes("//") || pathname.includes("\\")) return false;
  if (pathname.includes("..")) return false;
  if (pathname.includes("%")) {
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return false; // a bad encoding
    }
    if (decoded !== pathname) return false; // decoded form differs from the raw path
  }
  return true;
}

/** The markdown 404 body: status 404, no-store, pointing at the indexes. */
export function markdown404Body(siteOrigin) {
  return `This page does not exist.\n\nStart from the index at ${siteOrigin}/llms.txt, or the docs index at ${siteOrigin}/docs.md.\n`;
}

/**
 * The RFC 8288 Link header every HTML response carries: the mirror when the
 * page has one, then describedby and api-catalog for every page. Relative
 * references are valid in Link headers, so this works on any origin.
 */
export function linkHeaderValue(mirrorPath) {
  const parts = [];
  if (mirrorPath) parts.push(`<${mirrorPath}>; rel="alternate"; type="text/markdown"`);
  parts.push(`</llms.txt>; rel="describedby"; type="text/plain"`, `</.well-known/api-catalog>; rel="api-catalog"`);
  return parts.join(", ");
}

/** Headers for a negotiated markdown answer. */
export function markdownResponseHeaders() {
  return {
    "content-type": MARKDOWN_TYPE,
    "vary": "Accept",
    "cache-control": CACHE_AGENT,
  };
}

/** Headers for an HTML answer on a mirrored page. */
export function htmlResponseHeaders(mirrorPath) {
  const headers = {
    "content-type": "text/html; charset=utf-8",
    "vary": "Accept",
    "cache-control": CACHE_HTML,
  };
  const link = linkHeaderValue(mirrorPath);
  if (link) headers["link"] = link;
  return headers;
}