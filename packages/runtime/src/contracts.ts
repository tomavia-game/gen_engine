import type {
  Area, BuiltWorld, CameraMode, ControlDevice, ControlIssue, ControlKind, ControlsSpec, FeelStance, GameSpec, InputFrame, ResolvedAssets, ResolvedControls,
  SimEvent, SimState, UiCommand,
} from "@gen/spec";

export interface RendererInit {
  canvas: HTMLCanvasElement;
  spec: GameSpec;
  world: BuiltWorld;
  assets: ResolvedAssets;
  quality: "low" | "high";
}

export interface Renderer {
  init(init: RendererInit): Promise<void>;
  setArea(area: Area): Promise<void>;
  frame(state: SimState, events: readonly SimEvent[], alpha: number, dtSeconds: number): void;
  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void;
  screenToWorld(sx: number, sy: number): { x: number; y: number };
  worldToScreen(wx: number, wy: number): { x: number; y: number };
  drawnTop?(entity: number): number | null;
  capture(maxWidth?: number): Promise<Blob>;
  destroy(): void;
  view?(): { yaw: number; pitch?: number; mode?: CameraMode };
  setCamera?(mode: CameraMode): void;
  lookBy?(yaw: number, pitch: number): void;
  lookRate?(yaw: number, pitch: number): void;
  turnCamera?(rate: number): void;
  turnCameraBy?(radians: number): void;
}

export type InputKind = "keyboard" | "gamepad" | "touch";

export interface InputSource {
  read(aimFrom?: { x: number; y: number }): InputFrame;
  readonly kind: InputKind;
  onKindChange(fn: (kind: InputKind) => void): () => void;
  pushUi(cmd: UiCommand): void;
  consumePause(): boolean;
  destroy(): void;
}

export interface AudioEngine {
  resume(): Promise<void>;
  handle(events: readonly SimEvent[], state: SimState): void;
  ui(name: string): void;
  setVolume(music: number, sfx: number): void;
  setPaused(paused: boolean): void;
  destroy(): void;
}

export interface HudStore {
  getState(): SimState;
  drainEvents(): SimEvent[];
  subscribe(fn: () => void): () => void;
  ask?(): void;
}

export interface HudProps {
  store: HudStore;
  spec: GameSpec;
  assets: ResolvedAssets;
  input: InputSource;
  paused: boolean;
  onPauseToggle(): void;
  onRestart(): void;
  onVolume(music: number, sfx: number): void;
  onSound?(name: string): void;
  project?(worldX: number, worldY: number): { x: number; y: number; visible: boolean };
  drawnTop?(entity: number): number | null;
  world?: BuiltWorld;
  view?(): { yaw: number; pitch?: number; mode?: CameraMode };
  saves?: SaveAccess;
  graphics?: GraphicsChoice;
  camera?: CameraChoice;
  controls?: ControlsChoice;
  onHelp?(): void;
  telemetry?: TelemetryChoice;
}

export interface ControlsChoice {
  readonly kind: ControlKind;
  game(): ControlsSpec;
  player(): ControlsSpec;
  resolved(): ResolvedControls;
  set(player: ControlsSpec): ControlIssue[];
  subscribe(fn: () => void): () => void;
  capture(device: ControlDevice, fn: (input: string | null) => void): () => void;
  saveAsGame?(): Promise<{ ok: boolean; message: string }>;
}

export interface TelemetryChoice {
  enabled(): boolean;
  blocked(): boolean;
  set(on: boolean): void;
}

export interface TelemetryStatus {
  state: "sending" | "waiting" | "refused" | "stopped";
  sent: number;
  queued: number;
  lost: number;
  why?: string;
}

export interface CameraChoice {
  current(): CameraMode;
  modes(): CameraMode[];
  set(mode: CameraMode): void;
}

export interface GraphicsChoice {
  current(): "2d" | "3d";
  set(kind: "2d" | "3d"): void;
}

export interface SaveAccess {
  peek(): { label: string; savedAt: number } | null;
  continueGame(): boolean;
}

export interface GamePlayerProps {
  spec: GameSpec;
  assets: ResolvedAssets;
  balance?: Record<string, number>;
  seed?: number;
  onStart?(): void;
  onEnd?(result: "won" | "lost", state: SimState): void;
  onShots?(shots: { label: string; blob: Blob }[]): void;
  className?: string;
  gameId?: string;
  version?: string;
  renderer?: "auto" | "2d" | "3d";
  quality?: "low" | "high";
  onSaveControls?(controls: ControlsSpec): Promise<{ ok: boolean; message: string }>;
  telemetry?: { endpoint: string; build?: string; probe?: boolean; onStatus?: (s: TelemetryStatus) => void } | false;
}

export interface FeelCue {
  stance: FeelStance;
  sprint: boolean;
  spread: number;
  rest: number;
  aim: number;
  sights: boolean;
  swap: number;
  ready: boolean;
}
