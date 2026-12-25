import { Cut, type Kind } from "../cut";
import { Phase, Tile } from "../types";
import type { SiteEnv } from "../env";

const time = (e: SiteEnv, tiles: number): number => (tiles + 1.5) / e.run + 0.25;

function tunnel(c: Cut, w: number): number {
  const x = c.hall(w, 4);
  if (c.side) c.block(x, -4, w, 3, Tile.Solid);
  else {
    c.block(x, -1, w, 1, Tile.Solid);
    c.block(x, 1, w, 1, Tile.Solid);
    c.block(x, 0, w, 1, Tile.Solid, Phase.First);
  }
  return x;
}

export const SIZE_KINDS: Kind[] = [
  {
    id: "crawl", power: "size_shift", views: ["side", "top"], uses: ["tap", "hold", "land", "beat"], calm: true,
    build(e) {
      const c = new Cut(e, this.id);
      c.start();
      const n = e.role === "teach" ? 1 : e.rng.int(1, 2);
      for (let k = 0; k < n; k++) {
        const w = e.rng.int(3, 5) + (e.role === "teach" ? 0 : e.rng.int(0, 2));
        const need = time(e, w);
        if (need > Math.min(e.beat, e.away) * 0.85) return null;
        const x = tunnel(c, w);
        c.want(2, x - 1.2, c.mid, need);
        if (k + 1 < n) c.hall(4);
        c.go(x + w + 1.5);
        c.want(1, x + w + 1.5);
      }
      return c.end();
    },
  },
  {
    id: "heavy_plate", power: "size_shift", views: ["side", "top"], uses: ["tap", "hold", "land", "beat"], both: true, calm: true,
    build(e) {
      const c = new Cut(e, this.id);
      const f = c.flag();
      c.start();
      const w = e.rng.int(3, 5);
      const need = time(e, w);
      if (need > Math.min(e.beat, e.away) * 0.85) return null;
      const x = tunnel(c, w);
      c.want(2, x - 1.2, c.mid, need);
      const r = c.hall(5);
      c.thing("pressure_plate", r + 2.5, c.mid, { flag: f, heavy: true, keep: true });
      c.go(r + 2.5);
      c.want(1, r + 2.5);
      const d = c.hall(1);
      c.door(d, f);
      return c.end();
    },
  },
  {
    id: "thin_floor", power: "size_shift", views: ["side", "top"], uses: ["tap", "hold", "land", "beat"],
    build(e) {
      const c = new Cut(e, this.id);
      c.start();
      const n = e.rng.int(1, 2);
      for (let k = 0; k < n; k++) {
        const w = Math.ceil(e.lowGap) + e.rng.int(0, 2);
        const need = time(e, w);
        if (w > 14 || need > Math.min(e.beat, e.away) * 0.85) return null;
        const x = c.hall(w, 2);
        c.pit(x, w, Phase.Second);
        c.want(2, x - 1.2, c.mid, need);
        if (k + 1 < n) c.hall(4);
        c.go(x + w + 1.4);
        c.want(1, x + w + 1.4);
      }
      return c.end();
    },
  },
];
