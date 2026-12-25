import type { BuiltWorld, GameSpec, InputFrame, SimEvent, SimState, TelemetryBatch } from "@gen/spec";

export type SessionHeader = Pick<TelemetryBatch, "s" | "g" | "gv" | "dev" | "inp" | "kind" | "diff" | "r" | "cam" | "build" | "auto">;

export interface RecorderOptions {
  spec: GameSpec;
  world: BuiltWorld;
  header: SessionHeader;
}

export type HostSignal =
  | { t: "help" }
  | { t: "hidden" }
  | { t: "visible" }
  | { t: "restart" }
  | { t: "device"; inp?: TelemetryBatch["inp"]; r?: TelemetryBatch["r"]; cam?: TelemetryBatch["cam"] }
  | { t: "rebound"; actions: string[] };

export interface Recorder {
  input(frame: InputFrame): void;
  frame(state: SimState, events: readonly SimEvent[], frameMs: number): void;
  signal(s: HostSignal): void;
  take(): TelemetryBatch | null;
}

export type CreateRecorder = (options: RecorderOptions) => Recorder;
