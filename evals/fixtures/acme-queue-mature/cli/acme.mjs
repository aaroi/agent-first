#!/usr/bin/env node
// acme CLI. Talks to the Acme Queue API.
import { createInterface } from "node:readline/promises";
const API = process.env.ACME_API ?? "https://api.acmequeue.dev";
const [cmd, sub, ...rest] = process.argv.slice(2);

async function call(method, path, body) {
  const token = process.env.ACME_TOKEN;
  if (!token) { console.error("Error: not logged in. Run `acme login`."); process.exit(1); }
  const res = await fetch(API + path, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body && JSON.stringify(body) });
  if (!res.ok) { console.error(`Error: ${res.status} ${await res.text()}`); process.exit(1); }
  return res.status === 204 ? null : res.json();
}

if (!cmd || cmd === "help") {
  console.log("acme <command>\n  login\n  queue list|create <name>|delete <name>\n  job push <queue> <json>");
} else if (cmd === "login") {
  console.log("Opening https://app.acmequeue.dev/cli-login ... paste the code:");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const code = await rl.question("> "); rl.close();
  console.log(code ? "Logged in." : "No code.");
} else if (cmd === "queue" && sub === "list") {
  const qs = await call("GET", "/v1/queues");
  console.table(qs.queues);
} else if (cmd === "queue" && sub === "create") {
  const q = await call("POST", "/v1/queues", { name: rest[0] });
  console.log(`Created queue ${q.name}`);
} else if (cmd === "queue" && sub === "delete") {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ok = await rl.question(`Delete ${rest[0]} and its jobs? (y/N) `); rl.close();
  if (ok !== "y") process.exit(1);
  await call("DELETE", `/v1/queues/${rest[0]}`);
  console.log("Deleted.");
} else if (cmd === "job" && sub === "push") {
  const j = await call("POST", `/v1/queues/${rest[0]}/jobs`, JSON.parse(rest[1] ?? "{}"));
  console.log(`Pushed job ${j.id}`);
} else {
  console.error(`Unknown command: ${cmd}`); process.exit(1);
}
