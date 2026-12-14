/**
 * The controls of one game on this device (docs/feedback/streams/d-controls.md): the
 * engine's defaults for the game's kind, the game's own (`spec.controls`) and this
 * player's changes, which are kept in the browser per game (keyed like the browser save,
 * as the camera choice is: player/camera.ts). Implements `ControlsChoice` for the pause
 * menu; the player shell gives the resolved bindings to the input and to the labels.
 *
 * A stored entry can never break input: it is checked on load against the game as it is
 * now, and entries that clash are dropped (the player's, never the game's): `fitControls`
 * semantics on top of the game's own layer.
 */
import {
  CONTROL_DEFAULTS, ControlsSpec, controlIssues, controlKind, controlsEmpty, controlsSummary, fitControls, mergeControls, resolveControls,
  sparseControls, type ControlDevice, type ControlIssue, type ControlKind, type ControlsSummary, type GameSpec, type ResolvedControls,
} from "@gen/spec";
import type { ControlsChoice } from "../contracts";
import { saveKey } from "./saves";

/** The storage key of one game's controls on this device. */
export function controlsKey(spec: GameSpec, gameId?: string): string {
  return `gx.controls:${saveKey(spec, gameId)}`;
}

/** Storage the choice reads and writes (localStorage in the browser; a map in tests). */
export interface ControlsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function browserStorage(): ControlsStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * The part of a player's stored changes that can be used on top of the game's own: fitted
 * to the kind, then, while the two together still have issues, the player's entries the
 * issues name are dropped. Sparse; `{}` when nothing is kept.
 */
export function fitPlayerControls(kind: ControlKind, game: ControlsSpec, player: unknown): ControlsSpec {
  const parsed = ControlsSpec.safeParse(player ?? {});
  if (!parsed.success) return {};
  // Not made sparse against the defaults: a player may put back a default the game changed.
  let mine: ControlsSpec = parsed.data.touch ? { touch: parsed.data.touch } : {};
  for (const d of ["keyboard", "gamepad"] as const) {
    const own = Object.entries(parsed.data[d] ?? {}).filter(([id]) => id in CONTROL_DEFAULTS[kind][d]);
    if (own.length) mine[d] = Object.fromEntries(own);
  }
  for (let round = 0; round < 64; round++) {
    const issues = controlIssues(kind, mergeControls(game, mine));
    if (!issues.length) break;
    let dropped = false;
    for (const i of issues) {
      if (!i.device) continue;
      for (const id of [i.action, i.other]) {
        const own = mine[i.device];
        if (id && own && id in own) {
          const rest = { ...own };
          delete rest[id];
          mine = { ...mine, [i.device]: rest };
          dropped = true;
        }
      }
    }
    if (!dropped) {
      // Nothing of the player's is named: keep only the game's.
      mine = mine.touch ? { touch: mine.touch } : {};
      break;
    }
  }
  return sparseOnGame(kind, game, mine);
}

/**
 * The player's layer, sparse against what the game already has: an entry that equals the
 * game's binding (or, where the game has none, the default) says nothing and is dropped.
 */
function sparseOnGame(kind: ControlKind, game: ControlsSpec, player: ControlsSpec): ControlsSpec {
  const base = resolveControls(kind, game);
  const out: ControlsSpec = {};
  for (const d of ["keyboard", "gamepad"] as const) {
    const keep = Object.entries(player[d] ?? {}).filter(([id, inputs]) => {
      const b = base[d][id];
      return !!b && !(b.length === inputs.length && b.every((x, i) => x === inputs[i]));
    });
    if (keep.length) out[d] = Object.fromEntries(keep.map(([id, v]) => [id, [...v]]));
  }
  const t = player.touch;
  const touch: NonNullable<ControlsSpec["touch"]> = {};
  if (t?.stick && t.stick !== base.touch.stick) touch.stick = t.stick;
  if (t?.size && t.size !== base.touch.size) touch.size = t.size;
  if (touch.stick || touch.size) out.touch = touch;
  return out;
}

export interface ControlsStoreOptions {
  spec: GameSpec;
  gameId?: string;
  /** Defaults to the browser's localStorage; null for none (the choice lasts for the session). */
  storage?: ControlsStorage | null;
  /** Apply the bindings in force to the input and the labels (called on creation and after every change). */
  apply?(resolved: ResolvedControls): void;
  /** Hands the next press to a rebinding screen (the input's `capture`). */
  capture?(device: ControlDevice, fn: (input: string | null) => void): () => void;
  /** The creator's save (`GamePlayerProps.onSaveControls`). */
  onSaveControls?(controls: ControlsSpec): Promise<{ ok: boolean; message: string }>;
}

/**
 * The controls of a game on this device. `choice` is what the HUD gets (`HudProps.controls`);
 * `saveAsGame` is on it only when the creator's save is given.
 */
export class PlayerControls {
  readonly kind: ControlKind;
  readonly choice: ControlsChoice;
  private gameLayer: ControlsSpec;
  private playerLayer: ControlsSpec;
  private storage: ControlsStorage | null;
  private key: string;
  private fns = new Set<() => void>();

  constructor(private opts: ControlsStoreOptions) {
    this.kind = controlKind(opts.spec);
    this.gameLayer = fitControls(this.kind, opts.spec.controls);
    this.storage = opts.storage === undefined ? browserStorage() : opts.storage;
    this.key = controlsKey(opts.spec, opts.gameId);
    this.playerLayer = fitPlayerControls(this.kind, this.gameLayer, this.load());
    const choice: ControlsChoice = {
      kind: this.kind,
      game: () => this.gameLayer,
      player: () => this.playerLayer,
      resolved: () => this.resolved(),
      set: (player) => this.set(player),
      subscribe: (fn) => {
        this.fns.add(fn);
        return () => this.fns.delete(fn);
      },
      capture: (device, fn) => (opts.capture ? opts.capture(device, fn) : () => {}),
    };
    const save = opts.onSaveControls;
    if (save) choice.saveAsGame = () => save(sparseControls(this.kind, mergeControls(this.gameLayer, this.playerLayer)));
    this.choice = choice;
  }

  /** What is in force: defaults, then the game's, then the player's. */
  resolved(): ResolvedControls {
    return resolveControls(this.kind, this.gameLayer, this.playerLayer);
  }

  /** Give the bindings in force to the input and the labels. */
  apply(): void {
    this.opts.apply?.(this.resolved());
  }

  /** Which actions the game and the player changed, without key names (play tracking). */
  summary(): ControlsSummary {
    return controlsSummary(this.kind, this.gameLayer, this.playerLayer);
  }

  /** Replace the player's changes; with issues nothing changes and they are returned. */
  set(player: ControlsSpec): ControlIssue[] {
    const parsed = ControlsSpec.safeParse(player ?? {});
    if (!parsed.success) return [{ code: "bad_input", message: "These controls could not be read." }];
    const issues = controlIssues(this.kind, mergeControls(this.gameLayer, parsed.data));
    if (issues.length) return issues;
    this.playerLayer = sparseOnGame(this.kind, this.gameLayer, parsed.data);
    this.store();
    this.apply();
    for (const fn of [...this.fns]) fn();
    return [];
  }

  private load(): unknown {
    try {
      const raw = this.storage?.getItem(this.key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private store(): void {
    try {
      if (controlsEmpty(this.playerLayer)) this.storage?.removeItem(this.key);
      else this.storage?.setItem(this.key, JSON.stringify(this.playerLayer));
    } catch {
      /* storage blocked: the choice lasts for this session */
    }
  }
}
