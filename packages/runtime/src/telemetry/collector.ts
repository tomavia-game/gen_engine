import type { BuiltWorld, CameraMode, GameSpec, InputFrame, SimEvent, SimState } from "@gen/spec";
import type { CreateRecorder, HostSignal, Recorder } from "@gen/telemetry/record/types";
import type { GamePlayerProps, InputKind } from "../contracts";
import { telemetryAllowed, type ConsentEnv } from "./consent";
import { FLUSH_MS, deviceClass, newSessionId, sessionHeader, type DeviceClass } from "./session";
import { createTransport, type Transport } from "./transport";

export type FlushReason = "timer" | "hidden" | "end";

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
  transport?: Transport;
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
  env?: CollectorEnv;
}

export function createCollector(o: CollectorOptions): Collector | null {
  const tel = o.props.telemetry;
  if (!tel || !tel.endpoint || !o.props.gameId || o.props.onShots || !o.createRecorder) return null;
  const env = o.env ?? {};
  if (!telemetryAllowed(env.consent)) return null;

  const warn = env.warn ?? ((msg: string, err: unknown) => console.warn(msg, err));
  let recorder: Recorder;
  try {
    const header = sessionHeader({
      spec: o.spec, gameId: o.props.gameId, version: o.props.version, build: tel.build,
      session: (env.sessionId ?? newSessionId)(), dev: (env.device ?? deviceClass)(),
      inp: o.inp, r: o.r, cam: o.cam,
    });
    if (!header) return null;
    recorder = o.createRecorder({ spec: o.spec, world: o.world, header });
  } catch (e) {
    warn("Play telemetry is off for this game: the recorder could not start.", e);
    return null;
  }

  const transport = env.transport ?? createTransport();
  const endpoint = tel.endpoint;
  const g = globalThis as { setInterval?: typeof setInterval; clearInterval?: typeof clearInterval; document?: CollectorEnv["document"]; window?: EventTarget };
  const setI = env.setInterval ?? ((fn: () => void, ms: number) => g.setInterval!(fn, ms));
  const clearI = env.clearInterval ?? ((id: unknown) => g.clearInterval!(id as ReturnType<typeof setInterval>));
  const doc = env.document !== undefined ? env.document : (g.document ?? null);
  const win = env.window !== undefined ? env.window : (g.window ?? null);

  let active = true;
  let hiddenTold = false;

  const off = () => {
    if (!active) return;
    active = false;
    clearI(timer);
    doc?.removeEventListener("visibilitychange", onVisibility);
    win?.removeEventListener("pagehide", onPageHide);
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

  const flush = (reason: FlushReason) =>
    guard(() => {
      if (transport.stopped) return off();
      const batch = recorder.take();
      if (batch) transport.send(endpoint, batch, reason !== "timer");
    });

  const hide = () =>
    guard(() => {
      if (!hiddenTold) {
        hiddenTold = true;
        recorder.signal({ t: "hidden" });
      }
    });

  function onVisibility() {
    if (doc?.visibilityState === "hidden") {
      hide();
      flush("hidden");
    } else if (hiddenTold) {
      guard(() => {
        hiddenTold = false;
        recorder.signal({ t: "visible" });
      });
    }
  }
  function onPageHide() {
    hide();
    flush("hidden");
  }

  const timer = setI(() => flush("timer"), FLUSH_MS);
  doc?.addEventListener("visibilitychange", onVisibility);
  win?.addEventListener("pagehide", onPageHide);

  return {
    get active() {
      return active;
    },
    input: (frame) => guard(() => recorder.input(frame)),
    frame: (state, events, ms) => guard(() => recorder.frame(state, events, ms)),
    signal: (s) => guard(() => recorder.signal(s)),
    flush,
    destroy() {
      hide();
      flush("end");
      off();
    },
    stop: off,
  };
}
