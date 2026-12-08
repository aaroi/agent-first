# Markdown mirrors for every page

Agents read pages as plain text, top to bottom. A markdown twin at the same URL plus `.md` gives them the page without the markup and `Accept: text/markdown` negotiation serves it to any agent that asks. These are the rules Nevia's site follows, verified live at https://nevia.cloud.

## Contents

- [Rules](#rules)
- [Build it](#build-it)
- [Formats](#formats)
- [Tests that fail the build](#tests-that-fail-the-build)
- [Gotchas](#gotchas)
- [Example: Nevia](#example-nevia)

## Rules

1. Every page an agent would want also exists as plain markdown at the same URL plus `.md`. The root `/` mirrors to `/index.md` and the docs root to `/docs.md`. A docs path whose last segment has a dot is a file, not a page, so `/docs/logo.webp` gets no mirror.
2. Generate the mirror from the same source data as the HTML, never a second copy of the text. Keep each copy module beside the components that render it, so a wording change lands in both at once.
3. Include click-only content in the mirror. Dialogs and modal bodies exist for agents too, because an agent can't click. A human-only visual, such as a changelog animation, is marked `data-markdown-ignore` in the HTML so the mirror keeps words only.
4. Generate API operation pages from the OpenAPI spec, so the spec stays the one source for routes, parameters and responses.
5. Guard section order. The home mirror exports its section list and the page composition checks it at load. Adding, removing or reordering an in-flow section throws and fails the build until the mirror follows.
6. Advertise every mirror in the HTML head and in response headers. Each page's head carries `<link rel="alternate" type="text/markdown" href="...">` plus a site-wide `<link rel="describedby" href="/llms.txt">`. Every HTML response carries an RFC 8288 `Link` header with the mirror (`rel="alternate"`, `type="text/markdown"`), llms.txt (`rel="describedby"`) and the API catalog (`rel="api-catalog"`). Pages without a mirror still get the describedby and api-catalog links.
7. Answer `Accept: text/markdown` when the request prefers markdown over HTML and send `Vary: Accept` on every mirrored page either way.
8. Serve mirrors with `Content-Type: text/markdown; charset=utf-8`, whatever your asset server guessed.
9. Cache agent files for 5 minutes with `Cache-Control: public, max-age=300`, so a merge reaches agents within minutes. HTML keeps `public, max-age=0, must-revalidate`.
10. Reject non-canonical paths with a plain 400 before negotiation. Any path with an encoded separator or dot (`%2f`, `%5c`, `%2e`), a backslash, `//`, or one whose decoded and normalized form differs, gets a 400. Your asset server normalizes after the middleware decides, so without this guard a request can be judged as one file and served as another.
11. Answer a missed markdown path with a markdown 404. Keep status 404, set `Cache-Control: no-store` and point the body at `/llms.txt` and the docs mirror. A cached 404 would outlive the fix. Non-markdown agent files keep the asset server's answer and other HTML paths keep the HTML 404.
12. Keep every first-read page under 100,000 characters. WebFetch-style tools cut a body off at around that length before a small model summarizes it. Full corpora such as llms-full.txt and the OpenAPI spec are exempt.
13. Never prerender a keyed or preview URL. Keys are assembled client-side after mount, so no key can enter a generated URL.

## Build it

1. List the pages you mirror: home, docs, changelog and each entry, pricing, legal. Put the mirror path rule in one path module that the middleware and the build both read.
2. Write mirror generators next to the copy modules they render, including dialog content. For API pages, read the OpenAPI spec and emit one markdown page per operation.
3. Add the parity guard: export the mirror's section list and have the page composition throw at load when the in-flow sections differ from it.
4. Add negotiation middleware that runs before the asset server. Check the path is canonical, run `prefersMarkdown` on the `Accept` header, then fetch the mirror through the assets binding and force the content type.
5. Add the advertising: alternates in each page's head metadata and the three-link `Link` header in the same middleware.
6. Add a post-build step that fails when any single-file mirror is missing and copies mirrors your router cannot address directly.

Step 4 runs in the request path of the host production deploys to, never only in a local dev server, or production serves no negotiation, no markdown 404s and no Link headers. Find the host in the deploy config or README first. A local server may reuse the same pure functions for tests. Cloudflare Pages Functions (`functions/_middleware.ts`), Vercel middleware, Netlify edge functions and Next.js middleware all cover negotiation. Static hosting without middleware still serves the `.md` files by direct URL, so the files, the head links and the llms.txt pointers work, but the negotiation needs an edge function. Next.js app-router segments cannot express `/docs/<slug>.md`, so build mirrors at an internal path and copy them to the advertised `.md` paths after the build and never advertise the internal path.

## Formats

The preference test, in full. Markdown must be named (`text/markdown` or `text/x-markdown`) with q > 0 and it beats the q that applies to HTML: its own entry, else `text/*`, else `*/*`, else 0.

```ts
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false;
  let markdown = -1, html = -1, text = -1, any = -1;
  let markdownFirst = false;
  for (const part of accept.split(",")) {
    const [rawType, ...params] = part.trim().split(";");
    const type = rawType.trim().toLowerCase();
    const qParam = params.map(p => p.trim()).find(p => p.toLowerCase().startsWith("q="));
    const parsed = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    const q = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0;
    if (type === "text/markdown" || type === "text/x-markdown") {
      if (markdown < 0 && html < 0) markdownFirst = true;   // listed before any html
      markdown = Math.max(markdown, q);
    } else if (type === "text/html") html = Math.max(html, q);
    else if (type === "text/*") text = Math.max(text, q);
    else if (type === "*/*") any = Math.max(any, q);
  }
  if (markdown <= 0) return false;                          // q=0 or absent: HTML
  const htmlQ = html >= 0 ? html : text >= 0 ? text : any >= 0 ? any : 0;
  return markdown > htmlQ || (markdown === htmlQ && (html < 0 || markdownFirst));
}
```

On a tie with a named `text/html`, the type listed FIRST wins. On a tie with a wildcard, markdown wins because a named type is more specific. Browsers never name text/markdown, so they still get HTML.

Pinned test cases. Nevia's suite holds 9 true and 10 false cases in both directions. The ones that matter most:

- True: `text/markdown`. `TEXT/MARKDOWN`, because types are case-insensitive. `text/x-markdown`, accepted for ecosystem drift. `text/markdown, text/html, */*`, which is Claude Code's WebFetch header and the first-listed type wins the tie.
- False: no header at all. A browser's usual `text/html,application/xhtml+xml,*/*;q=0.8`. `text/markdown;q=0.5, text/*;q=0.8`, where markdown's q loses to `text/*`.

The markdown 404 body, live at https://nevia.cloud/docs/no-such-page.md with status 404, `Content-Type: text/markdown; charset=utf-8` and `Cache-Control: no-store`:

```text
This page does not exist.

Start from the index at https://nevia.cloud/llms.txt, or the docs index at https://nevia.cloud/docs.md.
```

The `Link` header on every HTML response, live on /pricing:

```text
link: </pricing.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"; type="text/plain", </.well-known/api-catalog>; rel="api-catalog"
```

The head links on /pricing:

```html
<link rel="alternate" type="text/markdown" href="https://nevia.cloud/pricing.md"/>
<link rel="describedby" href="https://nevia.cloud/llms.txt"/>
```

The negotiated response on /pricing with Claude Code's header:

```text
HTTP/2 200
content-type: text/markdown; charset=utf-8
vary: Accept
cache-control: public, max-age=300
```

## Tests that fail the build

- The `prefersMarkdown` suite pins 9 true and 10 false cases in both directions, including the Claude Code header and the browser header.
- The mirror-path suite pins `/` to `/index.md`, the docs root to `/docs.md`, `/docs/logo.webp` as not a page and trailing-slash cases.
- The canonical-path suite rejects `%2e%2e`, `..%5C`, `//` and bad encodings with a 400.
- The middleware suite asserts cache headers per tier, the Link header contents per page and that the markdown 404 is `no-store` and key-free.
- The post-build script fails when any single-file mirror is missing or the docs root mirror did not emit.
- The production checker negotiates with both real agent headers, bare `text/markdown` and `text/markdown, text/html, */*`, on four pages: home, pricing, changelog and a docs page.

## Gotchas

- Claude Code's WebFetch sends `Accept: text/markdown, text/html, */*`. A tie-break that favors HTML means the most used coding agent never gets markdown. Nevia shipped with exactly that bug and its production check passed because it only tried a bare `text/markdown` header. Negotiate with both headers.
- An agent that guessed a mirror path wrong got the HTML error page with nothing to go on. Answer in markdown and `no-store`, so a later fix reaches the agent instead of hiding behind a cached 404.
- A copied onboarding prompt once pointed at a keyed URL without the key and an agent fetching it got a 401. The public site keeps the agent root as the bare site URL and the checker fails any exported HTML containing `key=`.
- Asset servers normalize paths after middleware decides. Without the canonical-path 400, a request can be judged as one file and served as another.

## Example: Nevia

All verified with curl on 2026-12-08.

- Mirrors answer 200 with `Content-Type: text/markdown; charset=utf-8` at https://nevia.cloud/index.md, https://nevia.cloud/pricing.md, https://nevia.cloud/docs.md, https://nevia.cloud/why.md, https://nevia.cloud/auth.md and https://nevia.cloud/SKILL.md.
- Negotiation: `curl -H 'Accept: text/markdown, text/html, */*' https://nevia.cloud/pricing -I` answers `content-type: text/markdown; charset=utf-8`, `vary: Accept` and `cache-control: public, max-age=300`.
- Advertising: /pricing's head carries the alternate and describedby links and every HTML response carries the three-link `Link` header.
- Missed mirror: https://nevia.cloud/docs/no-such-page.md answers 404 in markdown with `cache-control: no-store`, pointing at llms.txt and the docs index.