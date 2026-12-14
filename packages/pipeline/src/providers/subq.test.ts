import { afterEach, describe, expect, it, vi } from "vitest";
import { S } from "../schema/builder";
import { VirtualClock } from "../testing/fake";
import { Deadline } from "../util/clock";
import { isRetryable, RefusalError } from "../util/retry";
import { CostMeter } from "./cost";
import { looksLikePlainRefusal, OpenAIProvider } from "./openai";
import { createModels, timeProfile } from "./router";
import { createSubQ, profileOf, SUBQ_PROFILE } from "./subq";
import { isConcurrencyLimit, Semaphore, waitForCapacity } from "./limit";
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
  it("keeps a reply that does not match when there is no time to ask again, or when the second reply fails", async () => {
    const usage = { tokensIn: 10, tokensOut: 10, cachedIn: 0, cacheWrite: 0, images: 0 };
    let calls = 0;
    vi.spyOn(OpenAIProvider.prototype, "json").mockImplementation(async function () {
      if (calls++ === 1) throw new Error("reply was empty");
      return { value: { title: "x", kind: "c" }, usage, stop: "completed" };
    });
    const late = new CostMeter();
    const out1 = await createModels({ env: { MODEL_PRESET: "savant" }, meter: late, clock: new VirtualClock(), canRetry: () => false }).json<{ kind: string }>(req());
    expect(out1.kind).toBe("c");
    expect(calls).toBe(1);
    expect(late.notes.some((n) => n.includes("no time to ask again"))).toBe(true);
    calls = 0;
    const meter = new CostMeter();
    const out2 = await createModels({ env: { MODEL_PRESET: "savant" }, meter, clock: new VirtualClock(), canRetry: () => true }).json<{ kind: string }>(req());
    expect(out2.kind).toBe("c");
    expect(calls).toBe(2);
    expect(meter.notes.some((n) => n.includes("first reply was used"))).toBe(true);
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

describe("SubQ concurrency", () => {
  it("keeps at most max calls open and runs the rest in order", async () => {
    const gate = new Semaphore(2);
    let open = 0;
    let peak = 0;
    const order: number[] = [];
    const job = (i: number) =>
      gate.run(async () => {
        open++;
        peak = Math.max(peak, open);
        await new Promise((r) => setTimeout(r, 5));
        order.push(i);
        open--;
      });
    await Promise.all([0, 1, 2, 3, 4].map(job));
    expect(peak).toBe(2);
    expect(order.slice(2)).toEqual([2, 3, 4]);
  });
  it("waits out an account-wide concurrency 429 with growing pauses, but no other error", async () => {
    const clock = new VirtualClock();
    const limit = () => Object.assign(new Error("429 Concurrent requests limit exceeded for model 'subq-savant-1.4'"), { status: 429 });
    let n = 0;
    const out = await waitForCapacity(async () => {
      if (n++ < 2) throw limit();
      return "ok";
    }, clock, { attempts: 4, baseMs: 2000 });
    expect(out).toBe("ok");
    expect(n).toBe(3);
    expect(isConcurrencyLimit(limit())).toBe(true);
    expect(isConcurrencyLimit(Object.assign(new Error("rate limited"), { status: 429 }))).toBe(false);
    let m = 0;
    const refused = waitForCapacity(async () => {
      m++;
      throw limit();
    }, clock, { attempts: 4, baseMs: 2000, canWait: () => false });
    await expect(refused).rejects.toThrow("Concurrent");
    expect(m).toBe(1);
  });
});

describe("a streamed call that never opens", () => {
  it("is cut at the call's own cap while it waits for the stream, and that timer is gone once the stream is open", async () => {
    vi.useFakeTimers();
    try {
      const p = createSubQ({});
      // A connection that is accepted and never answers: the request settles only when its signal aborts.
      const create = vi.fn((_body: unknown, o: { signal: AbortSignal }) => new Promise((_res, rej) => o.signal.addEventListener("abort", () => rej(new Error("Request was aborted.")))));
      (p.client as unknown as { responses: { create: unknown } }).responses = { create };
      const call = p.json("subq-savant-1.4", req({ timeoutMs: 60_000 }), { instructed: true });
      const failed = expect(call).rejects.toThrow(/aborted/);
      await vi.advanceTimersByTimeAsync(59_000);
      expect(create.mock.calls[0]![1].signal.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(2_000);
      await failed;

      // Once the stream has opened (here: a server that answers whole), the cap's timer no longer fires.
      const sent = fakeClient(p, [reply(JSON.stringify({ title: "x", kind: "a" }))]);
      await p.json("subq-savant-1.4", req({ timeoutMs: 60_000 }), { instructed: true });
      expect(sent).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
