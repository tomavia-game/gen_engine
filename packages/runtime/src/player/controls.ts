import {
  CONTROL_DEFAULTS, ControlsSpec, controlIssues, controlKind, controlsEmpty, controlsOf, controlsSummary, fitControls, hasPower, mergeControls, powerIssues, resolveControls,
  sparseControls, type ControlDevice, type ControlIssue, type ControlKind, type ControlsSummary, type GameSpec, type ResolvedControls,
} from "@gen/spec";
import type { ControlsChoice } from "../contracts";
import { saveKey } from "./saves";

export function controlsKey(spec: GameSpec, gameId?: string): string {
  return `gx.controls:${saveKey(spec, gameId)}`;
}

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

function layerIssues(kind: ControlKind, game: ControlsSpec, player: ControlsSpec): ControlIssue[] {
  const merged = mergeControls(game, player);
  return [...controlIssues(kind, merged), ...(hasPower(kind, game) ? powerIssues(kind, merged) : [])];
}

export function fitPlayerControls(kind: ControlKind, game: ControlsSpec, player: unknown): ControlsSpec {
  const parsed = ControlsSpec.safeParse(player ?? {});
  if (!parsed.success) return {};
  let mine: ControlsSpec = parsed.data.touch ? { touch: parsed.data.touch } : {};
  for (const d of ["keyboard", "gamepad"] as const) {
    const own = Object.entries(parsed.data[d] ?? {}).filter(([id]) => id in CONTROL_DEFAULTS[kind][d]);
    if (own.length) mine[d] = Object.fromEntries(own);
  }
  for (let round = 0; round < 64; round++) {
    const issues = layerIssues(kind, game, mine);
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
      mine = mine.touch ? { touch: mine.touch } : {};
      break;
    }
  }
  return sparseOnGame(kind, game, mine);
}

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
  storage?: ControlsStorage | null;
  apply?(resolved: ResolvedControls): void;
  capture?(device: ControlDevice, fn: (input: string | null) => void): () => void;
  onSaveControls?(controls: ControlsSpec): Promise<{ ok: boolean; message: string }>;
}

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
    this.gameLayer = controlsOf(this.kind, opts.spec, fitControls(this.kind, opts.spec.controls));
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

  resolved(): ResolvedControls {
    return resolveControls(this.kind, this.gameLayer, this.playerLayer);
  }

  apply(): void {
    this.opts.apply?.(this.resolved());
  }

  summary(): ControlsSummary {
    return controlsSummary(this.kind, this.gameLayer, this.playerLayer);
  }

  set(player: ControlsSpec): ControlIssue[] {
    const parsed = ControlsSpec.safeParse(player ?? {});
    if (!parsed.success) return [{ code: "bad_input", message: "These controls could not be read." }];
    const issues = layerIssues(this.kind, this.gameLayer, parsed.data);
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
    }
  }
}
