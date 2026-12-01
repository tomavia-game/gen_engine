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

export function handleApi(request: Request, ctx?: ApiContext): Promise<Response> {
  handler ??= createApiHandler(defaultDeps());
  return handler(request, ctx);
}

export { createApiHandler, type ApiHandler } from "./handler";
export { createDeps, defaultDeps, type ApiContext, type ServerDeps } from "./deps";
export { loadConfig, type Config } from "./config";
export { runJob } from "./jobs/run";
export type { ApiErrorBody, ErrorCode } from "./errors";
export type { Storage, StoredJob, StoredGame } from "./storage/types";
export { LocalStorage } from "./storage/local";
export { fakePipeline, selectPipeline, type PipelineImpl } from "./pipeline";
