// Route shim: /a2a answers the A2A agent card published at
// /.well-known/agent-card.json.
import { a2aHandler } from "./_shared";

export const onRequest = (ctx: any) => a2aHandler(ctx);
