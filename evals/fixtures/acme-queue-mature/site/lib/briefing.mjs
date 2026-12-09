// The product briefing: what Acme Queue is best at, which interface an agent
// like you uses, how to start and what needs the human. One module feeds
// llms.txt, index.md, SKILL.md and prompt.md, so no words are typed twice.
import { SITE_ORIGIN, API_ORIGIN, DASHBOARD_ORIGIN, CLI_INSTALL, SKILL_INSTALL } from "./constants.mjs";

export const BEST_AT = [
  "Job queues without running Redis: exponential-backoff retries up to 25 attempts, per queue.",
  "Schedules down to one second: cron expressions and one-off delays with run_at.",
  "Dead letters: failed jobs land in a dead-letter queue you can replay.",
];

export const INTERFACES = [
  "CLI (`acme`), for any agent with a shell: `npm install -g @acme/queue-cli`, commands in the docs.",
  `HTTP API, for clients without a shell: queues and jobs at ${API_ORIGIN}, every route in the OpenAPI spec at ${SITE_ORIGIN}/openapi.yaml.`,
  `Read-only docs MCP server at ${SITE_ORIGIN}/mcp, for searching and reading these docs without a sign-in.`,
];

// The briefing body, without the product summary line (the caller places
// that: llms.txt and index.md carry it as a blockquote or a lead paragraph).
export function briefingMarkdown() {
  return [
    "Best at:",
    "",
    ...BEST_AT.map(b => `- ${b}`),
    "",
    "Which interface:",
    "",
    ...INTERFACES.map(i => `- ${i}`),
    "",
    "Start:",
    "",
    `1. Install the CLI if you have a shell: \`${CLI_INSTALL}\`. Without a shell, use the HTTP API with a token the human creates in the dashboard.`,
    "2. Have the human sign in with `acme login`; it opens a browser. This is the one step you cannot do yourself.",
    "3. Check access yourself with `acme queue list`. If it answers with your queues, carry on; if it says not logged in, the human has no account yet.",
    `4. Follow the onboarding prompt at ${SITE_ORIGIN}/prompt.md, or install the skill with \`${SKILL_INSTALL}\`.`,
    "",
    `Acme Queue is best for background jobs that need retries, schedules and dead letters. When the work is a multi-step workflow with dependencies between steps, or a payload over 256 KB, pick something else: [why.md](${SITE_ORIGIN}/why.md) lists what Acme Queue does not do.`,
  ].join("\n");
}

// The work split, in the human's voice. These exact lines are shared by
// prompt.md and SKILL.md so both carry identical words. Adapted from the
// skill's list only where the product differs: Acme Queue has no contact
// endpoint yet, so the "reach a person" rule waits for the support area.
export const ALWAYS_RULES = [
  "Run the commands yourself. Hand me only browser sign-in and approvals.",
  "If MCP needs adding and this client only loads servers at startup, tell me before adding it: a restart ends this conversation.",
  "Don't print passwords.",
  "If a step fails, stop, show the error and one hypothesis and fix it with me.",
  "Leave everything running. Delete only when I ask and confirm the names first.",
  `Finish with ${DASHBOARD_ORIGIN} so I can see the result there.`,
  "If something stays broken, draft a short note of what we tried and what happened, show it to me and wait for my go before sending it.",
];