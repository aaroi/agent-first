// One shared handler behind the /mcp, /docs/mcp and /a2a route shims, built
// on the pure functions in site/lib so production and the local check server
// run the same code. The docs are read through the assets binding, with a
// self-fetch fallback: the server reads only what the build publishes.
import { handleDocsMcp } from "../site/lib/docs-mcp.mjs";
import { handleA2a } from "../site/lib/a2a.mjs";

async function readAssetText(ctx: any, pathname: string): Promise<string | null> {
  const assets = ctx.env?.ASSETS;
  if (assets) {
    const res = await assets.fetch(new Request(new URL(pathname, "https://assets.invalid")));
    if (res.ok) return await res.text();
    return null;
  }
  const res = await fetch(new URL(pathname, ctx.request.url));
  return res.ok ? await res.text() : null;
}

function readers(ctx: any) {
  return {
    llmsTxt: () => readAssetText(ctx, "/llms.txt"),
    doc: (rel: string) => readAssetText(ctx, `/${rel}`),
  };
}

function toResponse(out: { status: number; headers: Record<string, string>; body: string }): Response {
  return new Response(out.body, { status: out.status, headers: out.headers });
}

export async function docsMcpHandler(ctx: any): Promise<Response> {
  const bodyText = await ctx.request.text();
  const out = await handleDocsMcp({ method: ctx.request.method, bodyText }, readers(ctx));
  return toResponse(out);
}

export async function a2aHandler(ctx: any): Promise<Response> {
  const bodyText = await ctx.request.text();
  const out = await handleA2a({ method: ctx.request.method, bodyText }, readers(ctx));
  return toResponse(out);
}