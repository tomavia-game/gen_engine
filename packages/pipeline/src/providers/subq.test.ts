import { afterEach, describe, expect, it, vi } from "vitest";
import { S } from "../schema/builder";
import { VirtualClock } from "../testing/fake";
import { Deadline } from "../util/clock";
import { isRetryable, RefusalError } from "../util/retry";
import { CostMeter } from "./cost";
import { looksLikePlainRefusal, OpenAIProvider } from "./openai";
import { createModels, timeProfile } from "./router";
import { createSubQ, profileOf, SUBQ_PROFILE } from "./subq";
import type { JsonRequest } from "./types";

const schema = S.obj({ title: S.str(), kind: S.en(["a", "b"]) }).json;
const req = (over: Partial<JsonRequest> = {}): JsonRequest => ({
  role: "top", label: "brief", system: "sys", user: "make a game", schema, schemaName: "brief", effort: "medium", maxTokens: 16000, timeoutMs: 60_000, ...over,
});

/** A Responses API reply as the SDK returns it. */
const reply = (text: string, over: { status?: string; out?: number } = {}) => ({
  status: over.status ?? "completed",
  output_text: text,
  output: [{ type: "message", content: [{ type: "output_text", text }] }],
  usage: { input_tokens: 100, output_tokens: over.out ?? 50, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } },
});

function fakeClient(p: OpenAIProvider, replies: unknown[]) {
  const sent: Record<string, unknown>[] = [];
  const create = vi.fn(async (body: Record<string, unknown>) => {
    sent.push(body);
    return replies.shift();
  });
  (p.client as unknown as { responses: { create: unknown } }).responses = { create };
  return sent;
}

afterEach(() => vi.restoreAllMocks());

describe("SubQ profile", () => {
  it("belongs to SubQ only", () => {
    expect(profileOf({ provider: "subq", model: "subq-savant-1.4" })).toBe(SUBQ_PROFILE);
    expect(profileOf({ provider: "openai", model: "gpt-6-luna" })).toBeUndefined();
    expect(profileOf({ provider: "anthropic", model: "claude-opus-5-5" })).toBeUndefined();
  });
  it("keeps the stage's effort but never high, and leaves room for thinking in the output allowance", () => {
    expect(SUBQ_PROFILE.effort("high", "top")).toBe("medium");
    expect(SUBQ_PROFILE.effort("medium", "top")).toBe("medium");
    expect(SUBQ_PROFILE.effort(undefined, "small")).toBe("low");
    expect(SUBQ_PROFILE.maxTokens(2000)).toBeGreaterThanOrEqual(12_000);
    expect(SUBQ_PROFILE.maxTokens(16_000)).toBe(28_000);
    expect(SUBQ_PROFILE.maxTokens(40_000)).toBe(48_000);
  });
});

describe("run pace", () => {
  it("is unchanged for the default models and stretched for Savant", () => {
    expect(timeProfile({})).toEqual({ callScale: 1, deadlineScale: 1 });
    expect(timeProfile({ ANTHROPIC_API_KEY: "k" })).toEqual({ callScale: 1, deadlineScale: 1 });
    expect(timeProfile({ MODEL_PRESET: "savant" })).toEqual({ callScale: SUBQ_PROFILE.callScale, deadlineScale: SUBQ_PROFILE.deadlineScale });
    // One role on SubQ is enough: the run waits for its slowest model.
    expect(timeProfile({ MODEL_SMALL: "subq:subq-savant-1.4" }).callScale).toBe(SUBQ_PROFILE.callScale);
  });
  it("stretches call caps through the deadline, never past what is left", () => {
    const clock = new VirtualClock();
    expect(new Deadline(clock, 300_000).callTimeout(65_000)).toBe(65_000);
    const slow = new Deadline(clock, 300_000, 2);
    expect(slow.callTimeout(65_000)).toBe(130_000);
    expect(slow.callTimeout(200_000)).toBe(297_000);
  });
});

describe("SubQ replies", () => {
  it("a reply that used the whole allowance is cut even when it says completed, and is worth a retry", async () => {
    const p = createSubQ({});
    fakeClient(p, [reply('{"title":"x"', { out: 1000 })]);
    const err = await p.json("subq-savant-1.4", req({ maxTokens: 1000 }), { instructed: true }).catch((e) => e);
    expect(String(err.message)).toContain("max_output_tokens");
    expect(isRetryable(err)).toBe(true);
  });
  it("an empty reply is worth a retry; OpenAI's own replies keep their old handling", async () => {
    const p = createSubQ({});
    fakeClient(p, [reply("")]);
    const err = await p.json("subq-savant-1.4", req(), { instructed: true }).catch((e) => e);
    expect(String(err.message)).toContain("empty");
    expect(isRetryable(err)).toBe(true);

    const o = new OpenAIProvider(undefined);
    fakeClient(o, [reply("not json"), reply('{"title":"x","kind":"a"}', { out: 16000 })]);
    const e2 = await o.json("gpt-6-luna", req()).catch((e) => e);
    expect(isRetryable(e2)).toBe(false);
    // A full allowance with status "completed" is OpenAI's normal finished reply.
    expect((await o.json("gpt-6-luna", req())).value).toEqual({ title: "x", kind: "a" });
  });
  it("a plain-text refusal is a refusal, never retried", async () => {
    const p = createSubQ({});
    fakeClient(p, [reply("I'm sorry, but I can't help with that request.")]);
    const err = await p.json("subq-savant-1.4", req(), { instructed: true }).catch((e) => e);
    expect(err).toBeInstanceOf(RefusalError);
    expect(isRetryable(err)).toBe(false);
  });
  it("recognises refusals only in replies with no JSON in them", () => {
    expect(looksLikePlainRefusal("I can't create that content.")).toBe(true);
    expect(looksLikePlainRefusal("Sorry, I cannot help with this.")).toBe(true);
    expect(looksLikePlainRefusal('I\'m sorry: {"title":"x"}')).toBe(false);
    expect(looksLikePlainRefusal("Here is your game.")).toBe(false);
  });
});

describe("router with the savant preset", () => {
  it("asks Savant for instructed JSON with its effort and allowance, validates, and asks once more with the problems", async () => {
    const calls: { model: string; req: JsonRequest; instructed?: boolean }[] = [];
    const replies = [{ title: "x", kind: "c" }, { title: "x", kind: "a" }];
    vi.spyOn(OpenAIProvider.prototype, "json").mockImplementation(async function (model, r, opts) {
      calls.push({ model, req: r, instructed: opts?.instructed });
      return { value: replies.shift(), usage: { tokensIn: 10, tokensOut: 10, cachedIn: 0, cacheWrite: 0, images: 0 }, stop: "completed" };
    });
    const meter = new CostMeter();
    const models = createModels({ env: { MODEL_PRESET: "savant" }, meter, clock: new VirtualClock() });
    const out = await models.json<{ kind: string }>(req({ effort: "high" }));
    expect(out.kind).toBe("a");
    expect(calls).toHaveLength(2);
    expect(calls[0]!.model).toBe("subq-savant-1.4");
    expect(calls[0]!.instructed).toBe(true);
    expect(calls[0]!.req.effort).toBe("medium");
    expect(calls[0]!.req.maxTokens).toBe(28_000);
    expect(calls[0]!.req.user).toBe("make a game");
    expect(calls[1]!.req.user).toContain('"c" is not one of a, b');
    expect(meter.notes.some((n) => n.includes("did not match"))).toBe(true);
  });
  it("leaves the default path as it was: strict schema, the stage's own effort and allowance", async () => {
    const calls: { req: JsonRequest; instructed?: boolean }[] = [];
    vi.spyOn(OpenAIProvider.prototype, "json").mockImplementation(async function (_model, r, opts) {
      calls.push({ req: r, instructed: opts?.instructed });
      return { value: { title: "x", kind: "zzz" }, usage: { tokensIn: 10, tokensOut: 10, cachedIn: 0, cacheWrite: 0, images: 0 }, stop: "completed" };
    });
    const models = createModels({ env: {}, meter: new CostMeter(), clock: new VirtualClock() });
    await models.json(req({ effort: "high" }));
    // Strict replies are trusted (OpenAI enforces the schema): one call, nothing changed.
    expect(calls).toHaveLength(1);
    expect(calls[0]!.instructed).toBe(false);
    expect(calls[0]!.req).toEqual(req({ effort: "high" }));
  });
});
