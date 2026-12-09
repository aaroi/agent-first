// Route shim: /docs/mcp answers the same docs MCP server, where scanners
// and docs tools also look for it.
import { docsMcpHandler } from "../_shared";

export const onRequest = (ctx: any) => docsMcpHandler(ctx);
