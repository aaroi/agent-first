// Cloudflare Pages request code: markdown negotiation, markdown 404s, the
// three-link Link header on HTML, the api-catalog media type and the card
// CORS headers. The pure logic lives in site/lib/negotiate.mjs, the same
// functions site/serve.mjs (the local check server) runs, so a passing local
// check means production behaves the same. This runs in the request path of
// the host production deploys to, not only a local dev server.
import {
  prefersMarkdown, isCanonicalPathname, mirrorPathFor, markdown404Body,
  linkHeaderValue, CACHE_AGENT, CACHE_HTML, MARKDOWN_TYPE,
} from "../site/lib/negotiate.mjs";

const API_CATALOG = "/.well-known/api-catalog";
const CARDS = ["/.well-known/mcp/server-card.json", "/.well-known/agent-card.json"];

// Read a static file through the assets binding, falling back to a self-fetch.
async function readAsset(ctx: any, pathname: string): Promise<string | null> {
  const assets = ctx.env?.ASSETS;
  if (assets) {
    const res = await assets.fetch(new Request(new URL(pathname, "https://assets.invalid")));
    if (res.ok) return await res.text();
    return null;
  }
  const res = await fetch(new URL(pathname, ctx.request.url));
  return res.ok ? await res.text() : null;
}

function withHeaders(res: Response, headers: Record<string, string>): Response {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(headers)) h.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

export const onRequest = async (ctx: any): Promise<Response> => {
  const url = new URL(ctx.request.url as string);
  const pathname = url.pathname;

  // Reject non-canonical paths with a plain 400 before negotiation. The raw
  // request target is checked too: the URL parser normalizes some encoded
  // segments (like %2e) before the parsed pathname ever shows them.
  const rawTarget = (ctx.request.url as string).replace(/^[a-z]+:\/\/[^/]+/i, "").split(/[?#]/)[0];
  if (!isCanonicalPathname(rawTarget) || !isCanonicalPathname(pathname)) {
    return new Response("Bad path.\n", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  }

  // POSTs go to the route functions (functions/mcp.ts, functions/a2a.ts) or
  // pass through untouched.
  if (ctx.request.method !== "GET" && ctx.request.method !== "HEAD") {
    return await ctx.next();
  }

  const res = await ctx.next();
  const ct = res.headers.get("content-type") ?? "";

  // The api-catalog media type and Link header on GET and HEAD.
  if (pathname === API_CATALOG) {
    return withHeaders(res, {
      "content-type": `application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"`,
      "link": `<${API_CATALOG}>; rel="api-catalog"`,
    });
  }

  // CORS on both cards: the discovery doc requires it.
  if (CARDS.includes(pathname)) {
    return withHeaders(res, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET",
      "access-control-allow-headers": "Content-Type, If-None-Match",
      "access-control-expose-headers": "ETag",
    });
  }

  // A missed markdown path answers a markdown 404, no-store, pointing at the
  // indexes; a cached 404 would outlive the fix.
  if (pathname.endsWith(".md") && res.status === 404) {
    return new Response(markdown404Body(url.origin), {
      status: 404,
      headers: { "content-type": MARKDOWN_TYPE, "cache-control": "no-store" },
    });
  }

  // Negotiation: an agent that prefers markdown gets the mirror.
  if (ct.includes("text/html") && prefersMarkdown(ctx.request.headers.get("accept"))) {
    const mirror = mirrorPathFor(pathname);
    if (mirror) {
      const body = await readAsset(ctx, mirror);
      if (body !== null) {
        return new Response(body, { status: 200, headers: { "content-type": MARKDOWN_TYPE, "vary": "Accept", "cache-control": CACHE_AGENT } });
      }
    }
  }

  // Advertise the mirror and answer Vary on every mirrored page, either way.
  if (ct.includes("text/html")) {
    const mirror = mirrorPathFor(pathname);
    return withHeaders(res, {
      "vary": "Accept",
      "cache-control": CACHE_HTML,
      "link": linkHeaderValue(mirror),
    });
  }

  return res;
};