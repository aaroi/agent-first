import { CONTACT_EMAIL } from "../lib/constants.mjs";

export const contact = {
  route: "/contact",
  title: "Contact",
  description: `Email ${CONTACT_EMAIL}. Agents draft the note, the human reviews and sends it.`,
  email: CONTACT_EMAIL,
  intro: `Email ${CONTACT_EMAIL}.`,
  agentNote: "Agents: draft the note, show it to the human and wait for their go before sending. Mention the page URL when a docs page is wrong, and what you tried when something stays broken.",
};

export function contactHtml() {
  return `<h1>Contact</h1><p>${contact.intro}</p><p>${contact.agentNote}</p>`;
}

export function contactMarkdown() {
  return [`# Contact`, "", contact.intro, "", contact.agentNote, ""].join("\n");
}