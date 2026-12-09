// The A2A agent: a JSON-RPC binding of A2A 1.0, one message per POST
// answered as a Message, never a Task, because every answer is immediate.
// It accepts both the 0.3 message/send request shape and the 1.0 SendMessage
// shape, so older clients work. No model and no state: it answers with the
// same docs search as the docs MCP server, five results, plus next steps
// pointing at SKILL.md and auth.md.
import { SITE_ORIGIN, PRODUCT } from "./constants.mjs";
import { parseDocIndex, searchDocs } from "./docs-mcp.mjs";

const TASK_METHODS = new Set([
  "GetTask", "CancelTask", "SubscribeToTask",
  "SetTaskPushNotificationConfig", "GetTaskPushNotificationConfig",
  "ListTaskPushNotificationConfig", "DeleteTaskPushNotificationConfig",
]);

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const json = (status, obj) => ({ status, headers: { "content-type": "application/json" }, body: JSON.stringify(obj) });

export async function handleA2a(req, readers) {
  if (req.method !== "POST") {
    return { status: 405, headers: { allow: "POST", "content-type": "text/plain; charset=utf-8" }, body: "Method Not Allowed\n" };
  }
  let msg;
  try {
    msg = JSON.parse(req.bodyText ?? "");
  } catch {
    return json(400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return json(200, { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid Request" } });
  }
  const { id, method, params } = msg;

  if (method === "message/send" || method === "SendMessage") {
    const message = params?.message ?? params ?? {};
    const parts = Array.isArray(message.parts) ? message.parts : [];
    const text = parts
      .filter(p => p && typeof p.text === "string" && (p.kind === "text" || p.type === "text" || (!p.kind && !p.type)))
      .map(p => p.text)
      .join(" ")
      .trim();
    if (!text) {
      return json(200, { jsonrpc: "2.0", id, error: { code: -32602, message: "A message needs at least one text part." } });
    }
    const question = text.length > 1024 ? text.slice(0, 1024) : text;
    const llms = await readers.llmsTxt();
    const matches = llms === null ? [] : searchDocs(parseDocIndex(llms), question, 5);
    const lines = [];
    if (matches.length) {
      lines.push(`Docs pages that may help:`, "", ...matches.map(m => `- [${m.title}](${m.url}): ${m.summary}`));
    } else {
      lines.push(`No docs page matches "${question}".`);
    }
    lines.push("", `Next steps: the ${PRODUCT} skill at ${SITE_ORIGIN}/SKILL.md and the credential guide at ${SITE_ORIGIN}/auth.md.`);
    return json(200, {
      jsonrpc: "2.0",
      id,
      result: {
        kind: "message",
        role: "agent",
        messageId: newId(),
        parts: [{ kind: "text", text: lines.join("\n") }],
      },
    });
  }

  if (method === "ListTasks" || method === "tasks/list") {
    return json(200, { jsonrpc: "2.0", id, result: { tasks: [] } });
  }
  if (TASK_METHODS.has(method)) {
    return json(200, { jsonrpc: "2.0", id, error: { code: -32001, message: "This agent answers immediately and keeps no tasks." } });
  }
  return json(200, { jsonrpc: "2.0", id: id ?? null, error: { code: -32601, message: `Method not found: ${method}` } });
}