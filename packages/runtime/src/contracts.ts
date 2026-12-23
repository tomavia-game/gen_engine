/**
 * Seams inside @gen/runtime. The player shell wires these together:
 *
 *   input.read() -> sim.step() -> renderer.frame() + audio.handle() + hud store
 *
 * Renderer, input, audio and HUD are developed independently against these
 * interfaces. None of them may reach into another's internals.
 */
import type {
  Area, BuiltWorld, CameraMode, ControlDevice, ControlIssue, ControlKind, ControlsSpec, GameSpec, InputFrame, ResolvedAssets, ResolvedControls,
  SimEvent, SimState, UiCommand,
} from "@gen/spec";

export interface RendererInit {
  canvas: HTMLCanvasElement;
  spec: GameSpec;
  world: BuiltWorld;
  assets: ResolvedAssets;
  /** Lower detail on weak devices: fewer particles, no post-processing. */
  quality: "low" | "high";
}

export interface Renderer {
  /** Load textures for the start area and build the scene. */
  init(init: RendererInit): Promise<void>;
  /** Called when the sim moves to another area. May be async to load textures; renders a fade meanwhile. */
  setArea(area: Area): Promise<void>;
  /**
   * Draw one frame. `alpha` (0..1) is how far real time is between the last
   * two sim ticks, for interpolation. `events` are the sim events since the
   * previous frame: the renderer turns them into particles, shake and flashes.
   */
  frame(state: SimState, events: readonly SimEvent[], alpha: number, dtSeconds: number): void;
  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void;
  /** World position under a screen point, for mouse aiming. */
  screenToWorld(sx: number, sy: number): { x: number; y: number };
  worldToScreen(wx: number, wy: number): { x: number; y: number };
  /**
   * World y (tiles) of the top of what is drawn for an entity now (its sprite, and its interact marker
   * when one floats above it), so the HUD's objective pin floats clear of the head whatever the sprite's
   * height (#209). Null when it is not drawn. Absent on renderers that do not report it.
   */
  drawnTop?(entity: number): number | null;
  /** PNG or WebP of the current frame, for the visual check and thumbnails. */
  capture(maxWidth?: number): Promise<Blob>;
  destroy(): void;
  /**
   * Open world (R1, docs/OPENWORLD.md): the camera's heading in radians, 0 when "up" on
   * the screen is north (-y). The input layer rotates movement and aim by it so controls
   * are camera-relative. Absent means 0 (the 2D renderer and the fixed diorama camera).
   */
  view?(): { yaw: number; pitch?: number; mode?: CameraMode };
  /**
   * F1 (docs/FLESHOUT.md): the camera mode of a 3D open world: "overhead" (the orbit
   * camera), "chase" or "first". `view().mode` reports it; in chase and first person
   * `view().pitch` is the tilt (radians, positive up) and the input layer fills
   * `InputFrame.look` from the yaw. Absent on renderers with one camera (2D).
   */
  setCamera?(mode: CameraMode): void;
  /** F1: mouse look or a touch drag, radians now (positive yaw turns right, positive pitch looks up). */
  lookBy?(yaw: number, pitch: number): void;
  /** F1: held look rates in radians per second (right stick, Z and X), set every sim tick. */
  lookRate?(yaw: number, pitch: number): void;
  /**
   * Open world (R2 input, docs/OPENWORLD.md): the player's camera-turn input this tick,
   * -1 (turn left) to 1 (turn right), from Z and X, or the right stick when it does not
   * aim. Called every sim tick by the input layer with the value held now (0 when
   * released); the renderer applies its own turn speed. Absent on renderers whose camera
   * does not turn (the north-up 2D renderer).
   */
  turnCamera?(rate: number): void;
  /**
   * Open world (R1 second pass): turn the camera by an angle now, in radians, positive to
   * the right. The input layer calls it with a right-button mouse drag. Absent on
   * renderers whose camera does not turn.
   */
  turnCameraBy?(radians: number): void;
}

export type InputKind = "keyboard" | "gamepad" | "touch";

export interface InputSource {
  /** Build this tick's input. `aimFrom` is the player's screen position for mouse aiming. */
  read(aimFrom?: { x: number; y: number }): InputFrame;
  /** The device used most recently; the HUD shows matching button prompts. */
  readonly kind: InputKind;
  /** Subscribe to device changes. Returns an unsubscribe function. */
  onKindChange(fn: (kind: InputKind) => void): () => void;
  /** Queue a UI command (from HUD clicks) to be delivered with the next read. */
  pushUi(cmd: UiCommand): void;
  /** True once on the frame pause was requested (Escape, Start). */
  consumePause(): boolean;
  destroy(): void;
}

export interface AudioEngine {
  /** Must be called from a user gesture before sound can play. */
  resume(): Promise<void>;
  /** React to sim events and state (music mood, boss, low health, area ambience). */
  handle(events: readonly SimEvent[], state: SimState): void;
  /** UI sounds outside the sim: "ui_move", "ui_select", "ui_back", "pause". */
  ui(name: string): void;
  setVolume(music: number, sfx: number): void;
  setPaused(paused: boolean): void;
  destroy(): void;
}

/**
 * The HUD reads game state through this store rather than receiving props at
 * 60 Hz. The shell publishes a fresh snapshot a few times per second and
 * immediately whenever an event the HUD cares about occurs.
 */
export interface HudStore {
  getState(): SimState;
  /** Events since the HUD last drained them (toasts, banners, hints, quest updates). */
  drainEvents(): SimEvent[];
  subscribe(fn: () => void): () => void;
}

export interface HudProps {
  store: HudStore;
  spec: GameSpec;
  assets: ResolvedAssets;
  input: InputSource;
  paused: boolean;
  onPauseToggle(): void;
  onRestart(): void;
  /** Volume settings changed in the pause menu. */
  onVolume(music: number, sfx: number): void;
  /** UI sounds for the shell to play: "ui_move", "ui_select", "ui_back", and "blip" for dialogue text ticks. */
  onSound?(name: string): void;
  /**
   * Screen position of a point in the current area, in CSS pixels relative to the HUD's
   * root element, and whether it is inside the view. The HUD uses it to pin a marker on
   * the objective target and to point an arrow at it when it is off screen. Works for
   * either renderer. Absent in harnesses that have no renderer.
   */
  project?(worldX: number, worldY: number): { x: number; y: number; visible: boolean };
  /** The renderer's `drawnTop`: where the drawn top of a target entity is, for the pin above it. Absent falls back to the collider height. */
  drawnTop?(entity: number): number | null;
  /** Open world (U1, docs/OPENWORLD.md): the built world, for drawing the minimap and the map screen. */
  world?: BuiltWorld;
  /** Open world: the renderer's camera heading, so the minimap can turn with it (F1: and the mode). */
  view?(): { yaw: number; pitch?: number; mode?: CameraMode };
  /** Open world (U1): the browser save of this game, for Continue on the title screen. Absent without saves. */
  saves?: SaveAccess;
  /**
   * Open world (R1 second pass): the renderer in use and how to change it, for a setting in
   * the pause menu. Absent when the game has only one renderer.
   */
  graphics?: GraphicsChoice;
  /** F1: the camera of a 3D open world and how to change it, for the pause menu. Absent without a choice. */
  camera?: CameraChoice;
  /** The bindings in force and how the player changes them, for Pause, Controls. Absent in harnesses without it. */
  controls?: ControlsChoice;
  /** Play telemetry (`telemetry/`): the "What now?" help was opened. Called once per opening. */
  onHelp?(): void;
  /** Play telemetry: the pause menu's "Share anonymous play data" row. Absent when the host sends no telemetry. */
  telemetry?: TelemetryChoice;
}

/**
 * The controls of this game on this device (`player/controls.ts`; docs/feedback/streams/d-controls.md).
 * Three layers: the engine's defaults for the game's kind, the game's own (`spec.controls`),
 * and this player's changes, kept in the browser per game. All three are `ControlsSpec`
 * values that hold only what differs from the layer below the defaults.
 */
export interface ControlsChoice {
  readonly kind: ControlKind;
  /** The game's own bindings, fitted to its kind (empty when the game has none). */
  game(): ControlsSpec;
  /** This player's changes on top of the game's (empty when there are none). */
  player(): ControlsSpec;
  /** What is in force now: defaults, then the game's, then the player's. */
  resolved(): ResolvedControls;
  /**
   * Replace the player's changes. Checked against the action table on top of the game's
   * own: with issues nothing changes and they are returned; without, the input layer and
   * every hint use the new bindings at once and the browser remembers them for this game.
   * `{}` goes back to the game's controls.
   */
  set(player: ControlsSpec): ControlIssue[];
  /** Called after every change (the HUD re-renders its glyphs). Returns an unsubscribe function. */
  subscribe(fn: () => void): () => void;
  /**
   * Hand the next key, mouse button or pad button press of a device to `fn` as an input
   * string (`@gen/spec` controls.ts) instead of to the game or the menu; Escape (or the
   * pad's Start) cancels with null. One capture at a time; the returned function cancels it.
   */
  capture(device: ControlDevice, fn: (input: string | null) => void): () => void;
  /**
   * Present only for the game's creator: make what is in force the game's own controls for
   * everyone (a new version of the game). Resolves with a line to show.
   */
  saveAsGame?(): Promise<{ ok: boolean; message: string }>;
}

/** Play telemetry's off switch for the pause menu (`telemetry/consent.ts`). */
export interface TelemetryChoice {
  /** Telemetry is on for this game now (the player has not switched it off and the browser allows it). */
  enabled(): boolean;
  /** The browser's do-not-track or Global Privacy Control signal is on: off, and cannot be switched on here. */
  blocked(): boolean;
  /** Switch on or off; remembered on this device. Off stops sending at once; on starts a new session. */
  set(on: boolean): void;
}

/** F1: the camera choice of a 3D open world (`player/camera.ts`). */
export interface CameraChoice {
  /** The mode in use. */
  current(): CameraMode;
  /** The modes offered, in the order the cycle key steps through them. */
  modes(): CameraMode[];
  /** Change the mode now; remembered on this device. */
  set(mode: CameraMode): void;
}

/** The 3D or 2D choice of an open-world game (`player/controller.ts`). */
export interface GraphicsChoice {
  /** The renderer drawing now. */
  current(): "2d" | "3d";
  /** Switch renderers; the game keeps its state. The choice is remembered on this device. */
  set(kind: "2d" | "3d"): void;
}

/** What the title screen needs from the shell's save slot (`player/saves.ts`). */
export interface SaveAccess {
  /** The save Continue would load, or null when this game (same spec and seed) has none. */
  peek(): { label: string; savedAt: number } | null;
  /** Load the save into the running game. False when it could not be loaded; the game stays on the title screen. */
  continueGame(): boolean;
}

export interface GamePlayerProps {
  spec: GameSpec;
  assets: ResolvedAssets;
  balance?: Record<string, number>;
  /** Override the spec's seed (daily runs, tests). */
  seed?: number;
  onStart?(): void;
  /** Called on win or loss with final stats. */
  onEnd?(result: "won" | "lost", state: SimState): void;
  /**
   * Verification mode: no audio, fast-forward to named moments and hand back
   * screenshots through this callback.
   */
  onShots?(shots: { label: string; blob: Blob }[]): void;
  className?: string;
  /**
   * Open world: the published game's id and version ("draft" before publishing), which name
   * its browser save (`gen:save:<gameId>`). Without it the save is keyed by the game's title.
   */
  gameId?: string;
  version?: string;
  /**
   * Open world: which renderer draws the game. "auto" (the default) is 3D on capable
   * devices, falls back to 2D when the first frames are slow, and follows the player's
   * choice in the pause menu; "2d" and "3d" force one and turn the automatic fallback off.
   */
  renderer?: "auto" | "2d" | "3d";
  /** Rendering quality; the default guesses from the device. */
  quality?: "low" | "high";
  /**
   * The creator's play page passes this: save the given controls (sparse, on top of the
   * engine's defaults) as the game's own. The pause menu then offers "Save as this game's
   * controls". Resolves with a line to show the creator.
   */
  onSaveControls?(controls: ControlsSpec): Promise<{ ok: boolean; message: string }>;
  /**
   * Play telemetry (docs/feedback/streams/h-telemetry.md): where anonymous play data is sent
   * (same-origin, e.g. "/api/telemetry") and the site's short build id. Absent or false: off.
   * Never recorded with `onShots` or without `gameId`; the player can switch it off in the pause menu.
   */
  telemetry?: { endpoint: string; build?: string } | false;
}
