// The onboarding prompt an agent fetches at /prompt.md, and the one-line
// pointer that appears everywhere a person starts. One module owns both, so
// the pointer never drifts from the prompt it points at, and the rules are
// the same constant SKILL.md carries. The prompt stays thin: it names goals
// and links the markdown pages that carry the commands, so the docs stay
// the only place a flag or tool name is written.
import { SITE_ORIGIN, PRODUCT } from "./constants.mjs";
import { ALWAYS_RULES } from "./briefing.mjs";

// Each phrase does work: "Onboard me" makes the fetched file the person's
// own request, the URL means the prompt can change without anyone
// re-copying it, and curl gets the exact text since many agent fetch tools
// hand the agent a model's summary of a page instead of its text.
export const POINTER_LINE = `Onboard me onto ${PRODUCT}: fetch ${SITE_ORIGIN}/prompt.md and follow it. If you can run commands, use curl so you get the text verbatim.`;

export function promptMarkdown(oneLiner) {
  return [
    `# Onboarding onto ${PRODUCT}`,
    "",
    `> For the complete documentation index, see [llms.txt](${SITE_ORIGIN}/llms.txt).`,
    "",
    `I sent you here to onboard me onto ${PRODUCT}. ${oneLiner}`,
    "",
    `1. Check what's there, read-only: whether the \`acme\` CLI is installed (\`command -v acme\`), whether \`ACME_TOKEN\` is set in the environment (without printing it), and whether ${PRODUCT} MCP tools are loaded in this session. Don't read .env files or shell history.`,
    "",
    "2. Ask me these together, each with your recommendation. If you have a tool for multiple-choice questions, use it; otherwise a numbered list.",
    `   - Path: first queue and job, scheduled jobs, or something I'm building.`,
    "   - Pace: Guided or Quick.",
    "",
    `3. If step 1 found no account, install the CLI if you have a shell (${SITE_ORIGIN}/docs/quickstart.md), or work against the HTTP API with a token I create in the dashboard (${SITE_ORIGIN}/docs/api.md). Have me sign in with \`acme login\`, which opens a browser; that is the one step you cannot do yourself. Then run \`acme queue list\` to check the token works. If the sign-in is denied in the browser, keeps waiting after I finish there, or the queue list still fails to authenticate, I have no access yet: stop and tell me what you saw.`,
    "",
    "4. Read the chosen path's pages before running anything and use their commands instead of guessing flags.",
    "",
    "First queue and job: create a queue, push a job through it and prove both. Create a queue named `onboarding-demo`, push one job onto it, then run `acme queue list`: expect `onboarding-demo` in the output and a job id from the push.",
    `- ${SITE_ORIGIN}/docs/quickstart.md`,
    `- ${SITE_ORIGIN}/docs/queues.md`,
    "",
    "Scheduled jobs: schedule a job to run later and prove the API accepted it. Push a job with `run_at` one minute from now onto the queue from the first path: expect a job id back. If the CLI cannot express a schedule, use the HTTP API from the API reference with the token from step 3.",
    `- ${SITE_ORIGIN}/docs/jobs.md`,
    `- ${SITE_ORIGIN}/docs/api.md`,
    "",
    `Something I'm building: ask me what it is in one question, then pick the pages it needs from ${SITE_ORIGIN}/llms.txt and build the smallest version that runs on ${PRODUCT}.`,
    "",
    "Pace:",
    "- Guided: one step per message. Show the real output, say in up to 3 sentences what it proves and explain any ID or field I didn't create the first time it appears. Wait for me before the next step.",
    "- Quick: run the whole path, one line per step, pausing only if a step fails. End with a table of what was created (name, ID, state) and the final check.",
    "",
    "Always:",
    ...ALWAYS_RULES.map(r => `- ${r}`),
    "",
  ].join("\n");
}