// One source for every URL, name and constant the site and its agent files use.
// No imports, so a checker can read the budgets outside the app's module graph.
// SITE_ORIGIN can be overridden at build time (SITE_ORIGIN=http://127.0.0.1:5678
// node site/build.mjs) so a local check run builds against the local server;
// a production build uses the default.
const fromEnv = typeof process !== "undefined" ? process.env?.SITE_ORIGIN : undefined;

export const SITE_ORIGIN = (fromEnv?.trim() || "https://acmequeue.dev").replace(/\/+$/, "");
export const API_ORIGIN = "https://api.acmequeue.dev";
export const DASHBOARD_ORIGIN = "https://app.acmequeue.dev";
export const PRODUCT = "Acme Queue";
export const CLI_PACKAGE = "@acme/queue-cli";
export const CLI_INSTALL = "npm install -g @acme/queue-cli";
export const CONTACT_EMAIL = "support@acmequeue.dev";
export const SKILL_INSTALL = `npx skills add ${SITE_ORIGIN}`;

// Budgets. Tighter than the outside scorers on purpose (references/scoring.md):
// the llms.txt index must stay a briefing an agent reads whole, and the page
// budget is where WebFetch-style tools truncate before a small model summarizes.
export const LLMS_TXT_BUDGET = 15_500;
export const BRIEFING_WINDOW = 2_000;
export const PAGE_BUDGET = 100_000;

// Cache tiers. Agent files revalidate within minutes; HTML revalidates always.
export const CACHE_AGENT = "public, max-age=300";
export const CACHE_HTML = "public, max-age=0, must-revalidate";
export const MARKDOWN_TYPE = "text/markdown; charset=utf-8";