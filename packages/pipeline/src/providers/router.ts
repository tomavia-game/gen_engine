import { loosen, validate } from "../schema/builder";
import type { Clock } from "../util/clock";
import { RefusalError, retryOnce, SchemaRejectedError } from "../util/retry";
import { AnthropicProvider } from "./anthropic";
import type { CostMeter } from "./cost";
import { OpenAIProvider } from "./openai";
import { Semaphore, waitForCapacity } from "./limit";
import { openCallsFor, Pace } from "./pace";
import type { StreamLimit } from "./stream";
import { createSubQ, expectedTokens, presetOf, profileOf, savantRoles, type ProviderProfile } from "./subq";
import {
  refString,
  type ImageRequest,
  type ImageResult,
  type JsonRequest,
  type ModelRef,
  type Models,
  type Moderation,
  type Role,
  type Usage,
  type VisionRequest,
} from "./types";

export const DEFAULT_MODELS: Record<Role, string> = {
  small: "anthropic:claude-haiku-5-5",
  mid: "anthropic:claude-sonnet-5-5",
  top: "anthropic:claude-opus-5-5",
};

/** OpenAI stand-ins per tier, used for development and whenever no Claude key is configured. */
export const OPENAI_FALLBACK: Record<Role, string> = {
  small: "openai:gpt-6-luna",
  mid: "openai:gpt-6.2-sol",
  top: "openai:gpt-6.2-astra",
};

/** Strictness levels: 0 = schema as written, then enums with at least this many values become described strings. */
const LOOSEN_STEPS = [0, 24, 10, 2] as const;

export const DEFAULT_IMAGE = "gpt-image-2.6-sunburst";
export const DEFAULT_IMAGE_FAST = "gpt-image-2.6-flare";

export function parseRef(s: string): ModelRef {
  const i = s.indexOf(":");
  if (i < 0) return { provider: s.startsWith("claude") ? "anthropic" : s.startsWith("subq") ? "subq" : "openai", model: s };
  const p = s.slice(0, i).toLowerCase();
  const provider = p === "anthropic" || p === "claude" ? "anthropic" : p === "subq" || p === "subquadratic" ? "subq" : "openai";
  return { provider, model: s.slice(i + 1) };
}

/**
 * Resolve the model for each role from env. Anthropic roles fall back to the
 * OpenAI model of the same tier when no Claude credential is present.
 *
 * `roles` are the text roles. `vision` is the same unless a role's provider
 * cannot take inline images (SubQ): then that role's vision calls run on the
 * model the role would have had without the preset.
 */
export function resolveRouting(env: Record<string, string | undefined>): { roles: Record<Role, ModelRef>; vision: Record<Role, ModelRef>; notes: string[] } {
  const hasClaude = !!(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN);
  const notes: string[] = [];
  const preset = presetOf(env);
  if (preset === "savant") {
    // The base routing is computed quietly: its notes are about models this job does not write with.
    const base = resolveRouting({ ...env, MODEL_PRESET: undefined });
    const roles = savantRoles(env, parseRef);
    notes.push(`Model preset "savant": every text stage ran on ${refString(roles.top)}; images, moderation and screenshot checks stay on the usual models.`);
    return { roles, vision: base.roles, notes };
  }
  const roles = {} as Record<Role, ModelRef>;
  for (const role of ["small", "mid", "top"] as Role[]) {
    const key = `MODEL_${role.toUpperCase()}`;
    let ref = parseRef(env[key] || DEFAULT_MODELS[role]);
    if (ref.provider === "anthropic" && !hasClaude) {
      const fb = parseRef(OPENAI_FALLBACK[role]);
      notes.push(`No ANTHROPIC_API_KEY: ${role} role ran on ${refString(fb)} instead of ${refString(ref)}.`);
      ref = fb;
    }
    roles[role] = ref;
  }
  const vision = { ...roles };
  for (const role of ["small", "mid", "top"] as Role[]) {
    if (roles[role].provider !== "subq") continue;
    // An explicit subq: role outside the preset: screenshots go to the tier's usual model.
    let ref = parseRef(DEFAULT_MODELS[role]);
    if (ref.provider === "anthropic" && !hasClaude) ref = parseRef(OPENAI_FALLBACK[role]);
    vision[role] = ref;
  }
  return { roles, vision, notes };
}

/**
 * How much a run's clock stretches for its text models: the largest scales of any text role's
 * provider profile (providers/subq.ts), 1 and 1 when no role has one. `prepareRun` and intake
 * apply it to their Deadline; nothing else in the pipeline reads a provider's speed.
 */
export function timeProfile(env: Record<string, string | undefined>): { callScale: number; deadlineScale: number } {
  let callScale = 1;
  let deadlineScale = 1;
  for (const ref of Object.values(resolveRouting(env).roles)) {
    const p = profileOf(ref);
    if (!p) continue;
    callScale = Math.max(callScale, p.callScale);
    deadlineScale = Math.max(deadlineScale, p.deadlineScale);
  }
  // A provider's speed moves (Savant answered at a third of its measured pace on 2026-12-14), so an operator
  // can restate a profiled provider's pace without a code change. Runs with no profiled role never read these.
  if (callScale > 1 || deadlineScale > 1) {
    callScale = overScale(env.SUBQ_CALL_SCALE) ?? callScale;
    deadlineScale = overScale(env.SUBQ_DEADLINE_SCALE) ?? deadlineScale;
  }
  return { callScale, deadlineScale };
}

/** An operator's override, 1 to 8, or undefined. */
function overScale(v: string | undefined): number | undefined {
  return Number(v) >= 1 && Number(v) <= 8 ? Number(v) : undefined;
}

/**
 * How a run measures a slow provider's pace (providers/pace.ts): the pace settings of the first text
 * role whose profile has them, whether the operator fixed the call or deadline scale (SUBQ_CALL_SCALE,
 * SUBQ_DEADLINE_SCALE: a fixed scale wins over the measured one), and SUBQ_MAX_OPEN, a cap on the calls
 * one job keeps open. Undefined for every run with no such role: those never measure anything.
 */
export function paceProfile(env: Record<string, string | undefined>): (NonNullable<ProviderProfile["pace"]> & { maxConcurrent: number; fixedCall: boolean; fixedDeadline: boolean; maxOpen?: number }) | undefined {
  for (const ref of Object.values(resolveRouting(env).roles)) {
    const p = profileOf(ref);
    if (!p?.pace) continue;
    const maxOpen = Number(env.SUBQ_MAX_OPEN) >= 1 ? Math.floor(Number(env.SUBQ_MAX_OPEN)) : undefined;
    return { ...p.pace, maxConcurrent: p.maxConcurrent, fixedCall: overScale(env.SUBQ_CALL_SCALE) !== undefined, fixedDeadline: overScale(env.SUBQ_DEADLINE_SCALE) !== undefined, ...(maxOpen ? { maxOpen } : {}) };
  }
  return undefined;
}

/** A fresh Pace for a run, or undefined when no text role is on a provider that measures one. */
export function newPace(env: Record<string, string | undefined>): Pace | undefined {
  const p = paceProfile(env);
  return p ? new Pace({ tunedTokS: p.tunedTokS, assumedTokS: p.assumedTokS, maxFactor: p.maxFactor }) : undefined;
}

export interface RouterOptions {
  env: Record<string, string | undefined>;
  meter: CostMeter;
  clock: Clock;
  /** Gate for the single retry: false when the deadline cannot afford it. */
  canRetry?: () => boolean;
  log?: (line: string) => void;
  /** Where the one line per failed model call goes (see `failureLine`). Defaults to console.warn, which a Lambda keeps in its log. */
  warn?: (line: string) => void;
  /**
   * A slow provider's measured pace (providers/pace.ts): profiled calls record into it, their caps and
   * the number of calls open follow it. Absent, profiled calls use their fixed caps.
   */
  pace?: Pace;
  /** What is left of the run, in ms: how long a streamed call that is already writing may go on. Absent: its own cap. */
  runLeftMs?: () => number;
}

/**
 * What kind of failure a model call ended in, from the error alone: an HTTP status, a timeout
 * (the call's own cap aborted it), a refusal, a reply that could not be used, or anything else.
 */
export function errorClass(err: unknown): string {
  const e = err as { status?: number; name?: string; message?: string; stop?: string; raw?: string } | undefined;
  if (err instanceof RefusalError) return "refusal";
  if (typeof e?.status === "number") return `HTTP ${e.status}`;
  const text = `${e?.name ?? ""} ${e?.message ?? ""}`;
  if (/abort|timed? ?out/i.test(text)) return "timeout";
  if (e?.stop?.startsWith("incomplete") || /not valid JSON|reply was empty|response incomplete/i.test(text)) return "unusable reply";
  if (err instanceof SchemaRejectedError) return "schema rejected";
  if (/ECONN|ENOTFOUND|EAI_AGAIN|socket|network|fetch failed|connection/i.test(text)) return "connection";
  return "error";
}

/**
 * What the provider said about a failed call, safe to log (#242: a failed judge call was logged as "error=error",
 * so a refusal, a rate limit and a malformed answer could not be told apart): the HTTP status, the provider's
 * error code or type, and the first sentence of its message, and that only where the provider answered. Never a
 * credential and never prompt or reply text: anything quoted is cut out (providers quote the offending input), long tokens and key-like strings are masked,
 * and the line is short.
 */
export function errorReason(err: unknown): { status?: number; type?: string; reason?: string } {
  const e = err as { status?: unknown; code?: unknown; type?: unknown; name?: unknown; message?: unknown; response?: { status?: unknown }; cause?: { status?: unknown; code?: unknown; message?: unknown }; error?: { type?: unknown; code?: unknown; message?: unknown } } | undefined;
  if (!e || typeof e !== "object") return {};
  const status = [e.status, e.response?.status, e.cause?.status].find((x): x is number => typeof x === "number");
  const type = [e.error?.code, e.error?.type, e.code, e.type, e.cause?.code, e.name].find((x): x is string => typeof x === "string" && !!x && x !== "Error");
  // The message only where the provider answered (its own error body, or an HTTP status): the text of an error
  // raised on our side of the wire (an abort, a parse failure) can carry the prompt or the reply after its first words.
  const body = typeof e.error?.message === "string" && e.error.message.trim() ? e.error.message : undefined;
  const message = body ?? (status !== undefined && typeof e.message === "string" && e.message.trim() ? e.message : undefined);
  const reason = message ? scrub(message) : undefined;
  return { ...(status !== undefined ? { status } : {}), ...(type ? { type: scrub(type).slice(0, 40) } : {}), ...(reason ? { reason } : {}) };
}

/** One short line with nothing quoted, no key-like string and no long token. */
function scrub(text: string): string {
  // The first sentence of the first line: what follows a full stop is detail, and may be the offending input.
  return ((text.split("\n")[0] ?? "").split(/(?<=[.!?])\s/)[0] ?? "")
    .replace(/"[^"]*"|'[^']{3,}'|`[^`]*`/g, "…")
    .replace(/\b(?:sk|pk|key|tok|sess)[-_][A-Za-z0-9_-]{8,}/gi, "[masked]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [masked]")
    .replace(/[A-Za-z0-9+/_=-]{24,}/g, "[masked]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/**
 * The log line of a failed model call. A job's player-facing error says nothing about its cause,
 * so this line is what tells a timeout from a 401 or a 429 afterwards. It never holds the prompt,
 * the reply or a credential: only who was asked, for which stage, how long it took, the class, and what the
 * provider said of it (`errorReason`: status, error type, a scrubbed first line).
 */
export function failureLine(f: { provider: string; model: string; role?: Role; stage: string; ms: number; err: unknown }): string {
  const r = errorReason(f.err);
  const detail = `${r.status !== undefined ? ` status=${r.status}` : ""}${r.type ? ` type=${r.type}` : ""}${r.reason ? ` reason="${r.reason}"` : ""}`;
  return `[models] call failed: provider=${f.provider} model=${f.model} role=${f.role ?? "-"} stage=${f.stage} ms=${Math.round(f.ms)} error=${errorClass(f.err)}${detail}`;
}

/**
 * What a failed image call was billed, by what the provider code shows of it (openai.ts `image`):
 * - a refusal (the safety system's 400), any other answer with an HTTP status (4xx, 5xx) and a dropped
 *   connection produce no image: nothing is billed (undefined);
 * - a response that reports usage but carries no picture was generated: its usage (the error carries it);
 * - our own time limit cut a request the provider had accepted: the provider may finish and bill it, and we
 *   cannot know, so it is booked at the model's per-image estimate (`perImageFallback`), never at nothing.
 * A call that returned an image and then failed in our own processing (decoding, trimming, storing) was
 * recorded as a success with its real usage before that processing ran: it is paid and booked already.
 */
export function paidOnFailure(err: unknown): { usage: Usage; why: string } | undefined {
  const usage = (err as { usage?: Usage } | undefined)?.usage;
  if (usage) return { usage, why: "billed: generated, no picture returned" };
  if (err instanceof RefusalError) return undefined;
  const cls = errorClass(err);
  if (cls === "timeout") return { usage: { tokensIn: 0, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 1 }, why: "booked at the per-image estimate: cut by our time limit after it was sent" };
  return undefined;
}

export function createModels(opts: RouterOptions): Models {
  const { env, meter, clock } = opts;
  const { roles, vision, notes } = resolveRouting(env);
  for (const n of notes) meter.note(n);
  const image = env.MODEL_IMAGE || DEFAULT_IMAGE;
  const imageFast = env.MODEL_IMAGE_FAST || DEFAULT_IMAGE_FAST;
  let openai: OpenAIProvider | undefined;
  let anthropic: AnthropicProvider | undefined;
  let subq: OpenAIProvider | undefined;
  const oa = () => (openai ??= new OpenAIProvider(env.OPENAI_API_KEY));
  const sq = () => (subq ??= createSubQ(env));
  const an = () => (anthropic ??= new AnthropicProvider(env.ANTHROPIC_API_KEY, env.ANTHROPIC_AUTH_TOKEN));
  /** Per model and schema, the strictness level that last worked (index into LOOSEN_STEPS; past the end = instructed JSON). */
  const schemaLevel = new Map<string, number>();
  const log = opts.log ?? (() => {});
  const warn = opts.warn ?? ((line: string) => console.warn(line));

  async function callOnce(ref: ModelRef, req: JsonRequest, instructed: boolean, images?: VisionRequest["images"], limit?: StreamLimit) {
    const t0 = clock.now();
    try {
      const r =
        ref.provider === "anthropic"
          ? await an().json(ref.model, req, { instructed, images })
          : { ...(await (ref.provider === "subq" ? sq() : oa()).json(ref.model, req, { instructed, images, ...(limit ? { limit, clock } : {}) })), model: ref.model };
      if (limit) opts.pace?.record({ tokens: r.usage.tokensOut, ms: clock.now() - t0 });
      const fallback = r.model !== ref.model ? `served by ${r.model} after a refusal fallback` : undefined;
      meter.record({ label: req.label, model: `${ref.provider}:${r.model}`, kind: images ? "vision" : "text", usage: r.usage, ms: clock.now() - t0, ok: true, stop: r.stop, ...(instructed ? { instructed } : {}), ...(fallback ? { note: fallback } : {}) }, req.role);
      return r.value;
    } catch (err) {
      const e = err as { usage?: Usage; stop?: string; raw?: string; message?: string; status?: number };
      const usage = e.usage ?? { tokensIn: 0, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 0 };
      meter.record({
        label: req.label, model: refString(ref), kind: images ? "vision" : "text", usage, ms: clock.now() - t0, ok: false,
        note: `${e.status ? `HTTP ${e.status}: ` : ""}${String(e.message ?? err).slice(0, 300)}`,
        ...(e.stop ? { stop: e.stop } : {}), ...(e.raw ? { raw: e.raw } : {}), ...(instructed ? { instructed } : {}),
      }, req.role);
      warn(failureLine({ provider: ref.provider, model: ref.model, role: req.role, stage: req.label, ms: clock.now() - t0, err }));
      // A timed-out call wrote less than its stage's usual output in that time: an upper bound on the pace.
      if (limit && errorClass(err) === "timeout") opts.pace?.timedOut(expectedTokens(req.label) ?? 0, clock.now() - t0);
      else if (limit && usage.tokensOut) opts.pace?.record({ tokens: usage.tokensOut, ms: clock.now() - t0 });
      throw err;
    }
  }

  /** Test hook: PIPELINE_MAX_TOKENS="narrative:300,tables:200" caps a stage to exercise max_tokens handling. */
  const maxTokenCaps = new Map(
    (env.PIPELINE_MAX_TOKENS ?? "").split(",").map((x) => x.split(":")).filter((x) => x.length === 2 && Number(x[1]) > 0).map(([k, v]) => [k!.trim(), Number(v)] as const),
  );

  /** Per provider with a profile: how many of this job's calls may be open at once. */
  const gates = new Map<string, Semaphore>();
  const maxOpen = Number(env.SUBQ_MAX_OPEN) >= 1 ? Math.floor(Number(env.SUBQ_MAX_OPEN)) : undefined;

  /** The provider's gate; with a measured pace, fewer calls open as it slows (providers/pace.ts openCallsFor). */
  function gateFor(ref: ModelRef, profile: ProviderProfile): Semaphore {
    const have = gates.get(ref.provider);
    if (have) return have;
    const pace = profile.pace ? opts.pace : undefined;
    const size = () => (pace ? openCallsFor(pace.factor(), profile.maxConcurrent, maxOpen) : Math.min(profile.maxConcurrent, maxOpen ?? Infinity));
    const gate = new Semaphore(size());
    pace?.onChange(() => gate.setMax(size()));
    gates.set(ref.provider, gate);
    return gate;
  }

  /**
   * A streamed profiled call's limit (providers/stream.ts): while it thinks, its own cap stretched by
   * how much the measured pace has slowed since it started; once it writes, it may go on to what is left
   * of the run (never less than its own cap), and stops when the reply goes quiet for the profile's idleMs.
   */
  function streamLimit(profile: ProviderProfile, r: JsonRequest): StreamLimit | undefined {
    if (!profile.pace) return undefined;
    const pace = opts.pace;
    const f0 = pace?.stretch() ?? 1;
    const t0 = clock.now();
    const thinkMs = () => r.timeoutMs * ((pace?.stretch() ?? 1) / f0);
    return {
      thinkMs,
      idleMs: profile.pace.idleMs,
      ceilingMs: () => Math.max(thinkMs(), opts.runLeftMs ? clock.now() - t0 + opts.runLeftMs() : 0),
    };
  }

  /**
   * A provider with a profile (providers/subq.ts): its effort and output allowance, its JSON mode,
   * and validation of every reply. The strictness ladder below is for providers whose strict mode
   * is enforced; a profile that asks for strict output still has its replies checked.
   */
  async function profiled<T>(ref: ModelRef, profile: ProviderProfile, req: JsonRequest, images?: VisionRequest["images"]): Promise<T> {
    req = { ...req, effort: profile.effort(req.effort, req.role), maxTokens: profile.maxTokens(req.maxTokens) };
    const instructed = profile.json === "instructed";
    const retry = { canRetry: req.noRetry ? () => false : opts.canRetry };
    const gate = gateFor(ref, profile);
    const capacity = { attempts: profile.capacityRetries, baseMs: profile.capacityWaitMs, canWait: opts.canRetry };
    const call = (r: JsonRequest) => gate.run(() => waitForCapacity(() => callOnce(ref, r, instructed, images, streamLimit(profile, r)), clock, capacity));
    const first = await retryOnce(() => call(req), clock, retry);
    const problems = instructed || profile.validate ? validate(first, req.schema) : [];
    if (!problems.length) return first as T;
    const what = `${refString(ref)}: ${req.label} reply did not match the "${req.schemaName}" schema (${problems.length} problems: ${problems.slice(0, 3).join("; ").slice(0, 240)})`;
    // The reply parsed, and compile repairs what it lacks: asking again is worth it only when the deadline affords it,
    // and a second reply that fails leaves the first one standing.
    if (opts.canRetry && !opts.canRetry()) {
      meter.note(`${what}; kept as it was (no time to ask again)`);
      return first as T;
    }
    meter.note(`${what}; asked again with them listed`);
    try {
      const again = await call({ ...req, user: `${req.user}\n\nYour previous reply had these problems; fix them:\n- ${problems.join("\n- ")}` });
      return (validate(again, req.schema).length <= problems.length ? again : first) as T;
    } catch (err) {
      if (err instanceof RefusalError) throw err;
      meter.note(`${req.label}: the corrected reply failed (${String((err as Error).message).slice(0, 120)}); the first reply was used`);
      return first as T;
    }
  }

  async function structured<T>(req: JsonRequest, images?: VisionRequest["images"]): Promise<T> {
    const cap = maxTokenCaps.get(req.label);
    if (cap) req = { ...req, maxTokens: cap };
    const ref = (images ? vision : roles)[req.role];
    const profile = profileOf(ref);
    if (profile) return profiled<T>(ref, profile, req, images);
    const key = `${refString(ref)}|${req.schemaName}`;
    // Strict decoding first; when the provider rejects the schema (e.g. "compiled grammar is too large"),
    // step down to the same structure with large enums as described strings, then to instructed JSON.
    for (let level = schemaLevel.get(key) ?? 0; level < LOOSEN_STEPS.length; level++) {
      const minEnum = LOOSEN_STEPS[level]!;
      const strictReq = minEnum ? { ...req, schema: loosen(req.schema, minEnum) } : req;
      try {
        const out = (await retryOnce(() => callOnce(ref, strictReq, false, images), clock, { canRetry: req.noRetry ? () => false : opts.canRetry })) as T;
        if (level > 0) meter.note(`strict schema "${req.schemaName}" needed enums of ${minEnum}+ values as strings on ${refString(ref)}`);
        schemaLevel.set(key, level);
        return out;
      } catch (err) {
        if (!(err instanceof SchemaRejectedError)) throw err;
        log(`[models] ${req.label}: strict schema rejected by ${refString(ref)} at level ${level}: ${String((err as Error).message).slice(0, 120)}`);
        // A grammar that is too large stays too large with enums as strings (measured): go straight to instructed JSON.
        const tooLarge = /too large|too complex/i.test(String((err as Error).message));
        schemaLevel.set(key, tooLarge ? LOOSEN_STEPS.length : level + 1);
        if (tooLarge) break;
      }
    }
    meter.note(`strict schema "${req.schemaName}" rejected by ${refString(ref)} at every level; instructed JSON used`);
    // Instructed JSON: validate, and retry once with the problems listed.
    const first = await retryOnce(() => callOnce(ref, req, true, images), clock, { canRetry: req.noRetry ? () => false : opts.canRetry });
    const problems = validate(first, req.schema);
    if (!problems.length) return first as T;
    const again = await callOnce(ref, { ...req, user: `${req.user}\n\nYour previous reply had these problems; fix them:\n- ${problems.join("\n- ")}` }, true, images);
    return again as T;
  }

  return {
    json: <T>(req: JsonRequest) => structured<T>(req),
    vision: <T>(req: VisionRequest) => structured<T>(req, req.images),
    async moderate(text: string): Promise<Moderation> {
      const t0 = clock.now();
      const r = await retryOnce(() => oa().moderate(text), clock, { canRetry: opts.canRetry });
      meter.record({ label: "moderation", model: "omni-moderation-latest", kind: "moderation", usage: { tokensIn: 0, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 0 }, ms: clock.now() - t0, ok: true });
      return r;
    },
    async image(req: ImageRequest): Promise<ImageResult> {
      const model = req.fast ? imageFast : image;
      const t0 = clock.now();
      // Every failed attempt is booked at what it was billed (`paidOnFailure`), a retried one included.
      const failed: unknown[] = [];
      const bookFailed = () => {
        for (const err of failed) {
          const paid = paidOnFailure(err);
          meter.record({ label: req.label, model, kind: "image", usage: paid?.usage ?? { tokensIn: 0, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 0 }, ms: clock.now() - t0, ok: false, note: `${paid ? `${paid.why}: ` : ""}${String((err as Error).message).slice(0, 200)}` });
        }
      };
      try {
        const r = await retryOnce(() => oa().image(model, req).catch((err: unknown) => { failed.push(err); throw err; }), clock, { canRetry: opts.canRetry });
        bookFailed();
        meter.record({ label: req.label, model, kind: "image", usage: r.usage, ms: clock.now() - t0, ok: true });
        return r.result;
      } catch (err) {
        if (!failed.includes(err)) failed.push(err);
        bookFailed();
        warn(failureLine({ provider: "openai", model, stage: req.label, ms: clock.now() - t0, err }));
        throw err;
      }
    },
    routing: () => ({ ...roles, image, imageFast, notes }),
  };
}

export { RefusalError };
