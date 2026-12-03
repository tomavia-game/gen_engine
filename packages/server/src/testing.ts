import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Job } from "@gen/spec";
import { loadConfig } from "./config";
import { createDeps, type ServerDeps } from "./deps";
import { createApiHandler, type ApiHandler } from "./handler";

/** A handler on a fresh temp data dir with the fake pipeline. For tests and the dev server. */
export function makeTestServer(
  env: Record<string, string> = {},
  overrides: Pick<Partial<ServerDeps>, "pipeline"> = {},
): { handler: ApiHandler; deps: ServerDeps; dataDir: string } {
  const dataDir = env.DATA_DIR ?? mkdtempSync(join(tmpdir(), "gen-server-"));
  const config = loadConfig({
    STORAGE: "local",
    PIPELINE: "fake",
    DATA_DIR: dataDir,
    LIBRARY_DIR: join(dataDir, "no-library"),
    PUBLIC_BASE_URL: "http://test.local",
    FAKE_PIPELINE_STEP_MS: "2",
    SHOTS_WAIT_MS: "3000",
    SHOTS_POLL_MS: "10",
    TRUST_FORWARDED_FOR: "true",
    ...env,
  });
  const deps = createDeps({ config, ...overrides });
  return { handler: createApiHandler(deps), deps, dataDir };
}

export function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`http://test.local${path}`, {
    method,
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Polls GET /api/jobs/:id until `until` holds or the timeout passes. */
export async function pollJob(handler: ApiHandler, id: string, until: (job: Job) => boolean, timeoutMs = 5000): Promise<Job> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const res = await handler(req("GET", `/api/jobs/${id}`));
    const { job } = (await res.json()) as { job: Job };
    if (until(job)) return job;
    if (Date.now() > deadline) throw new Error(`job ${id} stuck at ${job.status} ${job.pct}%`);
    await new Promise((r) => setTimeout(r, 10));
  }
}
