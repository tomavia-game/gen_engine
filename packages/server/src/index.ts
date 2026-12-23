import { defaultDeps, type ApiContext } from "./deps";
import { createApiHandler, type ApiHandler } from "./handler";

let handler: ApiHandler | undefined;

export async function handleApi(request: Request, ctx?: ApiContext): Promise<Response> {
  try {
    handler ??= createApiHandler(defaultDeps());
  } catch (err) {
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
