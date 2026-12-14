/**
 * The browser shell around the telemetry recorder (docs/feedback/streams/h-telemetry.md, W3).
 *
 * The recorder (`@gen/telemetry`) turns sim state and events into batches and is pure; the
 * collector owns everything that touches the browser: the session id, the flush timer
 * (`setInterval`, never the frame loop), the page's visibility and unload, and the transport.
 *
 * It costs a frame nothing it can avoid: `input` and `frame` only hand data to the recorder;
 * taking and sending a batch happens on the timer and on page hide. Every call into the
 * recorder and the transport is guarded: an exception switches the collector off for the
 * rest of the session (one console warning) and never reaches the game loop.
 *
 * Nothing is recorded in verification and screenshot modes (`onShots`), without a game id,
 * without an endpoint, or when `telemetryAllowed()` says no (consent.ts).
 */
import type { BuiltWorld, CameraMode, GameSpec, InputFrame, SimEvent, SimState } from "@gen/spec";
import type { CreateRecorder, HostSignal, Recorder } from "@gen/telemetry/record/types";
import type { GamePlayerProps, InputKind } from "../contracts";
import { telemetryAllowed, type ConsentEnv } from "./consent";
import { FLUSH_MS, deviceClass, newSessionId, sessionHeader, type DeviceClass } from "./session";
import { createTransport, type Transport } from "./transport";

export type FlushReason = "timer" | "hidden" | "end";

export interface Collector {
  /** Once per sim step, with the input frame that step was given. */
  input(frame: InputFrame): void;
  /** Once per drawn frame while playing, after the frame's events were gathered. */
  frame(state: SimState, events: readonly SimEvent[], frameMs: number): void;
  signal(s: HostSignal): void;
  /** Take the next batch and send it (with the beacon when the page is hiding). */
  flush(reason: FlushReason): void;
  /** The game is going away: one last batch, then nothing more. */
  destroy(): void;
  /** The player switched telemetry off: drop everything, send nothing more. */
  stop(): void;
  /** False once stopped, destroyed or switched off by an error. */
  readonly active: boolean;
}

/** Browser pieces the collector uses; tests replace them. */
export interface CollectorEnv {
  consent?: ConsentEnv;
  transport?: Transport;
  setInterval?: (fn: () => void, ms: number) => unknown;
  clearInterval?: (id: unknown) => void;
  /** Where `visibilitychange` fires, and the visibility it reports. */
  document?: (EventTarget & { visibilityState?: string }) | null;
  /** Where `pagehide` fires. */
  window?: EventTarget | null;
  device?: () => DeviceClass;
  sessionId?: () => string;
  warn?: (msg: string, err: unknown) => void;
}

export interface CollectorOptions {
  spec: GameSpec;
  world: BuiltWorld;
  props: Pick<GamePlayerProps, "gameId" | "version" | "onShots" | "telemetry">;
  /** The recorder factory; null while @gen/telemetry has none (the collector is then off). */
  createRecorder: CreateRecorder | null;
  /** What is in use at the start: the input device, the renderer and (3D open world) the camera. */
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
  /** The recorder was told the page is hidden and has not been told it is back. */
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
      // Leaving the game counts as closing it: the recorder writes its "quit" before the last batch.
      hide();
      flush("end");
      off();
    },
    stop: off,
  };
}
