import { Tile } from "@gen/spec";
import {
  AIR, BRUSH, DECK, DEEP, ICE, METAL, OIL, PLAIN, Plate, RAIL, SOCKET, STRIP, VINE, VOID, type StampContext, type StampMaker,
} from "./stamp";

const H = 9;
const MID = 4;

interface Hall {
  p: Plate;
  entry: { x: number; y: number };
  end: { x: number; y: number };
}

function hall(w: number): Hall {
  const p = new Plate(w, H);
  p.put(AIR, 1, 1, w - 2, H - 2);
  p.put(AIR, 0, MID - 1, 1, 3);
  p.put(AIR, w - 1, MID - 1, 1, 3);
  return { p, entry: { x: 1.5, y: MID + 0.5 }, end: { x: w - 1.5, y: MID + 0.5 } };
}

const wall = (p: Plate, x: number, thick = 1) => p.put(PLAIN, x, 0, thick, H);
const gate = (p: Plate, x: number): number[] => {
  wall(p, x);
  return p.gone(p.put(PLAIN, x, MID - 1, 1, 3));
};
const row = (h: Hall) => h.entry.y;

const brushWall: StampMaker = (c) => {
  const thick = c.rng.int(1, 3);
  const at = c.rng.int(6, 8);
  const h = hall(at + thick + 5);
  const { p } = h;
  p.gone(p.put(BRUSH, at, 1, thick, H - 2));
  p.go(at - 4, row(h)).aim(at, MID).wait(at - 4, row(h), 4.5);
  return p.done({ kind: "brush_wall", substance: "fire", ground: MID, entry: h.entry, goal: h.end });
};

const tinderBridge: StampMaker = (c) => {
  const B = c.rng.int(4, 6);
  const L = 4;
  const land = L + B;
  const at = land + 6;
  const h = hall(at + 6);
  const { p } = h;
  p.put(VOID, L, 1, B, H - 2);
  p.link({ kind: "over", cells: p.put(DECK, L, MID, B, 2), tile: Tile.Pit });
  p.gone(p.put(BRUSH, at, 1, c.rng.int(1, 2), H - 2));
  const y = c.rng.chance(0.5) ? 1 : H - 2;
  p.put(VINE, land, y, 6, 1);
  p.put(VINE, land, Math.min(y, MID), 1, Math.abs(MID - y) + 1);
  p.go(land + 2.9, row(h)).aim(at, MID).wait(land + 2.9, row(h), 4.5);
  return p.done({ kind: "tinder_bridge", substance: "fire", ground: MID, entry: h.entry, goal: h.end });
};

const iceGate: StampMaker = (c) => {
  const thick = c.rng.int(1, 3);
  const at = c.rng.int(6, 8);
  const h = hall(at + thick + 5);
  const { p } = h;
  p.put(ICE, at, 1, thick, H - 2);
  p.gone(p.put(ICE, at, MID - 1, thick, 3));
  p.go(at - 3.5, row(h));
  for (let k = 0; k <= thick; k++) p.aim(at + Math.min(k, thick - 1), MID).wait(at - 3.5, row(h), 0.8);
  return p.done({ kind: "ice_gate", substance: "fire", ground: MID, entry: h.entry, goal: h.end });
};

function trench(c: StampContext, second: boolean) {
  const T = c.rng.int(2, 4);
  const a = 5;
  const at = a + T + c.rng.int(3, 5);
  const h = hall(at + 5);
  const { p } = h;
  p.link({ kind: "channel", cells: p.put(AIR, a, 1, T, 1) });
  if (!second) p.link({ kind: "spark", cells: p.put(STRIP, 2, 1, 3, 1).slice(0, 1), every: 38 });
  p.put(STRIP, a + T, 1, at - a - T, 1);
  const cells = gate(p, at);
  p.link({ kind: "wire", from: p.put(SOCKET, at, 1), cells });
  p.go(4, row(h)).aim(a + 1, 1).wait(4, row(h), 0.9).aim(a + T - 1, 1);
  if (second) p.wait(4, row(h), 1).aim(a, 1, 2).wait(4, row(h), 1.6);
  else p.wait(4, row(h) + 1, 5);
  return { h, p };
}

const fillTrench: StampMaker = (c) => {
  const { h, p } = trench(c, false);
  return p.done({ kind: "fill_trench", substance: "water", ground: MID, entry: h.entry, goal: h.end });
};

const floodAndCharge: StampMaker = (c) => {
  const { h, p } = trench(c, true);
  return p.done({ kind: "flood_and_charge", substance: "water", second: "charge", ground: MID, entry: h.entry, goal: h.end });
};

const hotBars: StampMaker = (c) => {
  const at = c.rng.int(6, 8);
  const deep = c.rng.int(1, 2);
  const h = hall(at + deep + 6);
  const { p } = h;
  wall(p, at, 1 + deep);
  p.link({ kind: "brittle", cells: p.gone(p.put(METAL, at, MID - 1, 1, 3)) });
  p.link({ kind: "flame", cells: p.put(STRIP, at + 1, MID - 1, deep, 3) });
  p.go(at - 3, row(h)).wait(at - 3, row(h), 0.8).aim(at, MID).wait(at - 3, row(h), 0.6);
  for (let k = 0; k < deep; k++) p.aim(at + 1 + k, MID).wait(at - 3, row(h), 0.4);
  return p.done({ kind: "hot_bars", substance: c.substance, ground: MID, entry: h.entry, goal: h.end });
};

const freezePool: StampMaker = (c) => {
  if (c.swims) return undefined;
  const P = c.rng.int(5, 9);
  const L = 5;
  const h = hall(L + P + 5);
  const { p } = h;
  p.put(DEEP, L, 1, P, H - 2);
  if (c.role !== "teach" && c.role !== "bonus") p.link({ kind: "spark", cells: p.put(STRIP, L + P, 1, 1, 1), every: 36 });
  for (const y of [MID, MID + 1]) for (let x = L; x < L + P; x++) p.after.set(p.at(x, y), Tile.Empty);
  p.go(L - 1.2, row(h));
  if (P > 5) p.aim(L + 4, MID).wait(L - 1.2, row(h), 0.5).go(L + 2.4, row(h));
  p.aim(L + P, MID).wait(P > 5 ? L + 2.4 : L - 1.2, row(h), 0.5);
  return p.done({ kind: "freeze_pool", substance: "cold", ground: MID, entry: h.entry, goal: h.end });
};

const socketLine: StampMaker = (c) => {
  const at = c.rng.int(9, 12);
  const h = hall(at + 5);
  const { p } = h;
  const from = c.rng.int(4, 5);
  const cells = gate(p, at);
  p.put(STRIP, from, 1, at - from, 1);
  p.put(RAIL, from - 1, 2, at - from + 1, 1);
  p.put(RAIL, from - 1, 1, 1, 1);
  p.link({ kind: "wire", from: p.put(SOCKET, at, 1), cells });
  p.go(from + 0.5, row(h)).aim(from + 1, 1).wait(from + 0.5, row(h), 1.6);
  return p.done({ kind: "socket_line", substance: "charge", ground: MID, entry: h.entry, goal: h.end });
};

const ownFloor: StampMaker = (c) => {
  const at = c.rng.int(11, 13);
  const h = hall(at + 5);
  const { p } = h;
  p.put(STRIP, 3, 1, at - 3, H - 2);
  const isle = c.rng.int(5, 6);
  p.put(AIR, isle, MID - 1, 3, 3);
  const cells = gate(p, at);
  p.link({ kind: "wire", from: p.put(SOCKET, at, 1), cells });
  p.go(isle + 1.5, row(h)).aim(isle + 4, MID).wait(isle + 1.5, row(h), 2);
  return p.done({ kind: "own_floor", substance: "charge", ground: MID, entry: h.entry, goal: h.end });
};

const oilFuse: StampMaker = (c) => {
  const len = c.rng.int(3, 5);
  const at = 5 + len;
  const h = hall(at + 6);
  const { p } = h;
  p.put(OIL, 5, MID, len, 1);
  p.gone(p.put(BRUSH, at, 1, c.rng.int(1, 2), H - 2));
  p.go(2.2, row(h)).aim(6, MID).wait(2.2, row(h), 5);
  return p.done({ kind: "oil_fuse", substance: "charge", ground: MID, entry: h.entry, goal: h.end });
};

function eyes(c: StampContext, n: number) {
  const step = c.rng.int(8, 9);
  const h = hall(3 + step * n + 5);
  const { p } = h;
  let from = 3.2;
  for (let k = 1; k <= n; k++) {
    const at = 2 + step * k;
    const y = c.rng.chance(0.5) ? 1 : H - 2;
    p.link({ kind: "watch", from: [p.at(at - 1, y)], cells: gate(p, at) });
    from = Math.max(from, at - 5);
    p.go(from, row(h)).aim(at - 1, MID).wait(from, row(h), 0.4).go(at - 1.3, row(h)).wait(at - 1.3, row(h), 0.6);
    from = at + 1.8;
    p.go(from, row(h));
  }
  return { h, p };
}

const eyeGate: StampMaker = (c) => {
  const { h, p } = eyes(c, 1);
  return p.done({ kind: "eye_gate", substance: "smoke", ground: MID, entry: h.entry, goal: h.end });
};

const twoEyes: StampMaker = (c) => {
  const { h, p } = eyes(c, 2);
  return p.done({ kind: "two_eyes", substance: "smoke", ground: MID, entry: h.entry, goal: h.end });
};

const oilTorch: StampMaker = (c) => {
  const lamp = 5;
  const at = lamp + (c.role === "teach" ? 4 : c.rng.int(7, 9));
  const h = hall(at + 6);
  const { p } = h;
  p.link({ kind: "flame", cells: p.put(METAL, lamp, MID - 2) });
  p.gone(p.put(BRUSH, at, 1, c.rng.int(1, 2), H - 2));
  const y = MID - 0.5;
  if (at - lamp > 4) p.go(at - 5, y).aim(at - 1, MID - 1).wait(at - 5, y, 0.6);
  p.go(2.5, y).aim(at - lamp > 4 ? at - 5 : at - 1, MID - 1).wait(2.5, y, 0.2).go(1.6, MID + 1.5).wait(1.6, MID + 1.5, 6);
  return p.done({ kind: "oil_torch", substance: "oil", ground: MID, entry: h.entry, goal: h.end });
};

function lake(c: StampContext, lamp: boolean) {
  const a = 4;
  const far = a + (c.strength <= 2 ? 6 : 7);
  const at = far + 1;
  const h = hall(at + 5);
  const { p } = h;
  p.put(PLAIN, a - 1, 1, far + 2 - a, 3);
  p.put(DEEP, a, 2, far - a, 1);
  p.put(RAIL, a, 3, 3, 1);
  if (lamp) p.link({ kind: "flame", cells: p.put(METAL, a - 1, 2) });
  const cells = gate(p, at);
  p.link({ kind: "latch", from: p.put(VINE, far, 2), cells });
  const y = MID + 0.5;
  p.go(a + 0.6, y).aim(a + 4, 2);
  return { h, p, a, y };
}

const oilOnWater: StampMaker = (c) => {
  const { h, p, a, y } = lake(c, true);
  p.wait(a + 0.6, y, 0.3).go(a + 1.6, y).aim(a, 2).go(2, MID + 2.5).wait(2, MID + 2.5, 6);
  return p.done({ kind: "oil_on_water", substance: "oil", ground: MID, entry: h.entry, goal: h.end });
};

const longFuse: StampMaker = (c) => {
  const { h, p, a, y } = lake(c, false);
  p.wait(a + 0.6, y, 0.8).aim(a + 4, 2, 2).go(2, MID + 2.5).wait(2, MID + 2.5, 6);
  return p.done({ kind: "long_fuse", substance: "oil", second: "fire", ground: MID, entry: h.entry, goal: h.end });
};

export const TOP_STAMPS: Record<string, StampMaker> = {
  brush_wall: brushWall,
  tinder_bridge: tinderBridge,
  ice_gate: iceGate,
  fill_trench: fillTrench,
  flood_and_charge: floodAndCharge,
  hot_bars: hotBars,
  freeze_pool: freezePool,
  socket_line: socketLine,
  own_floor: ownFloor,
  oil_fuse: oilFuse,
  eye_gate: eyeGate,
  two_eyes: twoEyes,
  oil_torch: oilTorch,
  oil_on_water: oilOnWater,
  long_fuse: longFuse,
};
