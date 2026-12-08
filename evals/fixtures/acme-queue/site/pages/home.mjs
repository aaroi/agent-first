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
