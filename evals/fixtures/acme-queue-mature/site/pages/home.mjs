export const home = {
  route: "/",
  title: "Acme Queue: hosted job queues",
  hero: { heading: "Job queues that never drop a job", sub: "Push jobs over HTTP, get retries, schedules and dead-letter queues without running Redis." },
  features: [
    { name: "Retries", body: "Exponential backoff up to 25 attempts, per queue." },
    { name: "Schedules", body: "Cron and one-off delays down to one second." },
    { name: "Dead letters", body: "Failed jobs land in a dead-letter queue you can replay." },
  ],
  pricingDialog: "Free up to 100,000 jobs a month. Pro is $29 a month for 5 million jobs.",
};

// The home mirror's in-flow section order, declared once. The build checks
// the page's sections against this list at composition time: adding,
// removing or reordering a section throws and fails the build until the
// mirror follows.
export const homeSectionOrder = ["Retries", "Schedules", "Dead letters", "Pricing"];

// The markdown mirror generator lives beside the copy it renders and carries
// the click-only dialog body too: an agent can't click.
export function homeMarkdown() {
  const bodies = Object.fromEntries(home.features.map(f => [f.name, f.body]));
  const parts = [`# ${home.hero.heading}`, "", home.hero.sub, ""];
  for (const name of homeSectionOrder) {
    if (name !== "Pricing" && !bodies[name]) throw new Error(`homeMarkdown: no copy for section ${name}`);
    parts.push(`## ${name}`, "", name === "Pricing" ? home.pricingDialog : bodies[name], "");
  }
  return parts.join("\n");
}