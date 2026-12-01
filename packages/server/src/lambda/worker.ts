/**
 * Worker Lambda, invoked asynchronously by the API with `{ jobId }`.
 * runJob records failures on the job and never throws, so the async invoke is
 * not retried (the stack also sets MaximumRetryAttempts to 0).
 */
import { defaultDeps } from "../deps";
import { runJob } from "../jobs/run";
import { ID_RE } from "../util";

export async function handler(event: { jobId?: unknown }): Promise<{ ok: boolean }> {
  const jobId = event?.jobId;
  if (typeof jobId !== "string" || !ID_RE.test(jobId)) {
    console.error("[gen/server] worker: bad event", JSON.stringify(event).slice(0, 200));
    return { ok: false };
  }
  await runJob(jobId, defaultDeps());
  return { ok: true };
}
