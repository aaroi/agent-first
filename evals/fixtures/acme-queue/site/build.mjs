// Renders the site to dist/. Page copy lives in site/pages/*.mjs; docs come from docs/*.md.
import { mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { home } from "./pages/home.mjs";
import { pricing } from "./pages/pricing.mjs";

const out = new URL("../dist/", import.meta.url);
const layout = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="/style.css"><script src="/analytics.js"></script></head>
<body><nav><a href="/">Acme Queue</a> <a href="/pricing">Pricing</a> <a href="/docs">Docs</a> <a href="/contact">Contact</a></nav>
<main>${body}</main><footer>© Acme Queue</footer></body></html>`;
const write = (path, html) => { const f = new URL(path, out); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, html); };

write("index.html", layout(home.title, `<h1>${home.hero.heading}</h1><p>${home.hero.sub}</p>
${home.features.map(f => `<section><h2>${f.name}</h2><p>${f.body}</p></section>`).join("")}
<button onclick="document.getElementById('p').showModal()">See pricing</button><dialog id="p">${home.pricingDialog}</dialog>`));
write("pricing/index.html", layout(pricing.title, `<h1>Pricing</h1>${pricing.plans.map(p => `<div class="plan"><h2>${p.name}</h2><p>${p.price}</p><p>${p.jobs}</p><p>${p.note}</p></div>`).join("")}`));

const docsDir = new URL("../docs/", import.meta.url);
const docs = readdirSync(docsDir).filter(f => f.endsWith(".md"));
const md = s => s.replace(/^### (.*)$/gm, "<h3>$1</h3>").replace(/^## (.*)$/gm, "<h2>$1</h2>").replace(/^# (.*)$/gm, "<h1>$1</h1>").replace(/`([^`]+)`/g, "<code>$1</code>");
for (const f of docs) {
  const slug = f.replace(/\.md$/, "");
  write(`docs/${slug}/index.html`, layout(slug, md(readFileSync(new URL(f, docsDir), "utf8"))));
}
write("docs/index.html", layout("Docs", `<h1>Docs</h1><ul>${docs.map(f => `<li><a href="/docs/${f.replace(/\.md$/, "")}">${f}</a></li>`).join("")}</ul>`));
write("robots.txt", "User-agent: *\nDisallow: /admin\n");
console.log(`built ${docs.length + 3} pages`);
