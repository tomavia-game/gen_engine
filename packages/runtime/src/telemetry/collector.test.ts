import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { TELEMETRY_LIMITS, type BuiltWorld, type SimState, type TelemetryBatch } from "@gen/spec";
import type { CreateRecorder, HostSignal, Recorder, RecorderOptions } from "@gen/telemetry/record/types";
import { createCollector, MAX_SCRIPT_FAULTS, type CollectorEnv, type CollectorOptions } from "./collector";
import type { TelemetryStatus } from "../contracts";
import type { Transport, TransportOptions } from "./transport";

const spec = FIXTURES.side_emberwake!;
const world = {} as BuiltWorld;
const state = {} as SimState;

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
  const calls: string[] = [];
  let options: TransportOptions | null = null;
  const status: TelemetryStatus = { state: "sending", sent: 0, queued: 0, lost: 0 };
  const t: Transport & { stopped: boolean } = {
    stopped: false,
    send: (_e, batch, hiding) => void sent.push({ batch, hiding }),
    hide: () => void calls.push("hide"),
    show: () => void calls.push("show"),
    clear: () => void calls.push("clear"),
    close: () => void calls.push("close"),
    status: () => status,
    subscribe: (fn) => (fn(status), () => undefined),
  };
  const create = (o: TransportOptions) => ((options = o), t);
  return { t, sent, calls, create, options: () => options! };
}

function makeEnv(over: Partial<CollectorEnv> = {}) {
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const win = new EventTarget();
  const { t, sent, calls, create, options } = fakeTransport();
  const warn = vi.fn();
  const env: CollectorEnv = {
    consent: { navigator: {}, window: {}, storage: () => null },
    transport: create,
    setInterval: (fn, ms) => setInterval(fn, ms),
    clearInterval: (id) => clearInterval(id as ReturnType<typeof setInterval>),
    document: doc,
    window: win,
    device: () => "desktop",
    sessionId: () => "AAAAAAAAAAAAAAAAAAAAAA",
    warn,
    ...over,
  };
  return { env, doc, win, transport: t, sent, warn, calls, options };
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

  it("passes frames through; sends the first batch within a second, then after 5 and 15 seconds, then every flush interval", () => {
    const r = fakeRecorder();
    const { env, sent } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    c.input({} as never);
    c.frame(state, [], 16);
    expect(r.log).toEqual(["input", "frame:16"]);
    expect(sent).toHaveLength(0);
    vi.advanceTimersByTime(1000);
    expect(sent.map((x) => x.hiding)).toEqual([false]);
    const at: number[] = [];
    for (let i = 1; i <= 80; i++) {
      c.frame(state, [], 16);
      const n = sent.length;
      vi.advanceTimersByTime(1000);
      if (sent.length > n) at.push(i);
    }
    expect(at).toEqual([5, 15, 15 + TELEMETRY_LIMITS.flushSeconds, 15 + 2 * TELEMETRY_LIMITS.flushSeconds]);
    c.destroy();
  });

  it("keeps asking once a second until play has begun", () => {
    const r = fakeRecorder();
    const { env, sent } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    vi.advanceTimersByTime(20_000);
    expect(sent).toHaveLength(0);
    c.frame(state, [], 16);
    vi.advanceTimersByTime(1000);
    expect(sent).toHaveLength(1);
    c.destroy();
  });

  it("sends at once when the game ends and after a fault", () => {
    const r = fakeRecorder();
    const { env, sent } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    c.frame(state, [{ t: "end", result: "won", text: "" }], 16);
    expect(sent.map((x) => x.hiding)).toEqual([false]);
    c.signal({ t: "fault", why: "webgl_lost" });
    expect(sent).toHaveLength(2);
    c.signal({ t: "help" });
    expect(sent).toHaveLength(2);
    c.destroy();
  });

  it("times a pause, and leaves the hidden part of it out", () => {
    const r = fakeRecorder();
    const { env, doc } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    const visibility = (v: string) => {
      doc.visibilityState = v;
      doc.dispatchEvent(new Event("visibilitychange"));
    };
    c.signal({ t: "paused", on: true });
    vi.advanceTimersByTime(4000);
    c.signal({ t: "paused", on: false });
    c.signal({ t: "paused", on: true });
    vi.advanceTimersByTime(2000);
    visibility("hidden");
    vi.advanceTimersByTime(60_000);
    visibility("visible");
    vi.advanceTimersByTime(3000);
    c.signal({ t: "paused", on: false });
    expect(r.signals).toEqual([
      { t: "paused", on: true }, { t: "paused", on: false, seconds: 4 },
      { t: "paused", on: true }, { t: "paused", on: false, seconds: 2 }, { t: "hidden", how: "hidden" },
      { t: "visible", seconds: 60 }, { t: "paused", on: true }, { t: "paused", on: false, seconds: 3 },
    ]);
    c.destroy();
  });

  it("counts script errors without reading them, at most a few per play, and stops listening at the end", () => {
    const r = fakeRecorder();
    const { env, win } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    const secret = Object.defineProperty(new Event("error"), "message", { get: () => { throw new Error("read"); } });
    win.dispatchEvent(secret);
    win.dispatchEvent(new Event("unhandledrejection"));
    expect(r.signals).toEqual([{ t: "fault", why: "script_error" }, { t: "fault", why: "promise_rejected" }]);
    for (let i = 0; i < 20; i++) win.dispatchEvent(new Event("error"));
    expect(r.signals).toHaveLength(MAX_SCRIPT_FAULTS);
    expect(c.active).toBe(true);
    c.destroy();
    const n = r.signals.length;
    win.dispatchEvent(new Event("error"));
    expect(r.signals).toHaveLength(n);
  });

  it("passes on what the transport lost, a failed storage and the status", () => {
    const r = fakeRecorder();
    const { env, options } = makeEnv();
    const onStatus = vi.fn();
    const c = createCollector(opts(r.create, env, { telemetry: { endpoint: "/api/telemetry", probe: true, onStatus } }))!;
    expect(options().session).toBe("AAAAAAAAAAAAAAAAAAAAAA");
    expect(r.options()!.header.probe).toBe(true);
    options().onLost!(2);
    options().onStorageFailed!();
    expect(r.signals).toEqual([{ t: "lost", n: 2 }, { t: "fault", why: "storage_failed" }]);
    expect(onStatus).toHaveBeenCalledWith({ state: "sending", sent: 0, queued: 0, lost: 0 });
    c.destroy();
  });

  it("on hide: tells the recorder and flushes with the beacon; on return: visible", () => {
    const r = fakeRecorder();
    const { env, doc, win, sent, calls } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(r.signals).toEqual([{ t: "hidden", how: "hidden" }]);
    expect(sent.map((s) => s.hiding)).toEqual([true]);
    win.dispatchEvent(new Event("pagehide"));
    expect(r.signals).toEqual([{ t: "hidden", how: "hidden" }]);
    expect(sent).toHaveLength(1);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(r.signals).toEqual([{ t: "hidden", how: "hidden" }, { t: "visible", seconds: 0 }]);
    expect(calls).toContain("show");
    c.destroy();
  });

  it("on destroy: one last batch with the beacon, then nothing more", () => {
    const r = fakeRecorder();
    const { env, doc, sent, calls } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    c.frame(state, [], 16);
    c.destroy();
    expect(r.signals).toEqual([{ t: "hidden", how: "closed" }]);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.hiding).toBe(true);
    expect(c.active).toBe(false);
    expect(calls.at(-1)).toBe("close");
    c.frame(state, [], 16);
    vi.advanceTimersByTime(TELEMETRY_LIMITS.flushSeconds * 3000);
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(sent).toHaveLength(1);
  });

  it("switched off: stops at once, clears the queue and sends nothing, not even on destroy", () => {
    const r = fakeRecorder();
    const { env, win, sent, calls } = makeEnv();
    const c = createCollector(opts(r.create, env))!;
    c.frame(state, [], 16);
    c.stop();
    expect(calls).toEqual(["clear", "close"]);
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
    const bad = makeEnv({ transport: () => ({ ...fakeTransport().t, send: () => { throw new Error("no network"); } }) });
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
