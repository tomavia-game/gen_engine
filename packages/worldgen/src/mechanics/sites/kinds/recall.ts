import { Cut, type Kind } from "../cut";
import { Tile } from "../types";
import type { SiteEnv } from "../env";

const UPPER = -4;
const TOP_DECK = -6;

function deck(c: Cut, len: number, up = UPPER): { x: number; end: number } {
  const x = 6;
  c.block(x, up - 3, len, 3, Tile.Empty);
  c.block(0, up - 3, x, 3 - up, Tile.Empty);
  for (let k = 1; k < -up / 2; k++) c.block(k * 2, -2 * k, 2, 1, Tile.OneWay);
  c.block(x, up, len, 1, Tile.Solid);
  return { x, end: x + len };
}

function climbUp(c: Cut, x: number, up = UPPER): void {
  for (let k = 1; k < -up / 2; k++) c.step("jump_to", k * 2 + 1, -2 * k);
  c.step("jump_to", x + 0.7, up);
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
      const spiked = e.climbs;
      const deep = Math.ceil(e.rise) + (spiked ? 3 : 1) + e.rng.int(0, 1);
      const w = Math.min(e.leap, spiked ? 6 : 5);
      if (deep > 14 || w < (spiked ? 4 : 3) || e.trail * 0.95 < deep + w + 1) return null;
      const c = new Cut(e, this.id);
      const f = c.flag();
      c.start(5);
      const x = c.w;
      c.hall(w, 5);
      const wide = w + e.rng.int(0, 4);
      c.block(x, 0, w, deep, Tile.Empty);
      c.block(x, deep - 3, wide, 3, Tile.Empty);
      c.block(x, deep, wide, 1, Tile.Solid);
      if (spiked) {
        c.block(x, 2, 1, deep - 6, Tile.Hazard);
        c.block(x + w - 1, 2, 1, deep - 6, Tile.Hazard);
      }
      c.thing("switch", x + wide - 0.7, deep, { flag: f, keep: true });
      c.traps.push({ x, y: 1.6, w: wide, h: deep, soft: false });
      c.step("drop", x + w / 2, deep);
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
    id: "vault", power: "recall", views: ["side", "top"], uses: ["tap"], calm: true,
    build: (e) => sideRoom(e, "vault"),
  },
  {
    id: "twin_vaults", power: "recall", views: ["top"], uses: ["tap"],
    build(e) {
      const len = 8 + e.rng.int(0, 3);
      if (e.trail * 0.85 < len + 3) return null;
      const c = new Cut(e, this.id);
      const on = Math.round((3.5 / e.run + 1.2) * 100) / 100;
      const end = 4 + len;
      c.hall(5);
      const levers = [1, -1].map((s) => {
        const y = 0.5 + 4 * s;
        const far = s > 0 ? 3 : -5;
        const shut = c.flag();
        const out = c.flag();
        c.block(1, Math.min(far, -1), 3, 7, Tile.Empty);
        c.block(1, far, 3 + len, 3, Tile.Empty);
        c.go(2.5);
        c.go(2.5, y);
        c.thing("pressure_plate", 5.7, y, { flag: shut, clock: { every: 0, on, at: 0 } });
        c.thing("door", 8.5, y, { w: 1, h: 3, gate: { kind: "flag", ref: shut, n: 1 } });
        c.thing("switch", end - 0.7, y, { flag: out, keep: true, cuts: shut });
        c.traps.push({ x: 9, y: far, w: end - 9, h: 3, soft: false });
        c.go(5.7, y);
        c.go(end - 1.5, y);
        c.step("act", end - 0.7, y);
        c.step("use", 4, y);
        return out;
      });
      for (const f of levers) {
        const d = c.hall(1, 3);
        c.door(d, f, 3);
        c.hall(2, 3);
      }
      c.go(2.5);
      c.go(c.w - 0.5);
      c.hall(Math.max(1, end - c.w + 1), 3);
      return c.end();
    },
  },
  {
    id: "burnt_bridge", power: "recall", views: ["side", "top"], uses: ["tap"],
    build: (e) => sideRoom(e, "burnt_bridge"),
  },
];

function sideRoom(e: SiteEnv, id: "vault" | "burnt_bridge"): Cut | null {
  const side = e.view === "side";
  const room = Math.floor(e.trail * 0.85) - 1;
  const least = Math.ceil(side ? e.lowGap : e.gap);
  const gulf = id === "vault" ? 1 : Math.min(least + e.rng.int(0, 2), Math.max(least, room - 5));
  const len = id === "vault" ? 9 + e.rng.int(0, 3) : gulf + 5;
  if (room < len) return null;
  const c = new Cut(e, id);
  const a = c.flag();
  const b = c.flag();
  const on = Math.round(((gulf + 3.5) / e.run + 1.2) * 100) / 100;
  const up = id === "vault" ? UPPER : TOP_DECK;
  const y = side ? up : 4.5;
  c.hall(side ? 6 : 5);
  const { x, end } = side ? deck(c, len + 1, up) : sideBranch(c, len);
  if (side) climbUp(c, x, up);
  else c.go(2.5, 4.5);
  c.thing("pressure_plate", x + 1.7, y, { flag: a, clock: { every: 0, on, at: 0 } });
  const gate = { kind: "flag", ref: a, n: 1 };
  const from = id === "vault" ? x + 4 : x + 3;
  if (id === "vault") c.thing("door", from + 0.5, y, { w: 1, h: 3, gate });
  else {
    c.thing("span", from + gulf / 2, side ? y + 1 : y, { w: gulf, h: side ? 1 : 3, gate });
    c.block(from, side ? y : 3, gulf, side ? 1 : 3, side ? Tile.Empty : Tile.Pit);
    if (side) {
      c.block(from, y + 1, gulf, 1, Tile.Hazard);
      c.block(0, y - 3, end, 3, Tile.Empty);
      c.block(from, y - 3, gulf, 1, Tile.Solid);
    }
  }
  c.thing("switch", end - 0.7, y, { flag: b, keep: true, cuts: a });
  c.traps.push({ x: from + gulf, y: side ? y - 3 : 3, w: end - from - gulf, h: side ? 3.2 : 3, soft: false });
  c.go(x + 1.7, y);
  c.go(end - 1.5, y);
  c.step("act", end - 0.7, y);
  c.step("use", x);
  const d = c.hall(1, 3);
  c.door(d, b, 3);
  c.go(side ? 3.5 : 2.5);
  c.go(d + 2);
  c.hall(len + 1, 3);
  return c.end();
}
