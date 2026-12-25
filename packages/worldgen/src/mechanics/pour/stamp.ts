import { Stuff, Tile, type SiteRole, type SiteStep, type StuffLink, type SubstanceId } from "@gen/spec";
import type { Rng } from "../../rng";

export interface Stamp {
  kind: string;
  substance: SubstanceId;
  second?: SubstanceId;
  w: number;
  h: number;
  ground: number;
  tiles: number[];
  stuff: number[];
  links: StuffLink[];
  entry: { x: number; y: number };
  goal: { x: number; y: number };
  plan: SiteStep[];
  after: [index: number, tile: number][];
}

export interface StampContext {
  rng: Rng;
  role: SiteRole;
  substance: SubstanceId;
  strength: number;
  gap: number;
  rise: number;
  swims?: boolean;
}

export type StampMaker = (c: StampContext) => Stamp | undefined;

type Cell = readonly [tile: number, stuff: number];

export const PLAIN: Cell = [Tile.Solid, Stuff.None];
export const AIR: Cell = [Tile.Empty, Stuff.None];
export const BRUSH: Cell = [Tile.Solid, Stuff.Brush];
export const VINE: Cell = [Tile.Empty, Stuff.Brush];
export const PLANK: Cell = [Tile.OneWay, Stuff.Timber];
export const DECK: Cell = [Tile.Empty, Stuff.Timber];
export const METAL: Cell = [Tile.Solid, Stuff.Metal];
export const STRIP: Cell = [Tile.Empty, Stuff.Metal];
export const SOCKET: Cell = [Tile.Solid, Stuff.Socket];
export const POOL: Cell = [Tile.Empty, Stuff.Water];
export const DEEP: Cell = [Tile.Water, Stuff.Water];
export const SPIKES: Cell = [Tile.Hazard, Stuff.None];
export const VOID: Cell = [Tile.Pit, Stuff.None];
export const RAIL: Cell = [Tile.Low, Stuff.None];
export const ICE: Cell = [Tile.Solid, Stuff.Ice];
export const OIL: Cell = [Tile.Empty, Stuff.Oil];

export class Plate {
  readonly tiles: number[];
  readonly stuff: number[];
  readonly links: StuffLink[] = [];
  readonly plan: SiteStep[] = [];
  readonly after = new Map<number, number>();

  constructor(readonly w: number, readonly h: number) {
    this.tiles = new Array(w * h).fill(Tile.Solid);
    this.stuff = new Array(w * h).fill(Stuff.None);
  }

  at(x: number, y: number): number {
    return y * this.w + x;
  }

  put(c: Cell, x: number, y: number, w = 1, h = 1): number[] {
    const out: number[] = [];
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
        const i = this.at(xx, yy);
        this.tiles[i] = c[0];
        this.stuff[i] = c[1];
        out.push(i);
      }
    return out;
  }

  gone(cells: number[], tile: number = Tile.Empty): number[] {
    for (const i of cells) this.after.set(i, tile);
    return cells;
  }

  link(l: StuffLink): void {
    this.links.push(l);
  }

  go(x: number, y: number): this {
    this.plan.push({ do: "go", x, y });
    return this;
  }

  aim(x: number, y: number, state = 1): this {
    this.plan.push({ do: "aim_use", x: x + 0.5, y: y + 0.5, state });
    return this;
  }

  wait(x: number, y: number, seconds: number): this {
    this.plan.push({ do: "wait", x, y, seconds });
    return this;
  }

  done(o: Pick<Stamp, "kind" | "substance" | "ground" | "entry" | "goal"> & { second?: SubstanceId }): Stamp {
    this.go(o.goal.x, o.goal.y);
    return {
      ...o, w: this.w, h: this.h, tiles: this.tiles, stuff: this.stuff, links: this.links, plan: this.plan,
      after: [...this.after.entries()].sort((a, b) => a[0] - b[0]),
    };
  }
}

export function moved(l: StuffLink, at: (i: number) => number): StuffLink {
  const cells = l.cells.map(at);
  return "from" in l ? { ...l, from: l.from.map(at), cells } : { ...l, cells };
}
