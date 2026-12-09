// Unit tests that pin the docs MCP protocol surface: the protocol versions,
// 202 on notifications, 405 on GET, the JSON-RPC error codes, tool errors as
// isError results, and "no match is an answer, not an error".
import { test } from "node:test";
import assert from "node:assert/strict";
import { handleDocsMcp, PROTOCOL_VERSIONS } from "../site/lib/docs-mcp.mjs";

const LLMS = `# Test

## Docs

- [Quickstart](https://x.test/docs/quickstart.md): Install and run the first job.
- [Jobs](https://x.test/docs/jobs.md): Push jobs and schedule them with run_at or cron.
`;
const readers = {
  llmsTxt: async () => LLMS,
  doc: async rel => (rel === "docs/quickstart.md" ? "# Quickstart\n\nInstall it." : null),
};
const rpc = (body, method = "POST") =>
  handleDocsMcp({ method, bodyText: typeof body === "string" ? body : JSON.stringify(body) }, readers);

test("protocol versions are pinned", () => {
  assert.deepEqual(PROTOCOL_VERSIONS, ["2025-06-18", "2025-03-26", "2024-11-05"]);
});

test("GET gets 405 with Allow: POST", async () => {
  const r = await rpc("", "GET");
  assert.equal(r.status, 405);
  assert.equal(r.headers.allow, "POST");
});

test("a notification gets 202 with no body", async () => {
  const r = await rpc({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(r.status, 202);
  assert.equal(r.body, "");
});

test("initialize answers the asked version, or the newest when unknown", async () => {
  const asked = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } });
  assert.equal(JSON.parse(asked.body).result.protocolVersion, "2024-11-05");
  const unknown = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "1999-01-01" } });
  assert.equal(JSON.parse(unknown.body).result.protocolVersion, "2025-06-18");
});

test("tools/list carries the two read-only tools", async () => {
  const r = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  const tools = JSON.parse(r.body).result.tools;
  assert.equal(tools.length, 2);
  for (const t of tools) assert.equal(t.annotations.readOnlyHint, true);
});

test("search finds the scheduled-jobs page; no match is an answer, not an error", async () => {
  const hit = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "search_docs", arguments: { query: "schedule with cron" } } });
  const hitRes = JSON.parse(hit.body).result;
  assert.ok(!hitRes.isError);
  assert.match(hitRes.content[0].text, /Jobs/);
  const miss = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "search_docs", arguments: { query: "zzzqqq nonexistent" } } });
  const missRes = JSON.parse(miss.body).result;
  assert.ok(!missRes.isError, "no match is a plain answer");
  assert.match(missRes.content[0].text, /No docs page matches/);
});

test("read_doc serves the page and rejects paths outside /docs with an isError result", async () => {
  const ok = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "read_doc", arguments: { path: "quickstart" } } });
  assert.match(JSON.parse(ok.body).result.content[0].text, /# Quickstart/);
  for (const path of ["../etc", "a//b", "/quickstart", "QUICKSTART"]) {
    const bad = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "read_doc", arguments: { path } } });
    assert.equal(JSON.parse(bad.body).result.isError, true, `expected an error for ${path}`);
  }
});

test("JSON-RPC error codes", async () => {
  const parse = await rpc("{not json");
  assert.equal(parse.status, 400);
  assert.equal(JSON.parse(parse.body).error.code, -32700);
  const invalid = await rpc({ hello: "world" });
  assert.equal(JSON.parse(invalid.body).error.code, -32600);
  const unknown = await rpc({ jsonrpc: "2.0", id: 1, method: "no/such" });
  assert.equal(JSON.parse(unknown.body).error.code, -32601);
  const tool = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "nope", arguments: {} } });
  assert.equal(JSON.parse(tool.body).error.code, -32602);
});