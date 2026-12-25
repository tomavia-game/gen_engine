import { BURN, STUFF, STUFF_LIVE, Stuff, Tile, type Area, type StuffLink, type StuffView } from "@gen/spec";
import { hash2 } from "../assets/hash";
import type { CellShape } from "./stuffArt";

const FIRM = new Set<number>([Tile.Solid, Tile.OneWay, Tile.Breakable, Tile.Low]);
const FLUID = new Set<number>([Stuff.Water, Stuff.Oil]);
const HELD = ["wire", "latch", "watch", "hang"] as const;

export const burnable = (k: number): boolean => BURN[k] !== undefined;
export const hasStuff = (area: Pick<Area, "stuff" | "links">): boolean => !!area.links?.length || !!area.stuff?.some((k) => k !== Stuff.None);

export interface StuffLook {
  kind: number;
  shape: CellShape;
  mask: number;
  seed: number;
  raised: boolean;
}

export class StuffPlan {
  readonly gates = new Set<number>();
  readonly brittle = new Set<number>();
  readonly flames = new Set<number>();
  readonly over = new Map<number, number>();
  readonly mine: ReadonlyMap<number, number>;
  readonly links: readonly StuffLink[];
  private hangs: { cells: readonly number[]; k: number }[] = [];
  private readonly side: boolean;
  private readonly base: readonly number[];

  constructor(readonly area: Area) {
    this.side = area.view === "side";
    this.links = area.links ?? [];
    this.base = area.stuff ?? [];
    this.links.forEach((l, k) => {
      if (l.kind === "hang") this.hangs.push({ cells: l.cells, k });
      else if ((HELD as readonly string[]).includes(l.kind)) for (const c of l.cells) this.gates.add(c);
      if (l.kind === "brittle") for (const c of l.cells) this.brittle.add(c);
      if (l.kind === "flame") for (const c of l.cells) this.flames.add(c);
      if (l.kind === "over") for (const c of l.cells) this.over.set(c, l.tile);
    });
    const mine = new Map<number, number>();
    const claim = (i: number, tile: number) => {
      if (!FIRM.has(tile)) return;
      if (this.gates.has(i) || this.brittle.has(i) || (this.base[i] ?? 0) !== Stuff.None) mine.set(i, Tile.Empty);
    };
    area.tiles.forEach((t, i) => claim(i, t));
    for (const s of area.sites ?? []) for (const [i, t, p] of s.cells ?? []) if (!p) claim(i, t);
    for (const { cells } of this.hangs) for (const c of cells) mine.set(c, Tile.Empty);
    for (const [c, tile] of this.over) mine.set(c, tile);
    this.mine = mine;
  }

  ground(tiles: readonly number[]): number[] {
    const out = [...tiles];
    for (const [i, t] of this.mine) out[i] = t;
    return out;
  }

  private hung(v: StuffView, i: number): boolean {
    return this.hangs.some(({ cells, k }) => {
      const at = v.hung[k] ?? -1, off = at >= 1000 ? 0 : Math.max(0, at) * v.w;
      return cells.some((c) => c + off === i);
    });
  }

  look(v: StuffView, i: number): StuffLook | null {
    const kind = v.kind[i]!, tile = v.tiles[i]!, firm = FIRM.has(tile);
    if (kind === Stuff.None || FLUID.has(kind)) {
      if (kind !== Stuff.None || !firm || !(this.gates.has(i) || (this.hangs.length && this.hung(v, i)))) return null;
      return { kind: Stuff.None, shape: "gate", mask: this.mask(v, i, (j) => FIRM.has(v.tiles[j]!) && v.kind[j] === Stuff.None && (this.gates.has(j) || this.hung(v, j))), seed: 0, raised: true };
    }
    const shape: CellShape =
      kind === Stuff.Ash ? (this.side ? "back" : "floor")
      : this.brittle.has(i) ? "bars"
      : kind === Stuff.Brush && !firm ? "tuft"
      : tile === Tile.OneWay ? "plank"
      : firm ? "block"
      : this.side ? (kind === Stuff.Ice ? "plank" : "back") : "floor";
    const loose = shape === "tuft" || kind === Stuff.Ash;
    const mask = loose ? 0 : this.mask(v, i, (j) => v.kind[j] === kind && FIRM.has(v.tiles[j]!) === firm && this.brittle.has(i) === this.brittle.has(j));
    return { kind, shape, mask, seed: hash2(i % v.w, Math.floor(i / v.w), kind) % (loose ? 5 : 3), raised: firm || shape === "tuft" || shape === "bars" };
  }

  private mask(v: StuffView, i: number, same: (j: number) => boolean): number {
    const x = i % v.w;
    return (i >= v.w && same(i - v.w) ? 1 : 0) | (x < v.w - 1 && same(i + 1) ? 2 : 0) | (i + v.w < v.w * v.h && same(i + v.w) ? 4 : 0) | (x > 0 && same(i - 1) ? 8 : 0);
  }

  fluid(v: StuffView, i: number): number {
    if (!FLUID.has(v.kind[i]!)) return 0;
    if (v.kind[i] === Stuff.Water && v.tiles[i] === Tile.Water) return 0;
    return v.amount[i]! / STUFF.full;
  }
}

export interface Reading {
  catching: number;
  burning: number;
  near: boolean;
  warning: number;
  live: number;
  wet: number;
  heat: number;
  thaw: number;
  smoke: number;
}

export const newReading = (): Reading => ({ catching: 0, burning: 0, near: false, warning: 0, live: 0, wet: 0, heat: 0, thaw: 0, smoke: 0 });

export function readCell(v: StuffView, i: number, out: Reading): Reading {
  const fire = v.fire[i]!, charge = v.charge[i]!, kind = v.kind[i]!, level = v.level[i]!;
  out.catching = fire > 0 && fire < STUFF_LIVE ? fire / STUFF_LIVE : 0;
  out.burning = fire >= STUFF_LIVE ? 0.45 + 0.55 * Math.min(1, (fire - STUFF_LIVE) / 90) : 0;
  out.warning = charge > 0 && charge < STUFF_LIVE ? charge / STUFF_LIVE : 0;
  out.live = charge >= STUFF_LIVE ? 1 : 0;
  const dry = burnable(kind) && kind !== Stuff.Oil;
  out.wet = dry && kind !== Stuff.Prop && level > 0 ? Math.min(1, 0.35 + level / 60) : 0;
  out.heat = kind === Stuff.Metal ? Math.min(1, level / STUFF.metalCool) : 0;
  out.thaw = kind === Stuff.Ice && level > 0 ? Math.max(0, 1 - level / 40) : 0;
  out.smoke = v.smoke[i]!;
  out.near = !fire && burnable(kind) && !out.wet && besideFire(v, i);
  return out;
}

function besideFire(v: StuffView, i: number): boolean {
  const x = i % v.w;
  return (i >= v.w && v.fire[i - v.w]! >= STUFF_LIVE) || (i + v.w < v.w * v.h && v.fire[i + v.w]! >= STUFF_LIVE) || (x > 0 && v.fire[i - 1]! >= STUFF_LIVE) || (x < v.w - 1 && v.fire[i + 1]! >= STUFF_LIVE);
}

export const smokeAlpha = (s: number): number => (s < 6 ? 0 : Math.min(0.94, 0.12 + s / 105));
