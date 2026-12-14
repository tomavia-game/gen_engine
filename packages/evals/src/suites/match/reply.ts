/**
 * How one model call went, read from the cost meter the router wrote to: shared by the text suites
 * (match, vector, elements). A reply is "schema valid" only when the first call for its label
 * succeeded and nothing had to be corrected: no failed attempt (a rejected strict schema, a timeout
 * that was retried), no "asked again" note, and the final value has the schema's shape.
 */
import type { CostMeter, Models } from "@gen/pipeline";
import { validate, type JsonSchema } from "@gen/pipeline/schema/builder";
import type { JsonRequest } from "@gen/pipeline/providers/types";

export interface ReplyCheck {
  /** 1 when the reply matched the schema at the first attempt, else 0. */
  schemaValid: number;
  /** Shape problems of the final value (empty when it matches). */
  problems: string[];
  /** Calls recorded for the label (retries and corrections included). */
  calls: number;
}

export function replyCheck(meter: CostMeter, label: string, reply: unknown, schema: JsonSchema): ReplyCheck {
  const calls = meter.calls.filter((c) => c.label === label);
  const problems = reply === undefined ? ["no reply"] : validate(reply, schema);
  const corrected = meter.notes.some((n) => n.includes(`${label} reply did not match`) || n.includes(`${label}: the corrected reply failed`));
  const firstFailed = calls.length > 0 && !calls[0]!.ok;
  return { schemaValid: !problems.length && !corrected && !firstFailed ? 1 : 0, problems, calls: calls.length };
}

/** One JSON call the suite watched: its reply or error and its own wall time. */
export interface Watched {
  req?: JsonRequest;
  reply?: unknown;
  error?: string;
  ms: number;
}

/**
 * The router with JSON calls of one label recorded, for product code (the asset job) that swallows a
 * model's failure and keeps going: the suite still needs the error and the call's own time.
 */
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
