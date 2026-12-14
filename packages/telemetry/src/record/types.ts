import type { BuiltWorld, GameSpec, InputFrame, SimEvent, SimState, TelemetryBatch } from "@gen/spec";

/** What the host knows about the session and the recorder cannot see in the sim. */
export type SessionHeader = Pick<TelemetryBatch, "s" | "g" | "gv" | "dev" | "inp" | "kind" | "diff" | "r" | "cam" | "build" | "auto">;

export interface RecorderOptions {
  spec: GameSpec;
  /** For area sizes (the position grid) only. */
  world: BuiltWorld;
  header: SessionHeader;
}

/** Things only the host sees. */
export type HostSignal =
  /** The "What now?" help was opened. */
  | { t: "help" }
  /** The page was hidden or is closing / became visible again. */
  | { t: "hidden" }
  | { t: "visible" }
  /** The player chose Restart (the host is about to make a new sim). */
  | { t: "restart" }
  /** The input device, renderer or camera in use changed. */
  | { t: "device"; inp?: TelemetryBatch["inp"]; r?: TelemetryBatch["r"]; cam?: TelemetryBatch["cam"] }
  /** Actions bound away from the game's defaults (the whole current list). */
  | { t: "rebound"; actions: string[] };

/**
 * Turns a play session into telemetry batches. Pure: it reads the state and events it is
 * handed, never writes to them, never reads a clock and never touches the DOM, so the same
 * code runs in the browser and under the headless bots. All of its work per frame is O(1)
 * apart from the events of that frame; anything heavier runs at most once a second of
 * simulated time.
 */
export interface Recorder {
  /** Once per sim step, with the input that step was given: counts presses per action. Optional for hosts without input. */
  input(frame: InputFrame): void;
  /** Once per drawn frame after the sim stepped: the live state, the events of the frame, and the frame's wall-clock length in milliseconds. */
  frame(state: SimState, events: readonly SimEvent[], frameMs: number): void;
  signal(s: HostSignal): void;
  /**
   * The next batch, or null when there is nothing worth sending (no events, no play since
   * the last one) or the session has sent its last allowed batch. Always within
   * TELEMETRY_LIMITS and valid against TelemetryBatch.
   */
  take(): TelemetryBatch | null;
}

export type CreateRecorder = (options: RecorderOptions) => Recorder;
