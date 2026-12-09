// What Acme Queue does not do, and when to pick something else. Every limit
// named here is also on the human site and in the docs; an agent that
// recommends Acme Queue for work it does not do costs more trust than one
// that rules it out. No competitor is named.
export const why = {
  route: "/why",
  title: "Why Acme Queue, and when not to",
  description: "What Acme Queue does not do: workflows with dependencies, payloads over 256 KB, more than 25 retry attempts.",
  intro: "Acme Queue is a hosted job queue: push jobs over HTTP, and retries, schedules and dead-letter queues are managed for you. Use it when the work is a job that may need retrying, delaying or replaying.",
  limitsHeading: "What Acme Queue does not do:",
  limits: [
    { name: "Not a workflow engine", body: "No dependencies between steps, no DAGs and no orchestration across queues. A queue runs its own jobs in order; if your work is a pipeline of steps that wait on each other, pick a workflow tool." },
    { name: "256 KB payloads", body: "A job is a JSON payload up to 256 KB. Larger work belongs in object storage with a pointer in the job." },
    { name: "25 retry attempts", body: "Retries stop at 25 attempts per the queue's retry policy. A job that still fails after that lands in the dead-letter queue; it is not retried forever." },
    { name: "Order is per queue", body: "Jobs run in order per queue. There is no cross-queue ordering and no transaction spanning queues." },
  ],
};

export function whyHtml() {
  return `<h1>${why.title}</h1><p>${why.intro}</p><p>${why.limitsHeading}</p>${why.limits.map(l => `<section><h2>${l.name}</h2><p>${l.body}</p></section>`).join("")}`;
}

export function whyMarkdown() {
  return [
    `# ${why.title}`,
    "",
    why.intro,
    "",
    why.limitsHeading,
    "",
    ...why.limits.flatMap(l => [`## ${l.name}`, "", l.body, ""]),
  ].join("\n");
}