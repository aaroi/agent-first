// The open, read-only docs MCP server: stateless Streamable HTTP on MCP
// protocol version 2025-06-18. It reads only what the build already
// publishes — llms.txt and the .md mirrors — no second copy of the docs and
// no search backend. The readers are injected: the local check server reads
// from disk, the production host reads through its assets binding. Scanners
// POST an initialize and a tools/list here unauthenticated, so an auth-walled
// product server would score 0; this one is open by design.
import { SITE_ORIGIN, PRODUCT } from "./constants.mjs";

export const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const LATEST = PROTOCOL_VERSIONS[0];

export const DOCS_MCP_INSTRUCTIONS =
  `This server is read-only and needs no sign-in. It searches and reads the ${PRODUCT} docs published at ${SITE_ORIGIN}/llms.txt. To act on an account — create queues, push jobs — use the acme CLI or the HTTP API at https://api.acmequeue.dev with a token the human creates.`;

// Two tools, both read-only. A hand-copied tool list would drift; the schema
// leaves the live listing to runtime, and this is the runtime.
export const TOOLS = [
  {
    name: "search_docs",
    description: `Search the ${PRODUCT} docs index. Returns the most relevant docs pages with their markdown URLs.`,
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "What to look for, in plain words" },
        limit: { type: "integer", minimum: 1, maximum: 8, description: "At most 8 results" },
      },
      required: ["query"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "read_doc",
    description: `Read one ${PRODUCT} docs page as markdown. The path is the page under /docs, for example "quickstart".`,
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: 'Docs page path under /docs, for example "quickstart"' },
      },
      required: ["path"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "could", "did", "do", "does", "for", "from",
  "had", "has", "have", "he", "her", "him", "his", "how", "i", "if", "in", "into", "is", "it", "its", "me",
  "more", "most", "my", "no", "not", "of", "on", "or", "our", "she", "should", "so", "some", "than", "that",
  "the", "their", "them", "then", "there", "these", "they", "this", "those", "to", "us", "very", "was", "we",
  "were", "what", "when", "where", "which", "who", "why", "will", "with", "would", "you", "your",
]);

// Parse the served llms.txt into index entries: "- [Title](url): summary".
export function parseDocIndex(llmsTxt) {
  const entries = [];
  for (const m of llmsTxt.matchAll(/^-\s+\[([^\]]+)\]\(([^)]+)\):\s*(.*)$/gm)) {
    let path = m[2];
    try {
      path = new URL(m[2]).pathname;
    } catch {
      /* a relative link: the raw target is the path */
    }
    entries.push({ title: m[1], url: m[2], summary: m[3], path: path.toLowerCase() });
  }
  return entries;
}

// Score title hits above summary hits, path hits in between; filter short
// words and stop-words; cap at 12 terms. "No match" is a plain answer, not
// an error, and the caller decides how to phrase it.
export function searchDocs(entries, query, limit = 5) {
  const terms = [
    ...new Set(
      String(query)
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(t => t.length >= 2 && !STOP_WORDS.has(t)),
    ),
  ].slice(0, 12);
  const scored = [];
  for (const e of entries) {
    const title = e.title.toLowerCase();
    const summary = e.summary.toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (title.includes(t)) score += 3;
      if (e.path.includes(t)) score += 2;
      if (summary.includes(t)) score += 1;
    }
    if (score > 0) scored.push({ e, score });
  }
  scored.sort((a, b) => b.score - a.score); // stable: file order breaks ties
  const cap = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 8) : 5;
  return scored.slice(0, cap).map(s => s.e);
}

const json = (status, obj) => ({ status, headers: { "content-type": "application/json" }, body: JSON.stringify(obj) });
const toolResult = (id, text) => json(200, { jsonrpc: "2.0", id, result: { content: [{ type: "text", text }] } });
// Tool errors are isError text results, not JSON-RPC errors.
const toolError = (id, text) => json(200, { jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], isError: true } });

// One POST carries one JSON-RPC message, answered as JSON. Notifications
// (no id) get 202 with no body. Non-POST gets 405 with Allow: POST.
export async function handleDocsMcp(req, readers) {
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
  if (id === undefined || id === null) {
    return { status: 202, headers: {}, body: "" }; // a notification
  }

  if (method === "initialize") {
    const asked = params?.protocolVersion;
    return json(200, {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : LATEST, // an unknown asked version gets the newest
        capabilities: { tools: {} },
        serverInfo: { name: "acme-queue-docs", version: "0.1.0" },
        instructions: DOCS_MCP_INSTRUCTIONS,
      },
    });
  }
  if (method === "ping") return json(200, { jsonrpc: "2.0", id, result: {} });
  if (method === "tools/list") return json(200, { jsonrpc: "2.0", id, result: { tools: TOOLS } });

  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments ?? {};
    if (name === "search_docs") {
      const llms = await readers.llmsTxt();
      if (llms === null) return toolError(id, "The docs index is unavailable right now; try again.");
      if (typeof args.query !== "string" || !args.query.trim()) return toolError(id, "search_docs needs a query string.");
      const limit = args.limit === undefined ? 5 : args.limit;
      if (!Number.isInteger(limit) || limit < 1 || limit > 8) return toolError(id, "limit must be an integer from 1 to 8.");
      const matches = searchDocs(parseDocIndex(llms), args.query, limit);
      if (!matches.length) {
        return toolResult(id, `No docs page matches "${args.query}". The full index is at ${SITE_ORIGIN}/llms.txt.`);
      }
      return toolResult(id, [`Docs pages matching "${args.query.trim()}":`, "", ...matches.map(m => `- [${m.title}](${m.url}): ${m.summary}`)].join("\n"));
    }
    if (name === "read_doc") {
      const path = args.path;
      // The path stays inside /docs: no dot segments, no empty segments.
      if (typeof path !== "string" || !/^[a-z0-9][a-z0-9/_-]*$/.test(path) || path.includes("//") || path.length > 200) {
        return toolError(id, `Invalid path. Use a docs page path under /docs, like "quickstart"; the index is at ${SITE_ORIGIN}/llms.txt.`);
      }
      const body = await readers.doc(`docs/${path}.md`);
      if (body === null) return toolError(id, `No docs page at "${path}". The index is at ${SITE_ORIGIN}/llms.txt.`);
      return toolResult(id, body);
    }
    return json(200, { jsonrpc: "2.0", id, error: { code: -32602, message: `Unknown tool: ${String(name)}` } });
  }

  return json(200, { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
}