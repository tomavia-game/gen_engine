import { Cut, type Kind } from "../cut";
import { Tile } from "../types";
import type { SiteEnv } from "../env";

const ACT = 0.55;
const TURN = 0.2;
const WINDS = 1.25;

function walked(e: SiteEnv, way: number): number {
  const winds = e.view === "top" && e.role !== "teach";
  return winds ? ((way + 1) * WINDS) / e.run + Math.ceil(way / 3) * TURN : (way + 1) / e.run;
}

function shut(e: SiteEnv, way: number): number | null {
  const on = Math.floor((way / e.fastest) * 0.88 * 100) / 100;
  if (on < 0.7) return null;
  if (walked(e, way) + ACT > e.away * 0.85 + (on - ACT) * 0.5) return null;
  return Math.min(on, 1.6);
}

export const TIME_KINDS: Kind[] = [
  {
    id: "timed_gate", power: "time_stop", views: ["side", "top"], uses: ["tap", "hold"], calm: true,
    build(e) {
      for (let way = e.rng.int(8, 11), k = 0; k < 8; k++, way += k % 2 ? 2 : -5) {
        const on = way >= 6 ? shut(e, way) : null;
        if (!on) continue;
        const c = new Cut(e, this.id);
        const f = c.flag();
        c.room(4);
        c.go(1.5);
        c.thing("switch", 2.5, c.side ? 0 : -1.5, { flag: f, clock: { every: 0, on, at: 0 } });
        c.step("act", 2.5, c.side ? 0 : -1.5);
        c.want(2, 2.5);
        const x = c.hall(way - 1);
        if (c.side && e.role !== "teach") for (let b = x + 2 + e.rng.int(0, 1); b < c.w - 3; b += e.rng.int(3, 5)) c.block(b, -1, 1, 1, Tile.Solid);
        else if (!c.side && e.role !== "teach") for (let b = x + 2, s: number = e.rng.sign(); b < c.w - 2; b += 3, s = -s) c.block(b, s > 0 ? 0 : -1, 1, 2, Tile.Solid), c.go(b + 0.5, s > 0 ? -0.5 : 1.5);
        const d = c.hall(1);
        c.door(d, f);
        c.go(d + 2.5);
        c.want(1, d + 2.5);
        return c.end();
      }
      return null;
    },
  },
  {
    id: "flicker_bridge", power: "time_stop", views: ["side", "top"], uses: ["tap", "hold"],
    build(e) {
      const on = 0.7;
      const w = Math.ceil(e.fastest * on + e.lowGap * (e.view === "side" ? 1.5 : 1)) + e.rng.int(0, 1);
      if (w > 28 || (w + 1.5) / e.run + 0.4 > e.away * 0.9 + 0.2) return null;
      const c = new Cut(e, this.id);
      c.start();
      const x = c.w;
      c.hall(w, 2);
      c.pit(x, w);
      const every = on + 1.6 + e.rng.int(0, 2) * 0.3;
      c.thing("span", x + w / 2, c.side ? 1 : 0.5, { w, h: c.side ? 1 : 3, clock: { every, on, at: 0 } });
      c.step("wait", x + 0.5, c.side ? 0.5 : 0.5, { state: 1 });
      c.want(2, x - 1);
      c.go(x + w + 1.2);
      c.want(1, x + w + 1.2);
      return c.end();
    },
  },
  {
    id: "two_spans", power: "time_stop", views: ["side", "top"], uses: ["tap", "hold"],
    build(e) {
      const on = 0.7;
      const w = Math.ceil(e.fastest * on + e.lowGap * (e.view === "side" ? 1.5 : 1));
      if (w > 26 || (w + 1.5) / e.run + 0.4 > e.away * 0.9 + 0.2) return null;
      const c = new Cut(e, this.id);
      c.start();
      for (let k = 0; k < 2; k++) {
        const x = c.w;
        c.hall(w, 2);
        c.pit(x, w);
        c.thing("span", x + w / 2, c.side ? 1 : 0.5, { w, h: c.side ? 1 : 3, clock: { every: on + 1.8, on, at: k * 1.3 } });
        c.step("wait", x + 0.5, 0.5, { state: 1 });
        c.want(2, x - 1);
        c.go(x + w + 1.2);
        c.want(1, x + w + 1.2);
        if (!k) c.room(4);
      }
      return c.end();
    },
  },
  {
    id: "shot_steps", power: "time_stop", views: ["side"], uses: ["tap", "hold"],
    build(e) {
      const apart = 3.6;
      const n = Math.max(2, Math.ceil((e.gap - 2) / apart));
      if (n > 6 || (n + 2) * 0.72 + 0.4 > e.away * 0.95) return null;
      const w = Math.ceil(n * apart + 1.4);
      const speed = Math.min(5, e.run * 0.7);
      const c = new Cut(e, this.id);
      c.start();
      const x = c.w;
      c.hall(w, 5);
      c.pit(x, w);
      c.shots.push({ x: x + w - 0.9, y: 1, dirX: -1, dirY: 0, every: Math.round((apart / speed) * 1000) / 1000, at: 0, speed, range: w - 2.2, w: 1.5, h: 0.5 });
      const first = x + 1.9;
      c.step("wait", first, 1, { state: 1 });
      c.want(2, x - 1);
      for (let k = 0; first + k * apart < x + w - 1.2; k++) c.step("jump_to", first + k * apart, 0.5);
      c.step("jump_to", x + w + 1);
      c.want(1, x + w + 1);
      return c.end();
    },
  },
];
