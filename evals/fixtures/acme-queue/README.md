# Acme Queue

Hosted job queues with retries and schedules. This repo holds the marketing site, the docs, the `acme` CLI and the API spec.

- `site/` builds the website to `dist/` (`node site/build.mjs`). Deployed to Cloudflare Pages.
- `docs/` holds the docs pages as markdown; the site build renders them under `/docs/`.
- `cli/acme.mjs` is the CLI (`node cli/acme.mjs <command>`), talking to https://api.acmequeue.dev.
- `api/openapi.yaml` is the API contract.
