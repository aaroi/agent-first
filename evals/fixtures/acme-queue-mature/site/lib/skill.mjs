// The installable product skill: frontmatter for the skills discovery index,
// then a short procedural runbook. All words come from the shared briefing
// modules, never retyped; auth.md reuses the sign-in steps below so the
// files never disagree.
import { SITE_ORIGIN, PRODUCT, CLI_INSTALL, SKILL_INSTALL, DASHBOARD_ORIGIN } from "./constants.mjs";
import { briefingMarkdown, ALWAYS_RULES } from "./briefing.mjs";

export const SKILL_NAME = "acme-queue";
export const SKILL_DESCRIPTION =
  "Run job queues on Acme Queue with the acme CLI or the HTTP API: install, sign in, create queues, push and schedule jobs, retries and dead letters. Use when someone wants to push, schedule, retry or inspect background jobs on Acme Queue, asks about the acme CLI, acmequeue.dev or its API, or wants a job queue that never drops a job.";

// The sign-in steps, shared with auth.md.
export const SIGN_IN_STEPS = [
  `1. Run \`acme login\`; it prints a URL and opens ${DASHBOARD_ORIGIN}/cli-login in a browser.`,
  "2. The human signs in, or creates an account, in the browser and pastes the code back into the terminal.",
  "3. The CLI stores the token; `acme queue list` should now answer with the account's queues.",
];

export function skillMarkdown() {
  return [
    "---",
    `name: ${SKILL_NAME}`,
    `description: ${SKILL_DESCRIPTION}`,
    "---",
    "",
    `# ${PRODUCT}`,
    "",
    briefingMarkdown(),
    "",
    "## Runbook",
    "",
    "1. Check what's there, read-only: whether the `acme` CLI is installed (`command -v acme`) and whether `ACME_TOKEN` is set in the environment, without printing it.",
    `2. Install the CLI if it is missing: \`${CLI_INSTALL}\`. The full commands live in the docs index at ${SITE_ORIGIN}/llms.txt.`,
    "3. Have the human sign in. This is the one step you cannot do yourself:",
    "",
    ...SIGN_IN_STEPS,
    "",
    "4. Verify access yourself: `acme queue list` answers without an auth error.",
    `5. First workload: read the page for it first and use its commands instead of guessing flags — ${SITE_ORIGIN}/docs/quickstart.md creates a queue and pushes the first job.`,
    `6. Credentials for scripts and CI: ${SITE_ORIGIN}/auth.md.`,
    "",
    "## Rules",
    "",
    ...ALWAYS_RULES.map(r => `- ${r}`),
    "",
  ].join("\n");
}