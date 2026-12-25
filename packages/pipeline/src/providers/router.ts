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
  mid: "anthropic:claude-sonnet-5-6",
  top: "anthropic:claude-opus-5-6",
};

export const OPENAI_FALLBACK: Record<Role, string> = {
  small: "openai:gpt-6-luna",
  mid: "openai:gpt-6.2-sol",
  top: "openai:gpt-6.2-astra",
};

export const DRAWING_ALTERNATE = "openai:gpt-6.3-astra";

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

export function resolveRouting(env: Record<string, string | undefined>): { roles: Record<Role, ModelRef>; vision: Record<Role, ModelRef>; notes: string[] } {
  const hasClaude = !!(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN);
  const notes: string[] = [];
  const preset = presetOf(env);
  if (preset === "savant") {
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
    let ref = parseRef(DEFAULT_MODELS[role]);
    if (ref.provider === "anthropic" && !hasClaude) ref = parseRef(OPENAI_FALLBACK[role]);
    vision[role] = ref;
  }
  return { roles, vision, notes };
}

export function timeProfile(env: Record<string, string | undefined>): { callScale: number; deadlineScale: number } {
  let callScale = 1;
  let deadlineScale = 1;
  for (const ref of Object.values(resolveRouting(env).roles)) {
    const p = profileOf(ref);
    if (!p) continue;
    callScale = Math.max(callScale, p.callScale);
    deadlineScale = Math.max(deadlineScale, p.deadlineScale);
  }
  if (callScale > 1 || deadlineScale > 1) {
    callScale = overScale(env.SUBQ_CALL_SCALE) ?? callScale;
    deadlineScale = overScale(env.SUBQ_DEADLINE_SCALE) ?? deadlineScale;
  }
  return { callScale, deadlineScale };
}

function overScale(v: string | undefined): number | undefined {
  return Number(v) >= 1 && Number(v) <= 8 ? Number(v) : undefined;
}

export function paceProfile(env: Record<string, string | undefined>): (NonNullable<ProviderProfile["pace"]> & { maxConcurrent: number; fixedCall: boolean; fixedDeadline: boolean; maxOpen?: number }) | undefined {
  for (const ref of Object.values(resolveRouting(env).roles)) {
    const p = profileOf(ref);
    if (!p?.pace) continue;
    const maxOpen = Number(env.SUBQ_MAX_OPEN) >= 1 ? Math.floor(Number(env.SUBQ_MAX_OPEN)) : undefined;
    return { ...p.pace, maxConcurrent: p.maxConcurrent, fixedCall: overScale(env.SUBQ_CALL_SCALE) !== undefined, fixedDeadline: overScale(env.SUBQ_DEADLINE_SCALE) !== undefined, ...(maxOpen ? { maxOpen } : {}) };
  }
  return undefined;
}

export function newPace(env: Record<string, string | undefined>): Pace | undefined {
  const p = paceProfile(env);
  return p ? new Pace({ tunedTokS: p.tunedTokS, assumedTokS: p.assumedTokS, maxFactor: p.maxFactor }) : undefined;
}

export interface RouterOptions {
  env: Record<string, string | undefined>;
  meter: CostMeter;
  clock: Clock;
  canRetry?: () => boolean;
  log?: (line: string) => void;
  warn?: (line: string) => void;
  pace?: Pace;
  runLeftMs?: () => number;
}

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

export function errorReason(err: unknown): { status?: number; type?: string; reason?: string } {
  const e = err as { status?: unknown; code?: unknown; type?: unknown; name?: unknown; message?: unknown; response?: { status?: unknown }; cause?: { status?: unknown; code?: unknown; message?: unknown }; error?: { type?: unknown; code?: unknown; message?: unknown } } | undefined;
  if (!e || typeof e !== "object") return {};
  const status = [e.status, e.response?.status, e.cause?.status].find((x): x is number => typeof x === "number");
  const type = [e.error?.code, e.error?.type, e.code, e.type, e.cause?.code, e.name].find((x): x is string => typeof x === "string" && !!x && x !== "Error");
  const body = typeof e.error?.message === "string" && e.error.message.trim() ? e.error.message : undefined;
  const message = body ?? (status !== undefined && typeof e.message === "string" && e.message.trim() ? e.message : undefined);
  const reason = message ? scrub(message) : undefined;
  return { ...(status !== undefined ? { status } : {}), ...(type ? { type: scrub(type).slice(0, 40) } : {}), ...(reason ? { reason } : {}) };
}

function scrub(text: string): string {
  return ((text.split("\n")[0] ?? "").split(/(?<=[.!?])\s/)[0] ?? "")
    .replace(/"[^"]*"|'[^']{3,}'|`[^`]*`/g, "…")
    .replace(/\b(?:sk|pk|key|tok|sess)[-_][A-Za-z0-9_-]{8,}/gi, "[masked]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [masked]")
    .replace(/[A-Za-z0-9+/_=-]{24,}/g, "[masked]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

export function failureLine(f: { provider: string; model: string; role?: Role; stage: string; ms: number; err: unknown }): string {
  const r = errorReason(f.err);
  const detail = `${r.status !== undefined ? ` status=${r.status}` : ""}${r.type ? ` type=${r.type}` : ""}${r.reason ? ` reason="${r.reason}"` : ""}`;
  return `[models] call failed: provider=${f.provider} model=${f.model} role=${f.role ?? "-"} stage=${f.stage} ms=${Math.round(f.ms)} error=${errorClass(f.err)}${detail}`;
}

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
      if (limit && errorClass(err) === "timeout") opts.pace?.timedOut(expectedTokens(req.label) ?? 0, clock.now() - t0);
      else if (limit && usage.tokensOut) opts.pace?.record({ tokens: usage.tokensOut, ms: clock.now() - t0 });
      throw err;
    }
  }

  const maxTokenCaps = new Map(
    (env.PIPELINE_MAX_TOKENS ?? "").split(",").map((x) => x.split(":")).filter((x) => x.length === 2 && Number(x[1]) > 0).map(([k, v]) => [k!.trim(), Number(v)] as const),
  );

  const gates = new Map<string, Semaphore>();
  const maxOpen = Number(env.SUBQ_MAX_OPEN) >= 1 ? Math.floor(Number(env.SUBQ_MAX_OPEN)) : undefined;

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

  const reachable = (ref: ModelRef) => (ref.provider === "openai" ? !!env.OPENAI_API_KEY : ref.provider === "subq" ? !!env.SUBQ_API_KEY : !!(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN));

  async function structured<T>(req: JsonRequest, images?: VisionRequest["images"]): Promise<T> {
    const ref = (images ? vision : roles)[req.role];
    const other = req.alternate ? parseRef(req.alternate) : null;
    if (!other || refString(other) === refString(ref) || !reachable(other)) return structuredOn<T>(ref, req, images);
    try {
      return await structuredOn<T>(ref, { ...req, noRetry: true }, images);
    } catch (err) {
      if (err instanceof RefusalError || (opts.canRetry && !opts.canRetry())) throw err;
      meter.note(`${req.label}: ${refString(ref)} failed (${errorClass(err)}); ${refString(other)} was asked instead`);
      return structuredOn<T>(other, req, images);
    }
  }

  async function structuredOn<T>(ref: ModelRef, req: JsonRequest, images?: VisionRequest["images"]): Promise<T> {
    const cap = maxTokenCaps.get(req.label);
    if (cap) req = { ...req, maxTokens: cap };
    const profile = profileOf(ref);
    if (profile) return profiled<T>(ref, profile, req, images);
    const key = `${refString(ref)}|${req.schemaName}`;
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
        const tooLarge = /too large|too complex/i.test(String((err as Error).message));
        schemaLevel.set(key, tooLarge ? LOOSEN_STEPS.length : level + 1);
        if (tooLarge) break;
      }
    }
    meter.note(`strict schema "${req.schemaName}" rejected by ${refString(ref)} at every level; instructed JSON used`);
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
