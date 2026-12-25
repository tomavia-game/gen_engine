import { Phase, Tile, type SiteLauncher, type SiteStep, type SiteTrap, type SpawnProps } from "./types";
import type { SiteEnv } from "./env";

export interface Thing {
  kind: "object" | "enemy" | "pickup";
  type: string;
  x: number;
  y: number;
  props: SpawnProps;
}

export const VEST = 4;
const HALL = 4;

export class Cut {
  w = 0;
  readonly cells = new Map<string, { x: number; y: number; put: [number, number][] }>();
  readonly things: Thing[] = [];
  readonly plan: SiteStep[] = [];
  readonly traps: SiteTrap[] = [];
  readonly shots: SiteLauncher[] = [];
  duel?: { x: number; y: number; w: number; h: number; hp: number };
  private flags = 0;
  readonly side: boolean;

  constructor(readonly e: SiteEnv, readonly kind: string) {
    this.side = e.view === "side";
  }

  cell(x: number, y: number, t: number, phase = 0): void {
    const k = `${x},${y}`;
    const c = this.cells.get(k) ?? { x, y, put: [] };
    if (!phase) c.put = [[t, 0]];
    else c.put = [...c.put.filter(([, p]) => p !== 0 && p !== phase), [t, phase]];
    this.cells.set(k, c);
  }

  block(x: number, y: number, w: number, h: number, t: number, phase = 0): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.cell(xx, yy, t, phase);
  }

  hall(w: number, h = HALL): number {
    const x = this.w;
    if (this.side) this.block(x, -h, w, h, Tile.Empty);
    else this.block(x, -1, w, 3, Tile.Empty);
    this.w += w;
    return x;
  }

  room(w: number, h = HALL): number {
    if (this.side) return this.hall(w, h);
    const x = this.w;
    this.block(x, -2, w, 5, Tile.Empty);
    this.w += w;
    return x;
  }

  wall(x: number, w: number, phase: number, h = HALL): void {
    if (this.side) this.block(x, -h, w, h, Tile.Solid, phase);
    else this.block(x, -1, w, 3, Tile.Solid, phase);
  }

  pit(x: number, w: number, floorIn = 0): void {
    const soft = this.e.role === "teach";
    if (this.side) {
      this.block(x, 0, w, 4, Tile.Empty);
      if (floorIn) this.block(x, 0, w, 1, Tile.Solid, floorIn);
      if (!soft) this.block(x, 3, w, 1, Tile.Hazard);
      else this.traps.push({ x, y: 2.2, w, h: 2, soft });
      return;
    }
    if (floorIn) this.block(x, -1, w, 3, Tile.Pit, floorIn === Phase.First ? Phase.Second : Phase.First);
    else this.block(x, -1, w, 3, Tile.Pit);
  }

  thorns(x: number, w: number, phase: number): void {
    if (!this.side) return this.block(x, -1, w, 3, Tile.Hazard, phase);
    this.block(x, 0, w, 1, Tile.Hazard, phase);
    this.block(x, 0, w, 1, Tile.Solid, phase === Phase.First ? Phase.Second : Phase.First);
  }

  flag(): string {
    return `f${++this.flags}`;
  }

  thing(type: string, x: number, y: number, props: SpawnProps = {}, kind: Thing["kind"] = "object"): Thing {
    const t: Thing = { kind, type, x, y, props };
    this.things.push(t);
    return t;
  }

  get mid(): number {
    return this.side ? 0 : 0.5;
  }

  door(x: number, flag: string, h = HALL): void {
    if (this.side) this.thing("door", x + 0.5, 0, { w: 1, h, gate: { kind: "flag", ref: flag, n: 1 } });
    else this.thing("door", x + 0.5, 0.5, { w: 1, h: 3, gate: { kind: "flag", ref: flag, n: 1 } });
  }

  step(what: SiteStep["do"], x: number, y = this.mid, more: Partial<SiteStep> = {}): void {
    this.plan.push({ do: what, x, y, ...more });
  }

  go(x: number, y = this.mid): void {
    this.step("go", x, y);
  }

  want(state: number, x: number, y = this.mid, seconds?: number): void {
    this.step("want", x, y, { state, ...(seconds ? { seconds } : {}) });
  }

  start(room = VEST): number {
    const x = this.room(room);
    this.go(x + room - 1.2);
    return x;
  }

  end(room = VEST): this {
    this.room(room);
    this.go(this.w - 1.5);
    return this;
  }
}

export type Kind = {
  id: string;
  power: SiteEnv["power"];
  views: readonly ("side" | "top")[];
  uses: readonly SiteEnv["use"][];
  both?: boolean;
  calm?: boolean;
  build(e: SiteEnv): Cut | null;
};
