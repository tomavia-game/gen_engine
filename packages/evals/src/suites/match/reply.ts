import type { CostMeter, Models } from "@gen/pipeline";
import { validate, type JsonSchema } from "@gen/pipeline/schema/builder";
import type { JsonRequest } from "@gen/pipeline/providers/types";

export interface ReplyCheck {
  schemaValid: number;
  problems: string[];
  calls: number;
}

export function replyCheck(meter: CostMeter, label: string, reply: unknown, schema: JsonSchema): ReplyCheck {
  const calls = meter.calls.filter((c) => c.label === label);
  const problems = reply === undefined ? ["no reply"] : validate(reply, schema);
  const corrected = meter.notes.some((n) => n.includes(`${label} reply did not match`) || n.includes(`${label}: the corrected reply failed`));
  const firstFailed = calls.length > 0 && !calls[0]!.ok;
  return { schemaValid: !problems.length && !corrected && !firstFailed ? 1 : 0, problems, calls: calls.length };
}

export interface Watched {
  req?: JsonRequest;
  reply?: unknown;
  error?: string;
  ms: number;
}

export function watchLabel(models: Models, label: string, now: () => number): { models: Models; seen: Watched } {
  const seen: Watched = { ms: 0 };
  const json = async <T>(req: JsonRequest): Promise<T> => {
    if (req.label !== label) return models.json<T>(req);
    seen.req = req;
    const t0 = now();
    try {
      const out = await models.json<T>(req);
      seen.reply = out;
      return out;
    } catch (err) {
      seen.error = String((err as Error)?.message ?? err).slice(0, 400);
      throw err;
    } finally {
      seen.ms += now() - t0;
    }
  };
  return { models: { ...models, json, vision: models.vision.bind(models), moderate: models.moderate.bind(models), image: models.image.bind(models), routing: models.routing.bind(models) }, seen };
}
