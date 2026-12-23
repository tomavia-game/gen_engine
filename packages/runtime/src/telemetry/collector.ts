import { TELEMETRY_LIMITS, type BuiltWorld, type CameraMode, type FaultWord, type GameSpec, type InputFrame, type SimEvent, type SimState } from "@gen/spec";
import type { CreateRecorder, HostSignal, Recorder } from "@gen/telemetry/record/types";
import type { GamePlayerProps, InputKind } from "../contracts";
import { telemetryAllowed, type ConsentEnv } from "./consent";
import { deviceClass, newSessionId, sessionHeader, type DeviceClass } from "./session";
import { createTransport, type Transport, type TransportOptions } from "./transport";

export type FlushReason = "timer" | "event" | "hidden" | "end";

export interface Collector {
  input(frame: InputFrame): void;
  frame(state: SimState, events: readonly SimEvent[], frameMs: number): void;
  signal(s: HostSignal): void;
  flush(reason: FlushReason): void;
  destroy(): void;
  stop(): void;
  readonly active: boolean;
}

export interface CollectorEnv {
  consent?: ConsentEnv;
  transport?: (o: TransportOptions) => Transport;
  now?: () => number;
  setInterval?: (fn: () => void, ms: number) => unknown;
  clearInterval?: (id: unknown) => void;
  document?: (EventTarget & { visibilityState?: string }) | null;
  window?: EventTarget | null;
  device?: () => DeviceClass;
  sessionId?: () => string;
  warn?: (msg: string, err: unknown) => void;
}

export interface CollectorOptions {
  spec: GameSpec;
  world: BuiltWorld;
  props: Pick<GamePlayerProps, "gameId" | "version" | "onShots" | "telemetry">;
  createRecorder: CreateRecorder | null;
  inp: InputKind;
  r: "2d" | "3d";
  cam?: CameraMode;
  width?: number;
  loadSeconds?: number;
  env?: CollectorEnv;
}

export const TICK_MS = 1000;
export const EARLY_FLUSH_SECONDS = [5, 15] as const;
export const MAX_SCRIPT_FAULTS = 5;

export function createCollector(o: CollectorOptions): Collector | null {
  const tel = o.props.telemetry;
  if (!tel || !tel.endpoint || !o.props.gameId || o.props.onShots || !o.createRecorder) return null;
  const env = o.env ?? {};
  if (!telemetryAllowed(env.consent)) return null;

  const warn = env.warn ?? ((msg: string, err: unknown) => console.warn(msg, err));
  const session = (env.sessionId ?? newSessionId)();
  let recorder: Recorder;
  try {
    const header = sessionHeader({
      spec: o.spec, gameId: o.props.gameId, version: o.props.version, build: tel.build,
      session, dev: (env.device ?? deviceClass)(),
      inp: o.inp, r: o.r, cam: o.cam, probe: tel.probe, width: o.width, loadSeconds: o.loadSeconds,
    });
    if (!header) return null;
    recorder = o.createRecorder({ spec: o.spec, world: o.world, header });
  } catch (e) {
    warn("Play telemetry is off for this game: the recorder could not start.", e);
    return null;
  }

  const endpoint = tel.endpoint;
  const now = env.now ?? (() => Date.now());
  const g = globalThis as { setInterval?: typeof setInterval; clearInterval?: typeof clearInterval; document?: CollectorEnv["document"]; window?: EventTarget };
  const setI = env.setInterval ?? ((fn: () => void, ms: number) => g.setInterval!(fn, ms));
  const clearI = env.clearInterval ?? ((id: unknown) => g.clearInterval!(id as ReturnType<typeof setInterval>));
  const doc = env.document !== undefined ? env.document : (g.document ?? null);
  const win = env.window !== undefined ? env.window : (g.window ?? null);
  const secondsSince = (at: number) => Math.max(0, (now() - at) / 1000);

  let active = true;
  let timer: unknown = null;
  let hiddenAt: number | null = null;
  let paused = false;
  let pausedAt: number | null = null;
  let scriptFaults = 0;
  let flushesDue: number[] | null = null;

  const off = () => {
    if (!active) return;
    active = false;
    clearI(timer);
    doc?.removeEventListener("visibilitychange", onVisibility);
    win?.removeEventListener("pagehide", onPageHide);
    win?.removeEventListener("error", onError);
    win?.removeEventListener("unhandledrejection", onRejection);
  };
  const guard = (fn: () => void) => {
    if (!active) return;
    try {
      fn();
    } catch (e) {
      off();
      warn("Play telemetry stopped for this game after an error; the game is not affected.", e);
    }
  };

  const transport = (env.transport ?? createTransport)({
    session,
    onLost: (n) => guard(() => recorder.signal({ t: "lost", n })),
    onStorageFailed: () => guard(() => recorder.signal({ t: "fault", why: "storage_failed" })),
  });
  if (tel.onStatus) transport.subscribe(tel.onStatus);

  const flush = (reason: FlushReason) =>
    guard(() => {
      if (transport.stopped) return off();
      const hiding = reason === "hidden" || reason === "end";
      let batch = recorder.take();
      if (batch) flushesDue ??= EARLY_FLUSH_SECONDS.map((s) => now() + s * 1000);
      while (batch) {
        transport.send(endpoint, batch, hiding);
        batch = hiding ? recorder.take() : null;
      }
      if (hiding) transport.hide();
    });

  const onTick = () => {
    if (!flushesDue) return flush("timer");
    if (now() < flushesDue[0]!) return;
    const at = flushesDue.shift()!;
    if (!flushesDue.length) flushesDue.push(at + TELEMETRY_LIMITS.flushSeconds * 1000);
    flush("timer");
  };

  const endPause = () => {
    if (pausedAt === null) return;
    recorder.signal({ t: "paused", on: false, seconds: secondsSince(pausedAt) });
    pausedAt = null;
  };
  const startPause = () => {
    pausedAt = now();
    recorder.signal({ t: "paused", on: true });
  };

  const hide = (how: "hidden" | "closed") =>
    guard(() => {
      if (hiddenAt !== null) return;
      endPause();
      hiddenAt = now();
      recorder.signal({ t: "hidden", how });
    });
  const show = () =>
    guard(() => {
      if (hiddenAt === null) return;
      recorder.signal({ t: "visible", seconds: secondsSince(hiddenAt) });
      hiddenAt = null;
      if (paused) startPause();
      transport.show();
    });

  const signal = (s: HostSignal) => {
    guard(() => {
      if (s.t !== "paused") return recorder.signal(s);
      if (s.on === paused) return;
      paused = s.on;
      if (hiddenAt !== null) return;
      if (paused) startPause();
      else endPause();
    });
    if (s.t === "fault") flush("event");
  };
  const scriptFault = (why: FaultWord) => {
    if (++scriptFaults <= MAX_SCRIPT_FAULTS) signal({ t: "fault", why });
  };

  function onVisibility() {
    if (doc?.visibilityState === "hidden") {
      hide("hidden");
      flush("hidden");
    } else show();
  }
  function onPageHide() {
    hide("closed");
    flush("hidden");
  }
  function onError() {
    scriptFault("script_error");
  }
  function onRejection() {
    scriptFault("promise_rejected");
  }

  timer = setI(onTick, TICK_MS);
  doc?.addEventListener("visibilitychange", onVisibility);
  win?.addEventListener("pagehide", onPageHide);
  win?.addEventListener("error", onError);
  win?.addEventListener("unhandledrejection", onRejection);

  return {
    get active() {
      return active;
    },
    input: (frame) => guard(() => recorder.input(frame)),
    frame(state, events, ms) {
      guard(() => recorder.frame(state, events, ms));
      if (events.some((e) => e.t === "end")) flush("event");
    },
    signal,
    flush,
    destroy() {
      hide("closed");
      flush("end");
      off();
      transport.close();
    },
    stop() {
      off();
      transport.clear();
      transport.close();
    },
  };
}
