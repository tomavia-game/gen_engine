/**
 * @gen/server: framework-agnostic HTTP API on web-standard Request/Response.
 *
 * `handleApi` builds its dependencies from the environment on first use
 * (STORAGE=local|aws, PIPELINE=real|fake|auto, limits; see config.ts), so it can
 * be mounted directly in a Next.js route handler:
 *
 *   export const GET = (req: Request) => handleApi(req);
 *   export const POST = (req: Request) => handleApi(req);
 *
 * Errors are JSON `{ error, code }` (see errors.ts).
 */
import { defaultDeps, type ApiContext } from "./deps";
import { createApiHandler, type ApiHandler } from "./handler";

let handler: ApiHandler | undefined;

export async function handleApi(request: Request, ctx?: ApiContext): Promise<Response> {
  try {
    handler ??= createApiHandler(defaultDeps());
  } catch (err) {
    // Bad configuration (missing env, PIPELINE=real without a pipeline): answer in the API's error shape.
    console.error("[gen/server] cannot start the API", err);
    return new Response(JSON.stringify({ error: "The game service is not configured correctly.", code: "internal" }), {
      status: 500,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return handler(request, ctx);
}

export { createApiHandler, type ApiHandler } from "./handler";
export { createDeps, defaultDeps, type ApiContext, type ServerDeps } from "./deps";
export { loadConfig, type Config } from "./config";
export { runJob } from "./jobs/run";
export { publishVersion, PublishError, type PublishInput, type PublishResult, type PublishReason, type PublishCreate } from "./publish";
export type { ApiErrorBody, ErrorCode } from "./errors";
export type { Storage, StoredJob, StoredGame } from "./storage/types";
export { LocalStorage } from "./storage/local";
export { fakePipeline, selectPipeline, type PipelineImpl } from "./pipeline";
