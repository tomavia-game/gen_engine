import { Tile } from "../types";
import { Cut, VEST, type Kind } from "../cut";

const TURN = 0.8;
const MOST = 26;

export const GRAVITY_KINDS: Kind[] = [
  {
    id: "ceiling_walk", power: "gravity_flip", views: ["side"], uses: ["tap", "hold"], calm: true,
    build(e) {
      const w = Math.ceil(e.gap) + e.rng.int(0, 3);
      if (w > MOST || (w + 4) / e.run + TURN > e.away * 0.85) return null;
      const h = e.rng.int(5, 7);
      const c = new Cut(e, this.id);
      c.room(VEST, h);
      c.go(2.5);
      c.want(2, 2.5);
      const x = c.hall(w, h);
      c.pit(x, w);
      if (e.role !== "teach") for (let b = x + e.rng.int(3, 5); b < x + w - 2; b += e.rng.int(4, 7)) c.block(b, -h, 1, 1, Tile.Solid);
      c.room(VEST, h);
      c.go(x + w + 1.5);
      c.want(1, x + w + 1.5);
      return c.end(3);
    },
  },
  {
    id: "over_wall", power: "gravity_flip", views: ["side"], uses: ["tap", "hold"], calm: true,
    build(e) {
      const h = Math.max(7, Math.ceil(e.rise) + 3, e.climbs ? 11 : 0) + e.rng.int(0, 1);
      const walls = e.role === "teach" ? 1 : e.rng.int(1, 2);
      if (h > 13 || (walls * 8 + 4) / e.run + TURN > e.away * 0.85) return null;
      const c = new Cut(e, this.id);
      c.room(VEST, h);
      c.go(1.6);
      c.want(2, 1.6);
      if (e.climbs) {
        c.block(0, -(h - 4), 1, h - 8, Tile.Hazard);
        c.block(VEST - 1, -(h - 4), 1, h - 8, Tile.Hazard);
      }
      for (let k = 0; k < walls; k++) {
        const thick = e.rng.int(1, 3);
        const a = c.hall(thick, h);
        c.block(a, -(h - 3), thick, h - 3, Tile.Solid);
        const m = c.hall(5, h);
        c.go(m + 2.5);
        c.want(1, m + 2.5);
        const under = e.rng.int(1, 3);
        const b = c.hall(under, h);
        c.block(b, -h, under, h - 3, Tile.Solid);
        if (k + 1 < walls) {
          const n = c.hall(5, h);
          c.go(n + 2.5);
          c.want(2, n + 2.5);
          if (e.climbs) c.block(n, -(h - 4), 1, h - 8, Tile.Hazard), c.block(n + 4, -(h - 4), 1, h - 8, Tile.Hazard);
        }
      }
      return c.end();
    },
  },
  {
    id: "spike_weave", power: "gravity_flip", views: ["side"], uses: ["tap", "hold"],
    build(e) {
      const w = Math.ceil(e.gap);
      if (w > 12 || (w + 4) / e.run + TURN > e.away * 0.85) return null;
      const h = e.rng.int(5, 6);
      const c = new Cut(e, this.id);
      c.room(VEST, h);
      c.go(2.5);
      const strips = e.rng.int(1, 2);
      for (let k = 0; k < strips; k++) {
        c.want(2, c.w - 1.5);
        const a = c.hall(w + e.rng.int(0, 2), h);
        c.block(a, 0, c.w - a, 1, Tile.Hazard);
        c.hall(4, h);
        c.go(c.w - 2);
        c.want(1, c.w - 2);
        if (k + 1 === strips && e.rng.chance(0.4)) continue;
        const b = c.hall(e.rng.int(3, 5), h);
        c.block(b, -h - 1, c.w - b, 1, Tile.Hazard);
        c.hall(3, h);
        c.go(c.w - 1.5);
      }
      return c.end();
    },
  },
  {
    id: "block_lift", power: "gravity_flip", views: ["side"], uses: ["tap", "hold"], calm: true,
    build(e) {
      if (9 / e.run + TURN * 2 > e.away * 0.85) return null;
      const h = 4;
      const up = e.rng.int(3, 5);
      const c = new Cut(e, this.id);
      const f = c.flag();
      c.room(5, h);
      c.go(2.5);
      const shaft = e.rng.int(1, 3);
      c.block(shaft, -(h + 1 + up), 1, up, Tile.Empty);
      c.thing("push_block", shaft + 0.5, -(h + 1));
      c.thing("pressure_plate", shaft + 0.5, -(h + up), { flag: f });
      const d = c.hall(1, h);
      c.door(d, f, h);
      c.want(2, 2.5);
      c.hall(4, h);
      c.go(d + 3.5);
      c.want(1, d + 3.5);
      return c.end();
    },
  },
];
