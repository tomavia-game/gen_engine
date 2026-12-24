import type { BuiltWorld, FaultWord, GameSpec, InputFrame, LoadClass, ScreenClass, SimEvent, SimState, TelemetryBatch, UiWord } from "@gen/spec";

export type SessionHeader = Pick<TelemetryBatch, "s" | "g" | "gv" | "dev" | "inp" | "kind" | "diff" | "r" | "cam" | "build" | "auto" | "probe" | "scr" | "load">;

export interface RecorderOptions {
  spec: GameSpec;
  world: BuiltWorld;
  header: SessionHeader;
}

export type HostSignal =
  | { t: "help" }
  | { t: "hidden"; how?: "hidden" | "closed" }
  | { t: "visible"; seconds?: number }
  | { t: "paused"; on: boolean; seconds?: number }
  | { t: "ui"; w: UiWord; on: boolean; seconds?: number }
  | { t: "fault"; why: FaultWord }
  | { t: "lost"; n: number }
  | { t: "restart" }
  | { t: "device"; inp?: TelemetryBatch["inp"]; r?: TelemetryBatch["r"]; cam?: TelemetryBatch["cam"]; scr?: ScreenClass; load?: LoadClass }
  | { t: "rebound"; actions: string[] };

export interface Recorder {
  input(frame: InputFrame): void;
  frame(state: SimState, events: readonly SimEvent[], frameMs: number): void;
  signal(s: HostSignal): void;
  take(): TelemetryBatch | null;
}

export type CreateRecorder = (options: RecorderOptions) => Recorder;
