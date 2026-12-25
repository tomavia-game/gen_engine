import { Cut, type Kind } from "../cut";
import { Tile } from "../types";
import type { SiteEnv } from "../env";

const UPPER = -4;

function deck(c: Cut, len: number): { x: number; end: number } {
  const x = 6;
  c.block(x, UPPER - 3, len, 3, Tile.Empty);
  c.block(0, UPPER - 3, x, 7, Tile.Empty);
  c.block(2, -2, 2, 1, Tile.OneWay);
  c.block(x, UPPER, len, 1, Tile.Solid);
  return { x, end: x + len };
}

function climbUp(c: Cut, x: number): void {
  c.step("jump_to", 3, -2);
  c.step("jump_to", x + 0.7, UPPER);
}

function sideBranch(c: Cut, len: number): { x: number; end: number } {
  c.block(1, -1, 3, 7, Tile.Empty);
  c.block(1, 3, 3 + len, 3, Tile.Empty);
  return { x: 4, end: 4 + len };
}

function farLever(e: SiteEnv, id: string): Cut | null {
  const side = e.view === "side";
  const lead = side ? 6 : 8;
  const want = Math.floor(e.trail * 0.86) - lead;
  for (let len = want; len >= want - 2; len--) {
    if (len < 5 || len > 26) continue;
    const slack = e.trail - (len + lead);
    const on = Math.floor(((len + (side ? 2 : 4)) / e.fastest) * 0.88 * 100) / 100;
    if (on < 0.55 + (slack + 2.5) / e.run) continue;
    const c = new Cut(e, id);
    const f = c.flag();
    if (side) {
      c.hall(6);
      const d = deck(c, len + 1);
      c.go(5.2);
      climbUp(c, d.x);
      c.thing("switch", d.end - 0.8, UPPER, { flag: f, clock: { every: 0, on, at: 0 } });
      c.go(d.end - 1.4, UPPER);
      c.step("act", d.end - 0.8, UPPER);
    } else {
      c.hall(5);
      const b = sideBranch(c, len);
      c.go(4.2);
      c.go(2.5, 4.5);
      c.thing("switch", b.end - 0.6, 4.5, { flag: f, clock: { every: 0, on, at: 0 } });
      c.go(b.end - 1.6, 4.5);
      c.step("act", b.end - 0.6, 4.5);
    }
    c.step("use", 5.2);
    const x = c.hall(1, 3);
    c.door(x, f, 3);
    c.go(x + 2.3);
    c.hall(len + 1, 3);
    return c.end();
  }
  return null;
}

export const RECALL_KINDS: Kind[] = [
  { id: "far_lever", power: "recall", views: ["side", "top"], uses: ["tap"], calm: true, build: (e) => farLever(e, "far_lever") },
  {
    id: "drop_lever", power: "recall", views: ["side"], uses: ["tap"], calm: true,
    build(e) {
      if (e.climbs) return null;
      const deep = Math.ceil(e.rise) + e.rng.int(1, 2);
      const w = Math.min(e.leap, 5);
      if (deep > 13 || w < 3) return null;
      const c = new Cut(e, this.id);
      const f = c.flag();
      c.start(5);
      const x = c.w;
      c.hall(w, 5);
      const wide = w + e.rng.int(0, 4);
      c.block(x, 0, w, deep, Tile.Empty);
      c.block(x, deep - 3, wide, 3, Tile.Empty);
      c.block(x, deep, wide, 1, Tile.Solid);
      c.thing("switch", x + wide - 0.7, deep, { flag: f, keep: true });
      c.traps.push({ x, y: 1.6, w: wide, h: deep, soft: false });
      c.go(x + w / 2, deep);
      c.step("act", x + wide - 0.7, deep);
      c.step("use", x - 1);
      c.go(x - 1.1);
      const y = c.hall(3, 5);
      c.step("jump_to", y + 1, 0);
      const d = c.hall(1);
      c.door(d, f);
      return c.end();
    },
  },
  {
    id: "vault", power: "recall", views: ["side", "top"], uses: ["tap"],
    build(e) {
      const len = 9 + e.rng.int(0, 2);
      const side = e.view === "side";
      if (e.trail < len + 1) return null;
      const c = new Cut(e, this.id);
      const a = c.flag();
      const b = c.flag();
      const on = Math.round((4.5 / e.run + 0.5) * 100) / 100;
      const deckY = side ? UPPER : 4.5;
      let x: number;
      let end: number;
      if (side) {
        c.hall(6);
        ({ x, end } = deck(c, len + 1));
        climbUp(c, x);
      } else {
        c.hall(5);
        ({ x, end } = sideBranch(c, len));
        c.go(2.5, 4.5);
      }
      const gate = { w: 1, h: 3, gate: { kind: "flag", ref: a, n: 1 } };
      c.thing("pressure_plate", x + 1.7, deckY, { flag: a, clock: { every: 0, on, at: 0 } });
      c.thing("door", x + 4.5, deckY, gate);
      c.thing("switch", end - 0.7, deckY, { flag: b, keep: true });
      c.traps.push({ x: x + 5, y: side ? UPPER - 3 : 3, w: end - x - 5, h: side ? 3.2 : 3, soft: false });
      c.go(x + 1.7, deckY);
      c.go(end - 1.5, deckY);
      c.step("act", end - 0.7, deckY);
      c.step("wait", x + 4.5, side ? UPPER - 1 : 4.5, { state: 1 });
      c.step("use", x);
      const d = c.hall(1, 3);
      c.door(d, b, 3);
      c.go(side ? 3.5 : 2.5);
      c.go(d + 2);
      c.hall(len + 1, 3);
      return c.end();
    },
  },
];
