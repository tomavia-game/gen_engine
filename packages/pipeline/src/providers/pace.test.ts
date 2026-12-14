import { describe, expect, it, vi } from "vitest";
import { S } from "../schema/builder";
import { VirtualClock } from "../testing/fake";
import { Deadline } from "../util/clock";
import { CostMeter } from "./cost";
import { Semaphore } from "./limit";
import { openCallsFor, Pace } from "./pace";
import { createModels, newPace, paceProfile } from "./router";
import { readStream, streamVerdict, type StreamEvent, type StreamLimit } from "./stream";
import { expectedTokens, SUBQ_PROFILE } from "./subq";

const tuned = SUBQ_PROFILE.pace!;
const pace = () => new Pace({ tunedTokS: tuned.tunedTokS, assumedTokS: tuned.assumedTokS, maxFactor: tuned.maxFactor });

describe("measured pace", () => {
  it("is total tokens over total seconds of the latest calls, ignoring tiny replies", () => {
    const p = pace();
    expect(p.known()).toBe(false);
    p.record({ tokens: 40, ms: 1500 }); // a tiny reply: latency, not writing
    expect(p.known()).toBe(false);
    p.record({ tokens: 5_570, ms: 102_000 });
    p.record({ tokens: 3_000, ms: 50_000 });
    expect(p.measured()).toBeCloseTo(8_570 / 152, 5);
    expect(p.known()).toBe(true);
  });
  it("keeps only the window of latest calls, so one odd call moves it little and an old day drops out", () => {
    const p = new Pace({ tunedTokS: 140, assumedTokS: 60, window: 3 });
    for (let i = 0; i < 3; i++) p.record({ tokens: 14_000, ms: 100_000 });
    p.record({ tokens: 5_500, ms: 100_000 });
    expect(p.measured()).toBeCloseTo((14_000 * 2 + 5_500) / 300, 5);
  });
  it("assumes a slow pace before anything is measured, so the first calls are not cut off", () => {
    const p = pace();
    expect(p.tokS()).toBe(tuned.assumedTokS);
    expect(p.factor()).toBeCloseTo(tuned.tunedTokS / tuned.assumedTokS, 5);
  });
  it("does not stretch at the tuned pace or faster, and never past its bound", () => {
    const p = pace();
    p.record({ tokens: 14_000, ms: 100_000 });
    expect(p.factor()).toBe(1);
    const fast = pace();
    fast.record({ tokens: 20_000, ms: 100_000 });
    expect(fast.factor()).toBe(1);
    const crawl = pace();
    crawl.record({ tokens: 1_000, ms: 100_000 });
    expect(crawl.factor()).toBe(tuned.maxFactor);
  });
  it("reads a timeout as an upper bound, used only until a call is measured", () => {
    const p = pace();
    // Intake's call (about 3,800 tokens) cut at 24 s: at most 158 tok/s, which says nothing below the tuned pace.
    p.timedOut(expectedTokens("intake")!, 24_000);
    expect(p.known()).toBe(false);
    p.timedOut(expectedTokens("brief")!, 260_000); // a brief cut at 260 s: under 40 tok/s
    expect(p.known()).toBe(true);
    expect(p.tokS()).toBeLessThan(40);
    p.record({ tokens: 5_570, ms: 102_000 });
    expect(p.tokS()).toBeCloseTo(54.6, 1);
  });
  it("travels from intake to the run in a snapshot", () => {
    const a = pace();
    a.record({ tokens: 5_570, ms: 102_000 });
    const b = pace();
    b.seed(JSON.parse(JSON.stringify(a.snapshot())));
    expect(b.tokS()).toBeCloseTo(a.tokS(), 5);
    b.seed(undefined);
    b.seed({ samples: "nonsense" } as never);
    expect(b.tokS()).toBeCloseTo(a.tokS(), 5);
  });
  it("tells listeners when it changes", () => {
    const p = pace();
    const fn = vi.fn();
    p.onChange(fn);
    p.record({ tokens: 10, ms: 10 });
    expect(fn).not.toHaveBeenCalled();
    p.record({ tokens: 6_000, ms: 100_000 });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("the deadline and the caps follow the pace", () => {
  const stretch = (p: Pace, maxTotalMs = 780_000) => ({ call: () => p.stretch(), deadline: () => p.stretch(), maxTotalMs });

  it("stretch at a slow pace, as it is learned", () => {
    const clock = new VirtualClock();
    const p = pace();
    const d = new Deadline(clock, 306_000, 2, stretch(p));
    p.record({ tokens: 7_000, ms: 100_000 }); // 70 tok/s: twice as slow as tuned
    expect(d.callScale).toBeCloseTo(4, 5);
    expect(d.totalMs).toBe(612_000);
    expect(d.callTimeout(130_000)).toBe(520_000);
  });
  it("do not stretch at the tuned pace", () => {
    const clock = new VirtualClock();
    const p = pace();
    const d = new Deadline(clock, 306_000, 2, stretch(p));
    p.record({ tokens: 14_000, ms: 100_000 });
    expect(d.callScale).toBe(2);
    expect(d.totalMs).toBe(306_000);
  });
  it("never shrink once measured, so fast calls later in the job do not pull the deadline below the time spent (2026-12-14)", () => {
    const clock = new VirtualClock();
    const p = pace();
    const d = new Deadline(clock, 306_000, 2, stretch(p));
    p.record({ tokens: 13_236, ms: 246_000 }); // the brief at 54 tok/s
    const slow = d.totalMs;
    expect(slow).toBeGreaterThan(700_000);
    // Then calls at 135 to 140 tok/s lift the running figure; the open calls follow it, the deadline does not.
    for (const [t, ms] of [[3_376, 24_000], [11_176, 82_000], [5_208, 38_000], [3_000, 21_000]]) p.record({ tokens: t!, ms: ms! });
    expect(p.factor()).toBeLessThan(1.6);
    expect(d.totalMs).toBe(slow);
    expect(p.stretch()).toBeGreaterThan(2.5);
  });
  it("drop the assumed stretch once the first call shows the tuned pace", () => {
    const p = pace();
    expect(p.stretch()).toBeGreaterThan(2);
    p.record({ tokens: 14_000, ms: 100_000 });
    expect(p.stretch()).toBe(1);
  });
  it("stop at the wall's bound, and never shorten the unstretched deadline", () => {
    const clock = new VirtualClock();
    const p = pace();
    p.record({ tokens: 1_000, ms: 100_000 });
    expect(new Deadline(clock, 306_000, 2, stretch(p, 780_000)).totalMs).toBe(780_000);
    expect(new Deadline(clock, 306_000, 2, stretch(p, 200_000)).totalMs).toBe(306_000);
  });
  it("are unchanged without a stretch (every default model)", () => {
    const d = new Deadline(new VirtualClock(), 170_000);
    expect(d.totalMs).toBe(170_000);
    expect(d.callScale).toBe(1);
  });
  it("leave an operator's fixed scale alone: SUBQ_CALL_SCALE and SUBQ_DEADLINE_SCALE win", () => {
    expect(paceProfile({})).toBeUndefined();
    expect(paceProfile({ OPENAI_API_KEY: "x" })).toBeUndefined();
    expect(newPace({ ANTHROPIC_API_KEY: "k" })).toBeUndefined();
    const free = paceProfile({ MODEL_PRESET: "savant" })!;
    expect(free).toMatchObject({ fixedCall: false, fixedDeadline: false, tunedTokS: tuned.tunedTokS });
    const fixed = paceProfile({ MODEL_PRESET: "savant", SUBQ_CALL_SCALE: "4", SUBQ_DEADLINE_SCALE: "3", SUBQ_MAX_OPEN: "2" })!;
    expect(fixed).toMatchObject({ fixedCall: true, fixedDeadline: true, maxOpen: 2 });
  });
});

describe("calls open at once", () => {
  it("are the profile's number at the tuned pace and fewer when slow; SUBQ_MAX_OPEN only lowers it", () => {
    expect(openCallsFor(1, 6)).toBe(6);
    expect(openCallsFor(1.8, 6)).toBe(4);
    expect(openCallsFor(2.5, 6)).toBe(3);
    expect(openCallsFor(4, 6)).toBe(2);
    expect(openCallsFor(1, 6, 2)).toBe(2);
    expect(openCallsFor(4, 6, 5)).toBe(2);
  });
  it("can be lowered while calls run: open calls finish, new ones wait until there is room", async () => {
    const s = new Semaphore(4);
    const release: (() => void)[] = [];
    let open = 0;
    let most = 0;
    const job = () => s.run(() => new Promise<void>((r) => { open++; most = Math.max(most, open); release.push(() => { open--; r(); }); }));
    const all = Array.from({ length: 8 }, job);
    await Promise.resolve();
    expect(open).toBe(4);
    s.setMax(2);
    release.shift()!();
    release.shift()!();
    await new Promise((r) => setImmediate(r));
    expect(open).toBe(2); // two finished, nothing new started: still two open, at the new limit
    most = open;
    while (release.length) {
      release.shift()!();
      await new Promise((r) => setImmediate(r));
    }
    await Promise.all(all);
    expect(most).toBe(2);
    s.setMax(3);
    expect(s.max).toBe(3);
  });
});

describe("streamed calls", () => {
  const limit = (over: Partial<StreamLimit> = {}): StreamLimit => ({ thinkMs: () => 120_000, idleMs: 30_000, ceilingMs: () => 600_000, ...over });

  it("may think in silence up to the cap, then write past it; quiet while writing stops them", () => {
    expect(streamVerdict({ elapsedMs: 113_000, sinceEventMs: 113_000, writing: false }, limit())).toBeUndefined();
    expect(streamVerdict({ elapsedMs: 121_000, sinceEventMs: 121_000, writing: false }, limit())).toMatch(/still thinking/);
    expect(streamVerdict({ elapsedMs: 300_000, sinceEventMs: 1_000, writing: true }, limit())).toBeUndefined();
    expect(streamVerdict({ elapsedMs: 300_000, sinceEventMs: 31_000, writing: true }, limit())).toMatch(/stopped for 31 s/);
    expect(streamVerdict({ elapsedMs: 601_000, sinceEventMs: 1_000, writing: true }, limit())).toMatch(/ceiling/);
  });

  /** A stream on the virtual clock: `think` ms of silence, then `n` text deltas `gap` ms apart, then completed. */
  async function* fakeStream(clock: VirtualClock, think: number, n: number, gap: number, stallAt = -1): AsyncGenerator<StreamEvent> {
    yield { type: "response.created" };
    await clock.sleep(think);
    for (let i = 0; i < n; i++) {
      await clock.sleep(i === stallAt ? 60_000 : gap);
      yield { type: "response.output_text.delta", delta: i === 0 ? '{"a":' : i === n - 1 ? "1}" : " " };
    }
    yield { type: "response.completed", response: { status: "completed", usage: { output_tokens: 9000 } } };
  }

  it("lets a slow call that is writing finish past its thinking cap (the 2026-12-14 brief)", async () => {
    const clock = new VirtualClock();
    const abort = vi.fn();
    const t0 = clock.now();
    const r = await readStream(fakeStream(clock, 113_000, 400, 500), { label: "brief", limit: limit({ thinkMs: () => 130_000 }), clock, abort });
    expect(clock.now() - t0).toBeGreaterThan(300_000);
    expect(r.text).toMatch(/^\{"a":\s+1\}$/);
    expect(r.firstTextMs).toBeGreaterThanOrEqual(113_000);
    expect(abort).not.toHaveBeenCalled();
  });
  it("stops a call that thinks past its cap, and one that goes quiet while writing", async () => {
    const clock = new VirtualClock();
    const abort = vi.fn();
    await expect(readStream(fakeStream(clock, 200_000, 10, 500), { label: "brief", limit: limit(), clock, abort })).rejects.toThrow(/brief: timed out after 12\d s with no reply text/);
    expect(abort).toHaveBeenCalled();
    const c2 = new VirtualClock();
    await expect(readStream(fakeStream(c2, 1_000, 10, 500, 5), { label: "narrative", limit: limit(), clock: c2, abort: () => {} })).rejects.toThrow(/stopped for 3\d s while writing/);
  });
  it("reads its thinking cap live, so a pace measured meanwhile lengthens it", async () => {
    const clock = new VirtualClock();
    let cap = 100_000;
    void clock.sleep(90_000).then(() => (cap = 250_000));
    const r = await readStream(fakeStream(clock, 200_000, 3, 100), { label: "story", limit: limit({ thinkMs: () => cap }), clock, abort: () => {} });
    expect(r.text).toContain("1}");
  });
});

describe("the SubQ model layer measures its own pace", () => {
  const schema = S.obj({ title: S.str() }).json;
  it("records each call's output tokens and seconds, and lowers the calls it keeps open when slow", async () => {
    const clock = new VirtualClock();
    const p = pace();
    const models = createModels({ env: { MODEL_PRESET: "savant" }, meter: new CostMeter(), clock, pace: p, warn: () => {} });
    let open = 0;
    let most = 0;
    // The SubQ client is created lazily inside the router: reach it through the OpenAI SDK's prototype.
    const create = vi.fn(async () => {
      open++;
      most = Math.max(most, open);
      await clock.sleep(100_000);
      open--;
      return { status: "completed", output_text: '{"title":"x"}', output: [], usage: { input_tokens: 10, output_tokens: 5_500 } };
    });
    const { default: OpenAI } = await import("openai");
    const proto = Object.getPrototypeOf(new OpenAI({ apiKey: "x" }).responses) as { create: unknown };
    const spy = vi.spyOn(proto as { create: () => unknown }, "create").mockImplementation(create as never);
    try {
      await models.json({ role: "top", label: "brief", system: "s", user: "u", schema, schemaName: "t", timeoutMs: 300_000 });
      expect(p.tokS()).toBeCloseTo(55, 0);
      expect(p.factor()).toBeGreaterThan(2.5);
      await Promise.all(Array.from({ length: 6 }, () => models.json({ role: "mid", label: "narrative", system: "s", user: "u", schema, schemaName: "t", timeoutMs: 300_000 })));
      expect(most).toBe(openCallsFor(p.factor(), SUBQ_PROFILE.maxConcurrent));
      expect(most).toBeLessThan(SUBQ_PROFILE.maxConcurrent);
    } finally {
      spy.mockRestore();
    }
  });
});
