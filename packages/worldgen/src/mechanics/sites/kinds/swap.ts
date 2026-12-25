import { Cut, type Kind } from "../cut";
import { Phase, Tile } from "../types";
import type { SiteEnv } from "../env";

const other = (p: number): 1 | 2 => (p === Phase.First ? Phase.Second : Phase.First);
const crossing = (e: SiteEnv, tiles: number): number => (tiles + 1.5) / e.run + 0.25;

export const SWAP_KINDS: Kind[] = [
  {
    id: "ghost_walls", power: "world_swap", views: ["side", "top"], uses: ["tap", "hold", "land", "beat"], both: true, calm: true,
    build(e) {
      const c = new Cut(e, this.id);
      c.start();
      let p: number = Phase.First;
      const n = e.role === "teach" ? 2 : e.rng.int(2, 4);
      for (let k = 0; k < n; k++) {
        const thick = e.role === "teach" ? 1 : e.rng.int(1, 3);
        const need = crossing(e, thick);
        if (need > Math.min(e.beat, e.away) * 0.8) return null;
        const x = c.hall(thick);
        c.wall(x, thick, p);
        c.want(other(p), x - 1.2, c.mid, need);
        const rest = k + 1 === n ? 0 : e.rng.int(3, 4);
        if (rest) c.hall(rest);
        c.go(x + thick + (rest ? 1.2 : 1));
        p = other(p);
      }
      return c.end();
    },
  },
  {
    id: "split_bridge", power: "world_swap", views: ["side", "top"], uses: ["tap", "hold", "land", "beat"], both: true,
    build(e) {
      const c = new Cut(e, this.id);
      c.start();
      let p: number = Phase.Second;
      const n = e.rng.int(2, 3);
      for (let k = 0; k < n; k++) {
        const w = Math.ceil(e.lowGap) + e.rng.int(0, 1);
        const need = crossing(e, w);
        if (w > 14 || need > Math.min(e.beat, e.away) * 0.85) return null;
        const x = c.hall(w, 2);
        c.pit(x, w, p);
        c.want(p, x - 1.2, c.mid, need);
        if (k + 1 < n) c.hall(3);
        c.go(x + w + (k + 1 < n ? 1.5 : 1.2));
        p = other(p);
      }
      return c.end();
    },
  },
  {
    id: "thorn_halls", power: "world_swap", views: ["side", "top"], uses: ["tap", "hold", "land", "beat"], both: true,
    build(e) {
      const c = new Cut(e, this.id);
      c.start();
      let p: number = Phase.First;
      const n = e.rng.int(2, 3);
      for (let k = 0; k < n; k++) {
        const w = Math.ceil(e.lowGap) + e.rng.int(0, 2);
        const need = crossing(e, w);
        if (w > 14 || need > Math.min(e.beat, e.away) * 0.85) return null;
        const x = c.hall(w, 2);
        c.thorns(x, w, p);
        c.want(other(p), x - 1.4, c.mid, need);
        if (k + 1 < n) c.hall(4);
        c.go(x + w + (k + 1 < n ? 2 : 1.4));
        p = other(p);
      }
      return c.end();
    },
  },
  {
    id: "tower", power: "world_swap", views: ["side"], uses: ["tap", "hold"], calm: true,
    build(e) {
      const steps = Math.max(2, Math.ceil(e.rise / 2) - 1);
      if (e.climbs || steps > 5) return null;
      const top = 2 * (steps + 2);
      const c = new Cut(e, this.id);
      const h = top + 4;
      c.room(8, h);
      c.block(0, -h, 1, h - 4, Tile.Solid);
      c.block(4, -2, 3, 1, Tile.OneWay);
      const onRight = (k: number) => (steps - k) % 2 === 0;
      for (let k = 0; k <= steps; k++) c.block(onRight(k) ? 4 : 1, -4 - 2 * k, 3, 1, Tile.OneWay, Phase.Second);
      c.go(3.2);
      c.step("jump_to", 5, -2);
      c.want(2, 5, -2);
      for (let k = 0; k <= steps; k++) c.step("jump_to", onRight(k) ? 5.5 : 2.5, -4 - 2 * k);
      const thick = 2;
      const x = c.hall(thick, h);
      c.block(x, -top, thick, top, Tile.Solid);
      c.step("jump_to", x + 1, -top);
      const y = c.hall(4, h);
      c.go(y + 2);
      c.want(1, y + 2);
      return c.end();
    },
  },
];
