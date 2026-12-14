import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { TELEMETRY_LIMITS, type BuiltWorld, type SimState, type TelemetryBatch } from "@gen/spec";
import type { CreateRecorder, HostSignal, Recorder, RecorderOptions } from "@gen/telemetry/record/types";
import { createCollector, type CollectorEnv, type CollectorOptions } from "./collector";
import type { Transport } from "./transport";

const spec = FIXTURES.side_emberwake!;
const world = {} as BuiltWorld;
const state = {} as SimState;

/** A recorder that logs what it is told and hands out a batch whenever something happened. */
function fakeRecorder() {
  const log: string[] = [];
  const signals: HostSignal[] = [];
  let options: RecorderOptions | null = null;
  let pending = 0;
  let seq = 0;
  const rec: Recorder = {
    input: () => void log.push("input"),
    frame: (_s, _e, ms) => {
      log.push(`frame:${ms}`);
      pending++;
    },
    signal: (s) => {
      signals.push(s);
      pending++;
    },
    take: () => {
      if (!pending) return null;
      pending = 0;
      return { ...options!.header, v: 1, seq: seq++, played: 1, wall: 1, ev: [] } as TelemetryBatch;
    },
  };
  const create: CreateRecorder = (o) => {
    options = o;
    return rec;
  };
  return { rec, create, log, signals, options: () => options };
}

function fakeTransport() {
  const sent: { batch: TelemetryBatch; hiding: boolean }[] = [];
  const t: Transport & { stopped: boolean } = {
    stopped: false,
    send: (_e, batch, hiding) => void sent.push({ batch, hiding }),
  };
  return { t, sent };
}

function makeEnv(over: Partial<CollectorEnv> = {}) {
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const win = new EventTarget();
  const { t, sent } = fakeTransport();
  const warn = vi.fn();
  const env: CollectorEnv = {
    consent: { navigator: {}, window: {}, storage: () => null },
    transport: t,
    setInterval: (fn, ms) => setInterval(fn, ms),
    clearInterval: (id) => clearInterval(id as ReturnType<typeof setInterval>),
    document: doc,
    window: win,
    device: () => "desktop",
    sessionId: () => "AAAAAAAAAAAAAAAAAAAAAA",
    warn,
    ...over,
  };
  return { env, doc, win, transport: t, sent, warn };
}

function opts(create: CreateRecorder | null, env: CollectorEnv, props: Partial<CollectorOptions["props"]> = {}): CollectorOptions {
  return {
    spec, world, createRecorder: create, inp: "keyboard", r: "2d", env,
    props: { gameId: "abcd1234efgh", version: "2", telemetry: { endpoint: "/api/telemetry", build: "abc1234" }, ...props },
  };
}

describe("telemetry collector", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is null in verification mode, without a game id or endpoint, when not allowed, or without a recorder", () => {
    const r = fakeRecorder();
    const { env } = makeEnv();
    expect(createCollector(opts(r.create, env, { onShots: () => undefined }))).toBeNull();
    expect(createCollector(opts(r.create, env, { gameId: undefined }))).toBeNull();
    expect(createCollector(opts(r.create, env, { gameId: "preview!" }))).toBeNull();
    expect(createCollector(opts(r.create, env, { telemetry: false }))).toBeNull();
    expect(createCollector(opts(r.create, env, { telemetry: undefined }))).toBeNull();
    expect(createCollector(opts(r.create, env, { telemetry: { endpoint: "" } }))).toBeNull();
    expect(createCollector(opts(null, env))).toBeNull();
    const dnt = makeEnv({ consent: { navigator: { doNotTrack: "1" } } }).env;
    expect(createCollector(opts(r.create, dnt))).toBeNull();
    const gpc = makeEnv({ consent: { navigator: { globalPrivacyControl: true } } }).env;
    expect(createCollector(opts(r.create, gpc))).toBeNull();
    expect(r.options()).toBeNull();
  });

  it("gives the recorder the session header", () => {
    const r = fakeRecorder();
    const { env } = makeEnv();
    const c = createCollector({ ...opts(r.create, env), spec: FIXTURES.open_saltmarrow!, r: "3d", cam: "first", inp: "gamepad" });
    expect(c).not.toBeNull();
    expect(r.options()!.header).toEqual({
      s: "AAAAAAAAAAAAAAAAAAAAAA", g: "abcd1234efgh", gv: 2, dev: "desktop", inp: "gamepad", kind: "open_city",
      diff: FIXTURES.open_saltmarrow!.meta.difficulty, r: "3d", cam: "first", build: "abc1234",
    });
    c!.destroy();
  });

  it("passes frames through and sends only on the flush timer", () => {
    const r = fakeRecorder();
    const { env, sent } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    c.input({} as never);
    c.frame(state, [], 16);
    expect(r.log).toEqual(["input", "frame:16"]);
    expect(sent).toHaveLength(0);
    vi.advanceTimersByTime(TELEMETRY_LIMITS.flushSeconds * 1000);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.hiding).toBe(false);
    // Nothing new: the recorder has nothing, nothing is sent.
    vi.advanceTimersByTime(TELEMETRY_LIMITS.flushSeconds * 1000);
    expect(sent).toHaveLength(1);
    c.destroy();
  });

  it("on hide: tells the recorder and flushes with the beacon; on return: visible", () => {
    const r = fakeRecorder();
    const { env, doc, win, sent } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(r.signals).toEqual([{ t: "hidden" }]);
    expect(sent.map((s) => s.hiding)).toEqual([true]);
    // pagehide right after: no second "hidden", nothing new to send.
    win.dispatchEvent(new Event("pagehide"));
    expect(r.signals).toEqual([{ t: "hidden" }]);
    expect(sent).toHaveLength(1);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(r.signals).toEqual([{ t: "hidden" }, { t: "visible" }]);
    c.destroy();
  });

  it("on destroy: one last batch with the beacon, then nothing more", () => {
    const r = fakeRecorder();
    const { env, doc, sent } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    c.frame(state, [], 16);
    c.destroy();
    expect(r.signals).toEqual([{ t: "hidden" }]);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.hiding).toBe(true);
    expect(c.active).toBe(false);
    c.frame(state, [], 16);
    vi.advanceTimersByTime(TELEMETRY_LIMITS.flushSeconds * 3000);
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(sent).toHaveLength(1);
  });

  it("switched off: stops at once and sends nothing, not even on destroy", () => {
    const r = fakeRecorder();
    const { env, win, sent } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    c.frame(state, [], 16);
    c.stop();
    vi.advanceTimersByTime(TELEMETRY_LIMITS.flushSeconds * 1000);
    win.dispatchEvent(new Event("pagehide"));
    c.destroy();
    expect(sent).toHaveLength(0);
    expect(r.log).toEqual(["frame:16"]);
  });

  it("an exception in the recorder turns it off for the session without reaching the caller", () => {
    const r = fakeRecorder();
    const { env, sent, warn } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    r.rec.frame = () => {
      throw new Error("bug in the recorder");
    };
    expect(() => c.frame(state, [], 16)).not.toThrow();
    expect(c.active).toBe(false);
    expect(() => c.frame(state, [], 16)).not.toThrow();
    expect(() => c.signal({ t: "help" })).not.toThrow();
    vi.advanceTimersByTime(TELEMETRY_LIMITS.flushSeconds * 1000);
    c.destroy();
    expect(sent).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("an exception in take or in the transport is contained too", () => {
    const r = fakeRecorder();
    const { env, warn } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    r.rec.take = () => {
      throw new Error("bad batch");
    };
    c.frame(state, [], 16);
    expect(() => vi.advanceTimersByTime(TELEMETRY_LIMITS.flushSeconds * 1000)).not.toThrow();
    expect(c.active).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);

    const r2 = fakeRecorder();
    const bad = makeEnv({ transport: { stopped: false, send: () => { throw new Error("no network"); } } });
    const c2 = createCollector(opts(r2.create, bad.env))!;
    c2.frame(state, [], 16);
    expect(() => c2.flush("timer")).not.toThrow();
    expect(c2.active).toBe(false);
  });

  it("a recorder that cannot start means no collector", () => {
    const { env, warn } = makeEnv();
    const c = createCollector(opts(() => { throw new Error("no"); }, env));
    expect(c).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("once the transport has stopped, the collector stops", () => {
    const r = fakeRecorder();
    const { env, transport } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    transport.stopped = true;
    c.frame(state, [], 16);
    vi.advanceTimersByTime(TELEMETRY_LIMITS.flushSeconds * 1000);
    expect(c.active).toBe(false);
  });
});
