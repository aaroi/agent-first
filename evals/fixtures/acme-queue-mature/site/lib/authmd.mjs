// auth.md: how a person signs in, how a script or CI gets a credential and
// how to request access. The sign-in steps are the skill's, so the files
// never disagree.
import { SITE_ORIGIN, PRODUCT, CONTACT_EMAIL, DASHBOARD_ORIGIN, SKILL_INSTALL } from "./constants.mjs";
import { SIGN_IN_STEPS } from "./skill.mjs";

export function authMarkdown() {
  return [
    `# ${PRODUCT} auth.md`,
    "",
    "There is no anonymous access: every credential traces back to an account a person created. Acme Queue has a free plan and no early-access gate, so an account is open to anyone.",
    "",
    "## Act as a person",
    "",
    ...SIGN_IN_STEPS,
    "",
    "The API has no OAuth redirect flow: a missing or bad token answers a plain error with the HTTP status, and the fix is the token above.",
    "",
    "## Act as yourself",
    "",
    `Scripts and CI use an API token: create one in the dashboard at ${DASHBOARD_ORIGIN} and set it as \`ACME_TOKEN\`. The CLI and the HTTP API both read it; the API takes it as \`Authorization: Bearer <token>\`.`,
    "",
    "## Request access",
    "",
    `Not gated: create an account at ${DASHBOARD_ORIGIN}, the page \`acme login\` opens. If sign-up is refused for you, email ${CONTACT_EMAIL} from an address you control and a human will follow up.`,
    "",
    `The skill an agent installs lives at ${SITE_ORIGIN}/SKILL.md; install it with \`${SKILL_INSTALL}\`.`,
    "",
  ].join("\n");
}