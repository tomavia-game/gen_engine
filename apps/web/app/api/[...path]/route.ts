/**
 * `/api/*` in process. With API_ORIGIN set, next.config rewrites these paths
 * to the API Lambda before they reach this file; the proxy branch below only
 * covers environments where rewrites are not applied.
 */
import { handleApi } from "../../../lib/server/apiHandler";

export const dynamic = "force-dynamic";

async function handle(request: Request): Promise<Response> {
  const origin = (process.env.API_ORIGIN ?? "").replace(/\/+$/, "");
  if (origin) {
    const url = new URL(request.url);
    const init: RequestInit & { duplex?: string } = {
      method: request.method,
      headers: request.headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
    };
    return fetch(`${origin}${url.pathname}${url.search}`, init);
  }
  try {
    return await handleApi(request);
  } catch (err) {
    console.error("[api]", err);
    return Response.json({ error: "Something went wrong in the workshop. Please try again." }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
