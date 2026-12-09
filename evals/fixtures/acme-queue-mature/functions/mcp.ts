// Route shim: /mcp answers the open, read-only docs MCP server.
import { docsMcpHandler } from "./_shared";

export const onRequest = (ctx: any) => docsMcpHandler(ctx);
