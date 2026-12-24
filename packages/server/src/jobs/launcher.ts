import { LambdaClient, InvokeCommand } from "@aws-sdk/client-lambda";
import type { ApiContext } from "../deps";

export interface Launcher {
  launch(jobId: string, ctx?: ApiContext): Promise<void>;
}

export function localLauncher(run: (jobId: string) => Promise<void>): Launcher {
  return {
    async launch(jobId, ctx) {
      const p = run(jobId).catch((err) => console.error(`[gen/server] job ${jobId} crashed`, err));
      if (ctx?.waitUntil) ctx.waitUntil(p);
    },
  };
}

export function awsLauncher(region: string, functionName: string | undefined): Launcher {
  const client = new LambdaClient({ region });
  return {
    async launch(jobId) {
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
