import { Tile, type Area, type Sim, type Site } from "@gen/spec";
import { flames } from "./stuff";

export const isSolidTile = (t: number) => t === Tile.Solid || t === Tile.Breakable;

const inSite = (area: Area, s: Site, x: number, y: number): boolean => {
  const at = area.view === "side" ? y - 0.5 : y;
  return x >= s.rect.x && x < s.rect.x + s.rect.w && at >= s.rect.y && at < s.rect.y + s.rect.h;
};

const unpassed = (area: Area, sim: Sim): Site[] => {
  const passed = sim.state.power?.passed ?? [];
  return (area.sites ?? []).filter((s) => !passed.includes(`${area.id}/${s.id}`));
};

export function pourSiteHere(area: Area, sim: Sim): string {
  const me = sim.state.entities.find((e) => e.kind === "player");
  return (me && unpassed(area, sim).find((s) => s.power === "pour" && inSite(area, s, me.x, me.y))?.id) ?? "";
}

export class LiveGrid {
  readonly w: number;
  readonly h: number;
  readonly t: Uint8Array;
  readonly ahead = new Set<number>();
  constructor(readonly area: Area, sim: Sim) {
    this.w = area.w;
    this.h = area.h;
    this.t = Uint8Array.from(area.tiles);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        const live = sim.solidAt(x + 0.5, y + 0.5);
        const st = this.t[i]!;
        if (live && !isSolidTile(st)) this.t[i] = Tile.Solid;
        else if (!live && isSolidTile(st)) this.t[i] = Tile.Empty;
      }
    this.stuffIn(sim);
    const me = sim.state.entities.find((e) => e.kind === "player");
    for (const s of unpassed(area, sim)) {
      if (s.power === "pour" && me && inSite(area, s, me.x, me.y)) continue;
      for (let y = s.rect.y; y < s.rect.y + s.rect.h; y++)
        for (let x = s.rect.x; x < s.rect.x + s.rect.w; x++) {
          this.t[y * this.w + x] = area.tiles[y * this.w + x]!;
          this.ahead.add(y * this.w + x);
        }
    }
  }
  private stuffIn(sim: Sim): void {
    const s = sim.state.stuff;
    if (!s || s.w !== this.w || s.h !== this.h) return;
    for (let i = 0; i < this.t.length; i++) if (s.tiles[i] !== this.area.tiles[i] && !isSolidTile(s.tiles[i]!)) this.t[i] = s.tiles[i]!;
    flames(s, (c, lit) => {
      if (lit) this.t[c] = Tile.Hazard;
    });
  }
  at(x: number, y: number): number {
    if (x < 0 || x >= this.w || y < 0) return Tile.Solid;
    if (y >= this.h) return this.area.view === "side" ? Tile.Empty : Tile.Solid;
    return this.t[y * this.w + x]!;
  }
  static signature(area: Area, sim: Sim, cells: readonly number[]): string {
    let s = "";
    for (const c of cells) s += sim.solidAt((c % area.w) + 0.5, Math.floor(c / area.w) + 0.5) ? "1" : "0";
    return s;
  }
}

export class AStar {
  private g: Float64Array;
  private from: Int32Array;
  private seen: Uint32Array;
  private closed: Uint32Array;
  private heap: Int32Array;
  private hf: Float64Array;
  private gen = 0;
  constructor(readonly n: number) {
    this.g = new Float64Array(n);
    this.from = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.heap = new Int32Array(n * 4 + 8);
    this.hf = new Float64Array(n * 4 + 8);
  }

  search(start: number, goal: (i: number) => boolean, edges: (i: number, push: (j: number, c: number) => void) => void, h: (i: number) => number, maxExpand = 200_000): number[] | null {
    const gen = ++this.gen;
    let size = 0;
    const heap = this.heap;
    const hf = this.hf;
    const pushH = (i: number, f: number) => {
      if (size + 1 >= heap.length) return;
      let k = size++;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (hf[p]! <= f) break;
        heap[k] = heap[p]!;
        hf[k] = hf[p]!;
        k = p;
      }
      heap[k] = i;
      hf[k] = f;
    };
    const popH = (): number => {
      const top = heap[0]!;
      const li = heap[--size]!;
      const lf = hf[size]!;
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= size) break;
        if (c + 1 < size && hf[c + 1]! < hf[c]!) c++;
        if (hf[c]! >= lf) break;
        heap[k] = heap[c]!;
        hf[k] = hf[c]!;
        k = c;
      }
      heap[k] = li;
      hf[k] = lf;
      return top;
    };
    this.g[start] = 0;
    this.from[start] = -1;
    this.seen[start] = gen;
    pushH(start, h(start));
    let expanded = 0;
    let cur = -1;
    const relax = (j: number, c: number) => {
      if (this.closed[j] === gen) return;
      const ng = this.g[cur]! + c;
      if (this.seen[j] === gen && ng >= this.g[j]!) return;
      this.seen[j] = gen;
      this.g[j] = ng;
      this.from[j] = cur;
      pushH(j, ng + h(j));
    };
    while (size > 0) {
      cur = popH();
      if (this.closed[cur] === gen) continue;
      this.closed[cur] = gen;
      if (goal(cur)) {
        const out: number[] = [];
        for (let i = cur; i >= 0; i = this.from[i]!) out.push(i);
        return out.reverse();
      }
      if (++expanded > maxExpand) return null;
      edges(cur, relax);
    }
    return null;
  }

  cost(i: number): number {
    return this.g[i]!;
  }
}
