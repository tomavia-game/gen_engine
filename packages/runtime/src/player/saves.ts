import type { GameSpec, SaveGame, Sim, SimEvent } from "@gen/spec";
import type { SaveAccess } from "../contracts";

export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_PREFIX = "gen:save:";
export const BACKUP_SUFFIX = ":backup";

export const SAVED_TOAST = "Saved";

export function specHash(spec: GameSpec): string {
  const { controls: _controls, ...game } = spec;
  const { hud: _hud, ...meta } = spec.meta;
  const s = JSON.stringify({ ...game, meta });
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 15);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}

export function saveKey(spec: GameSpec, gameId?: string): string {
  const id = (gameId || "").trim()
    || "t-" + spec.meta.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  return SAVE_PREFIX + id;
}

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

  read(): SaveGame | null {
    return this.parse(this.get(this.key)) ?? this.parse(this.get(this.key + BACKUP_SUFFIX));
  }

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
    }
    try {
      st.setItem(this.key, json);
      return true;
    } catch {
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
    }
  }
}

export interface SaveHost {
  spec: GameSpec;
  seed: number;
  gameId?: string;
  version?: string;
  sim(): Sim | null;
  loaded(): void;
  storage?: SaveStorage | null;
  now?: () => number;
}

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
      try {
        sim.load(before);
      } catch {
      }
      return false;
    }
    this.host.loaded();
    return true;
  }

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

function defaultLabel(sim: Sim): string {
  const o = sim.state.open;
  const region = sim.spec.regions.find((r) => r.id === o?.region)?.name;
  return [o ? `Day ${o.clock.day}` : "", region ?? ""].filter(Boolean).join(", ");
}

export function createSaves(host: SaveHost): GameSaves | null {
  return host.spec.open ? new GameSaves(host) : null;
}
