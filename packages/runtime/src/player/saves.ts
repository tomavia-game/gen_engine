/**
 * Browser saves of open-world games (docs/OPENWORLD.md, "Saving").
 *
 * The sim emits `save` at safehouses, beds, mission ends and on a timer; this module
 * writes a `SaveGame` to local storage under `gen:save:<game id>` (one slot plus one
 * backup) and reads it back for Continue on the title screen. A save is refused when
 * its spec hash or seed differ from the running game, so a save never loads into a
 * different game. Every storage access is guarded: private windows, blocked storage
 * and full quotas leave the game playable, just without saves.
 */
import type { GameSpec, SaveGame, Sim, SimEvent } from "@gen/spec";
import type { SaveAccess } from "../contracts";

/** The subset of Web Storage used here, so tests can pass a map. */
export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_PREFIX = "gen:save:";
export const BACKUP_SUFFIX = ":backup";

/** Text of the toast shown after a successful write. */
export const SAVED_TOAST = "Saved";

/**
 * A stable hash of the spec JSON (without `controls`): two FNV-1a 32-bit lanes with different seeds,
 * as 16 hex characters. Not cryptographic; it only has to tell games apart.
 */
export function specHash(spec: GameSpec): string {
  // Controls are left out: the simulation never reads them, so a version of a game that
  // differs only in its bindings is the same game to a save. A spec without controls
  // hashes exactly as it always did.
  const { controls: _controls, ...game } = spec;
  const s = JSON.stringify(game);
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 15);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}

/** Save key for a game: its published id, else a slug of its title. */
export function saveKey(spec: GameSpec, gameId?: string): string {
  const id = (gameId || "").trim()
    || "t-" + spec.meta.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  return SAVE_PREFIX + id;
}

/** Local storage if the page may use it, else null (sandboxed frames throw on access). */
export function browserStorage(): SaveStorage | null {
  try {
    const ls = typeof window !== "undefined" ? window.localStorage : undefined;
    return ls ?? null;
  } catch {
    return null;
  }
}

export interface SaveSlotOptions {
  spec: GameSpec;
  seed: number;
  gameId?: string;
  version?: string;
  storage?: SaveStorage | null;
  /** Wall clock for `savedAt`; the runtime may read clocks, the sim never does. */
  now?: () => number;
}

export class SaveSlot {
  readonly key: string;
  readonly hash: string;
  private storage: SaveStorage | null;
  private now: () => number;

  constructor(private opts: SaveSlotOptions) {
    this.key = saveKey(opts.spec, opts.gameId);
    this.hash = specHash(opts.spec);
    this.storage = opts.storage === undefined ? browserStorage() : opts.storage;
    this.now = opts.now ?? (() => Date.now());
  }

  /** A parsed save that belongs to this game, or null. */
  private parse(raw: string | null): SaveGame | null {
    if (!raw) return null;
    try {
      const s = JSON.parse(raw) as Partial<SaveGame>;
      if (s.v !== 1 || typeof s.sim !== "string") return null;
      if (s.specHash !== this.hash || s.seed !== this.opts.seed) return null;
      return s as SaveGame;
    } catch {
      return null;
    }
  }

  private get(key: string): string | null {
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  /** The newest save for this game: the slot, else the backup when the slot is missing, damaged or foreign. */
  read(): SaveGame | null {
    return this.parse(this.get(this.key)) ?? this.parse(this.get(this.key + BACKUP_SUFFIX));
  }

  /** Write a save; the previous one becomes the backup. False when storage is unavailable or full. */
  write(sim: string, label: string): boolean {
    const st = this.storage;
    if (!st) return false;
    const save: SaveGame = {
      v: 1,
      game: this.key.slice(SAVE_PREFIX.length),
      version: this.opts.version || "draft",
      seed: this.opts.seed,
      specHash: this.hash,
      savedAt: this.now(),
      label,
      sim,
    };
    const json = JSON.stringify(save);
    try {
      const prev = st.getItem(this.key);
      if (prev && this.parse(prev)) st.setItem(this.key + BACKUP_SUFFIX, prev);
    } catch {
      // A backup that does not fit is dropped below; the new save matters more.
    }
    try {
      st.setItem(this.key, json);
      return true;
    } catch {
      // Out of quota: free the backup and try once more.
      try {
        st.removeItem(this.key + BACKUP_SUFFIX);
        st.setItem(this.key, json);
        return true;
      } catch {
        return false;
      }
    }
  }

  clear(): void {
    try {
      this.storage?.removeItem(this.key);
      this.storage?.removeItem(this.key + BACKUP_SUFFIX);
    } catch {
      /* nothing to clear */
    }
  }
}

export interface SaveHost {
  spec: GameSpec;
  seed: number;
  gameId?: string;
  version?: string;
  sim(): Sim | null;
  /** The sim was replaced by a loaded save: rebuild the area and publish the state. */
  loaded(): void;
  storage?: SaveStorage | null;
  now?: () => number;
}

/**
 * The shell's save controller: writes on `save` events and loads for Continue. Only
 * open-world games save; for anything else this returns null and the shell skips it.
 */
export class GameSaves implements SaveAccess {
  readonly slot: SaveSlot;

  constructor(private host: SaveHost) {
    this.slot = new SaveSlot(host);
  }

  peek(): { label: string; savedAt: number } | null {
    const s = this.slot.read();
    return s ? { label: s.label, savedAt: s.savedAt } : null;
  }

  continueGame(): boolean {
    const sim = this.host.sim();
    const s = this.slot.read();
    if (!sim || !s) return false;
    const before = sim.save();
    try {
      sim.load(s.sim);
    } catch {
      // A save the current engine cannot read: put the fresh game back.
      try {
        sim.load(before);
      } catch {
        /* the fresh state was just produced by this sim; this cannot fail in practice */
      }
      return false;
    }
    this.host.loaded();
    return true;
  }

  /**
   * Write a save for each `save` event in this frame's events and append a "Saved"
   * toast when it worked, so the HUD shows it through its usual toast lane.
   */
  handle(events: SimEvent[]): void {
    let label: string | null = null;
    for (const e of events) if (e.t === "save") label = e.label;
    if (label === null) return;
    const sim = this.host.sim();
    if (!sim) return;
    let data: string;
    try {
      data = sim.save();
    } catch {
      return;
    }
    if (this.slot.write(data, label || defaultLabel(sim))) events.push({ t: "toast", text: SAVED_TOAST });
  }
}

/** "Day 2, Harbor Row" from the state when the sim gave no label. */
function defaultLabel(sim: Sim): string {
  const o = sim.state.open;
  const region = sim.spec.regions.find((r) => r.id === o?.region)?.name;
  return [o ? `Day ${o.clock.day}` : "", region ?? ""].filter(Boolean).join(", ");
}

/** The save controller for a game, or null for games that do not save (no `spec.open`). */
export function createSaves(host: SaveHost): GameSaves | null {
  return host.spec.open ? new GameSaves(host) : null;
}
