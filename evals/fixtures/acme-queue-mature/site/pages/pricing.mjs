export const pricing = {
  route: "/pricing",
  title: "Pricing",
  description: "Free up to 100,000 jobs a month; Pro is $29/month for 5 million jobs; Scale is custom with SLA and SSO.",
  plans: [
    { name: "Free", price: "$0", jobs: "100,000 jobs a month", note: "Community support" },
    { name: "Pro", price: "$29/month", jobs: "5 million jobs a month", note: "Email support" },
    { name: "Scale", price: "Contact us", jobs: "Unlimited", note: "SLA and SSO" },
  ],
};

export function pricingMarkdown() {
  return [
    "# Pricing",
    "",
    pricing.description,
    "",
    ...pricing.plans.flatMap(p => [`## ${p.name}`, "", `${p.price}. ${p.jobs}. ${p.note}.`, ""]),
  ].join("\n");
}