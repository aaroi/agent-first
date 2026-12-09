# Acme Queue

Hosted job queues with retries and schedules. This repo holds the marketing site, the docs, the `acme` CLI and the API spec.

- `site/` builds the website to `dist/` (`node site/build.mjs`). Deployed to Cloudflare Pages.
- `docs/` holds the docs pages as markdown; the site build renders them under `/docs/`.
- `cli/acme.mjs` is the CLI (`node cli/acme.mjs <command>`), talking to https://api.acmequeue.dev.
- `api/openapi.yaml` is the API contract.

## Agent surface

The site serves agents as first-class readers. `node site/build.mjs` generates, from the same copy modules that render the HTML:

- a markdown mirror of every page at the same URL plus `.md` (`/index.md`, `/pricing.md`, `/docs/<page>.md`), advertised in every head and in the `Link` header;
- `llms.txt`, the index within a 15,500-character budget the build enforces, and `llms-full.txt`, every page in full;
- the discovery files: `robots.txt` with Content-Signals, `sitemap.xml` with real git dates, `openapi.yaml` at the root, `SKILL.md` with its `/.well-known/agent-skills/` index and digest, the MCP server card, the RFC 9727 API catalog, `auth.md` and the A2A card;
- `/prompt.md`, the onboarding prompt, plus its one-line pointer on the home page and in the quickstart.

The open, read-only docs MCP server (`/mcp`, `/docs/mcp`) and the A2A agent (`/a2a`) share one set of pure handlers (`site/lib/docs-mcp.mjs`, `site/lib/a2a.mjs`), run by the Cloudflare Pages request code (`functions/`) and by the local check server alike.

To check a build locally:

```bash
SITE_ORIGIN=http://127.0.0.1:5678 node site/build.mjs  # build against the local origin
node site/serve.mjs 5678 &                             # plain server; the Pages emulator needs an install
node scripts/agent-check.mjs http://127.0.0.1:5678     # the deterministic gate; exits 1 on any FAIL
```

`scripts/agent-check.mjs` checks the agent surface. A production build uses the default origin (`https://acmequeue.dev`); override `SITE_ORIGIN` only for local runs.
