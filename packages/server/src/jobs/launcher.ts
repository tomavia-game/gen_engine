import { LambdaClient, InvokeCommand } from "@aws-sdk/client-lambda";
import type { ApiContext } from "../deps";

/** Starts the pipeline for a job somewhere other than the current request. */
export interface Launcher {
  launch(jobId: string, ctx?: ApiContext): Promise<void>;
}

/**
 * Local mode: run in this process. With `waitUntil` the host keeps the work
 * alive past the response; otherwise it is a detached promise, which is fine
 * for a long-lived Node process (next dev, the dev server, tests).
 */
export function localLauncher(run: (jobId: string) => Promise<void>): Launcher {
  return {
    async launch(jobId, ctx) {
      const p = run(jobId).catch((err) => console.error(`[gen/server] job ${jobId} crashed`, err));
      if (ctx?.waitUntil) ctx.waitUntil(p);
    },
  };
}

/** AWS mode: invoke the worker Lambda asynchronously with `{ jobId }`. */
export function awsLauncher(region: string, functionName: string | undefined): Launcher {
  const client = new LambdaClient({ region });
  return {
    async launch(jobId) {
      // Checked here, not at startup: the worker itself builds the same deps but never launches.
      if (!functionName) throw new Error("STORAGE=aws needs WORKER_FUNCTION_NAME to start jobs");
      const res = await client.send(
        new InvokeCommand({
          FunctionName: functionName,
          InvocationType: "Event",
          Payload: new TextEncoder().encode(JSON.stringify({ jobId })),
        }),
      );
      if (res.StatusCode !== 202) throw new Error(`Worker invoke returned ${res.StatusCode}`);
    },
  };
}
