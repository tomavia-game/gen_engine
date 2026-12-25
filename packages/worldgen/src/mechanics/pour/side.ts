import { Tile } from "@gen/spec";
import {
  AIR, BRUSH, ICE, METAL, OIL, PLAIN, PLANK, POOL, Plate, SOCKET, SPIKES, STRIP, VINE, type StampContext, type StampMaker,
} from "./stamp";

const FOOT = 5;
const ROOF = 2;

interface Hall {
  p: Plate;
  G: number;
  top: number;
  end: { x: number; y: number };
  entry: { x: number; y: number };
}

function hall(w: number, high: number): Hall {
  const G = ROOF + high;
  const p = new Plate(w, G + FOOT);
  p.put(AIR, 0, ROOF, w, high);
  for (const x of [0, w - 2]) p.put(PLAIN, x, ROOF, 2, high - 3);
  return { p, G, top: ROOF, entry: { x: 1.5, y: G }, end: { x: w - 1.5, y: G } };
}

function gate({ p, G, top }: Hall, x: number, thick = 1): number[] {
  p.put(PLAIN, x, top, thick, G - 3 - top);
  return p.gone(p.put(PLAIN, x, G - 3, thick, 3));
}

function pit({ p, G }: Hall, x: number, w: number): void {
  p.put(AIR, x, G, w, 3);
  p.put(SPIKES, x, G + 3, w, 1);
}

const brushWall: StampMaker = (c) => {
  const thick = c.rng.int(1, 3);
  const at = c.rng.int(7, 9);
  const h = hall(at + thick + 5, c.rng.int(4, 6));
  const { p, G } = h;
  p.gone(p.put(BRUSH, at, h.top, thick, G - h.top));
  if (c.rng.chance(0.5)) p.gone(p.put(VINE, at + thick, G - 1, 1, 1));
  p.go(at - 4.5, G).aim(at, G - 2).wait(at - 4.5, G, 4.5);
  return p.done({ kind: "brush_wall", substance: "fire", ground: G, entry: h.entry, goal: h.end });
};

const tinderBridge: StampMaker = (c) => {
  const B = Math.max(5, Math.min(11, c.gap + 2));
  const land = 4 + B;
  const at = land + c.rng.int(5, 6);
  const h = hall(at + 7, c.rng.int(5, 6));
  const { p, G, top } = h;
  pit(h, 4, B);
  p.put(PLANK, 4, G, B, 1);
  p.gone(p.put(BRUSH, at, top, c.rng.int(1, 2), G - top));
  const hangs = 4 + Math.floor(B / 2) + c.rng.int(0, 1);
  p.put(VINE, hangs, top, at - hangs, 1);
  p.put(VINE, hangs, top, 1, G - top);
  p.go(land + 1.2, G).aim(at, G - 1).wait(land + 1.2, G, 4.5);
  return p.done({ kind: "tinder_bridge", substance: "fire", ground: G, entry: h.entry, goal: h.end });
};

const slabRope: StampMaker = (c) => {
  const B = Math.max(5, c.gap + 2);
  if (B > 18) return undefined;
  const L = 5;
  const h = hall(L + B + 5, 7);
  const { p, G, top } = h;
  pit(h, L, B);
  p.put(PLAIN, L, G + 1, 1, FOOT - 1);
  p.put(PLAIN, L + B - 1, G + 1, 1, FOOT - 1);
  const drop = 2 + c.rng.int(0, 1);
  const hold = L + c.rng.int(1, B - 2);
  const rope = [...p.put(VINE, drop, top, hold - drop + 1, 1), ...p.put(VINE, drop, top + 1, 1, c.rng.int(1, 2))];
  const slab = p.put(METAL, L, top + 1, B, 1);
  p.link({ kind: "hang", from: [...new Set(rope)], cells: slab });
  p.gone(slab);
  for (let x = L; x < L + B; x++) p.after.set(p.at(x, G), Tile.Solid);
  const stand = drop === 2 ? 3.6 : 1.8;
  p.go(stand, G).aim(drop, top + 1).wait(stand, G, 7);
  return p.done({ kind: "slab_rope", substance: "fire", ground: G, entry: h.entry, goal: h.end });
};

const iceGate: StampMaker = (c) => {
  const thick = c.rng.int(1, 3);
  const at = c.rng.int(7, 9);
  const h = hall(at + thick + 5, c.rng.int(4, 6));
  const { p, G, top } = h;
  p.put(PLAIN, at, top, thick, G - 3 - top);
  p.gone(p.put(ICE, at, G - 3, thick, 3));
  p.go(at - 3.5, G);
  for (let k = 0; k <= thick; k++) p.aim(at + Math.min(k, thick - 1), G - 2).wait(at - 3.5, G, 0.8);
  return p.done({ kind: "ice_gate", substance: "fire", ground: G, entry: h.entry, goal: h.end });
};

function trench(c: StampContext, second: boolean) {
  const T = c.rng.int(2, 4);
  const a = 6;
  const at = a + T + c.rng.int(4, 5);
  const h = hall(at + 5, c.rng.int(4, 5));
  const { p, G } = h;
  p.link({ kind: "channel", cells: p.put(AIR, a, G, T, 2) });
  if (!second) {
    p.put(METAL, 2, G + 1, 4, 1);
    p.link({ kind: "spark", cells: [p.at(2, G + 1)], every: 38 });
  }
  p.put(METAL, a + T, G + 1, at - 1 - a - T, 1);
  const socket = p.put(SOCKET, at - 1, G + 1);
  p.link({ kind: "wire", from: socket, cells: gate(h, at) });
  p.go(4.4, G).aim(a + T, G).wait(4.4, G, 0.9).aim(a + T, G);
  if (second) p.wait(4.4, G, 1).aim(a + T, G, 2).wait(4.4, G, 1.6);
  else p.wait(4.4, G, 5);
  return { h, p, G };
}

const fillTrench: StampMaker = (c) => {
  const { h, p, G } = trench(c, false);
  return p.done({ kind: "fill_trench", substance: "water", ground: G, entry: h.entry, goal: h.end });
};

const floodAndCharge: StampMaker = (c) => {
  const { h, p, G } = trench(c, true);
  return p.done({ kind: "flood_and_charge", substance: "water", second: "charge", ground: G, entry: h.entry, goal: h.end });
};

const hotBars: StampMaker = (c) => {
  const at = c.rng.int(7, 9);
  const deep = c.rng.int(1, 2);
  const h = hall(at + deep + 6, c.rng.int(4, 6));
  const { p, G, top } = h;
  p.put(PLAIN, at, top, 1 + deep, G - 3 - top);
  p.link({ kind: "brittle", cells: p.gone(p.put(METAL, at, G - 3, 1, 3)) });
  p.link({ kind: "flame", cells: p.put(STRIP, at + 1, G - 3, deep, 3) });
  p.go(at - 3, G).wait(at - 3, G, 0.8).aim(at, G - 2).wait(at - 3, G, 0.6);
  for (let k = 0; k < deep; k++) p.aim(at + 1 + k, G - 2).wait(at - 3, G, 0.4);
  return p.done({ kind: "hot_bars", substance: c.substance, ground: G, entry: h.entry, goal: h.end });
};

const freezePool: StampMaker = (c) => {
  const P = Math.max(5, c.gap + 2);
  if (P > 18) return undefined;
  const L = 5;
  const h = hall(L + P + 5, 4);
  const { p, G } = h;
  p.put(POOL, L, G, P, 2);
  p.put(SPIKES, L, G + 2, P, 1);
  const live = c.role === "test" || c.role === "twist" || c.role === "finale";
  if (live) p.link({ kind: "spark", cells: p.put(METAL, L + P, G + 1, 1, 1), every: 36 });
  for (let x = L; x < L + P; x++) p.after.set(p.at(x, G), Tile.Solid);
  let at = L - 1.2;
  for (let hit = L + 1; ; hit += 5) {
    p.go(at, G).aim(Math.min(hit, L + P - 2), G);
    if (hit + 3 >= L + P) break;
    p.wait(at, G, 0.5);
    at = hit + 2.5;
  }
  return p.done({ kind: "freeze_pool", substance: "cold", ground: G, entry: h.entry, goal: h.end });
};

const socketLine: StampMaker = (c) => {
  const at = c.rng.int(9, 12);
  const h = hall(at + 5, 4);
  const { p, G, top } = h;
  const from = c.rng.int(4, 5);
  const cells = gate(h, at);
  p.put(METAL, from, top - 1, at - from + 1, 1);
  const socket = p.put(SOCKET, at, top);
  p.link({ kind: "wire", from: socket, cells });
  p.go(from - 1, G).aim(from + 1, top - 1).wait(from - 1, G, 1.6);
  return p.done({ kind: "socket_line", substance: "charge", ground: G, entry: h.entry, goal: h.end });
};

const ownFloor: StampMaker = (c) => {
  const isle = c.rng.int(5, 6);
  const at = isle + c.rng.int(8, 9);
  const h = hall(at + 5, 6);
  const { p, G } = h;
  p.put(METAL, 2, G, at - 3, 1);
  p.put(PLAIN, isle, G - 1, 2, 1);
  const socket = p.put(SOCKET, at - 1, G);
  p.link({ kind: "wire", from: socket, cells: gate(h, at) });
  p.go(isle + 1.3, G - 1).aim(at - 2, G).wait(isle + 1.3, G - 1, 2);
  return p.done({ kind: "own_floor", substance: "charge", ground: G, entry: h.entry, goal: h.end });
};

const oilFuse: StampMaker = (c) => {
  const len = c.rng.int(3, 5);
  const at = 5 + len;
  const h = hall(at + 6, c.rng.int(4, 6));
  const { p, G, top } = h;
  p.put(OIL, 5, G - 1, len, 1);
  p.gone(p.put(BRUSH, at, top, c.rng.int(1, 2), G - top));
  p.go(2.4, G).aim(6, G - 1).wait(2.4, G, 5);
  return p.done({ kind: "oil_fuse", substance: "charge", ground: G, entry: h.entry, goal: h.end });
};

function eyes(c: StampContext, n: number) {
  const step = c.rng.int(8, 9);
  const h = hall(3 + step * n + 5, c.rng.int(4, 5));
  const { p, G, top } = h;
  let from = 3.2;
  for (let k = 1; k <= n; k++) {
    const at = 2 + step * k;
    const cells = gate(h, at, 1);
    p.link({ kind: "watch", from: p.put(AIR, at - 1, top, 1, 1), cells });
    from = Math.max(from, at - 5);
    p.go(from, G).aim(at - 1, G - 2).wait(from, G, 0.4).go(at - 1.3, G).wait(at - 1.3, G, 0.6);
    from = at + 1.8;
    p.go(from, G);
  }
  return { h, p, G };
}

const eyeGate: StampMaker = (c) => {
  const { h, p, G } = eyes(c, 1);
  return p.done({ kind: "eye_gate", substance: "smoke", ground: G, entry: h.entry, goal: h.end });
};

const twoEyes: StampMaker = (c) => {
  const { h, p, G } = eyes(c, 2);
  return p.done({ kind: "two_eyes", substance: "smoke", ground: G, entry: h.entry, goal: h.end });
};

const oilTorch: StampMaker = (c) => {
  const lamp = 7;
  const at = lamp + (c.role === "teach" ? 3 : c.rng.int(8, 10));
  const h = hall(at + 6, c.rng.int(4, 6));
  const { p, G, top } = h;
  p.link({ kind: "flame", cells: p.put(METAL, lamp, G) });
  p.gone(p.put(BRUSH, at, top, c.rng.int(1, 2), G - top));
  for (let hit = at - 2; hit > lamp + 3; hit -= 4) p.go(Math.max(lamp + 1.6, hit - 3.5), G).aim(hit, G - 1).wait(Math.max(lamp + 1.6, hit - 3.5), G, 0.7);
  p.go(3.2, G).aim(lamp + 1, G - 1).wait(3.2, G, 0.3);
  p.go(2, G).wait(2, G, 6);
  return p.done({ kind: "oil_torch", substance: "oil", ground: G, entry: h.entry, goal: h.end });
};

const oilOnWater: StampMaker = (c) => {
  const lamp = 6;
  const len = c.rng.int(4, 7);
  const at = lamp + 1 + len;
  const h = hall(at + 6, c.rng.int(4, 6));
  const { p, G, top } = h;
  p.link({ kind: "flame", cells: p.put(METAL, lamp, G) });
  p.put(POOL, lamp + 1, G, len, 1);
  p.put(BRUSH, at, G);
  p.gone(p.put(BRUSH, at, top, 1, G - top));
  if (len > 4) p.go(lamp + 1.8, G + 1).aim(at, G - 1).wait(lamp + 1.8, G + 1, 0.6);
  p.go(3.4, G).aim(at, G - 1).wait(3.4, G, 0.4).go(2.2, G).wait(2.2, G, 6);
  return p.done({ kind: "oil_on_water", substance: "oil", ground: G, entry: h.entry, goal: h.end });
};

const longFuse: StampMaker = (c) => {
  const a = 5;
  const under = c.strength >= 3 ? c.rng.int(1, 2) : 1;
  const door = a + 3;
  const far = door + under;
  const h = hall(far + 7, c.rng.int(4, 6));
  const { p, G, top } = h;
  p.put(AIR, a, G, 3, 1);
  p.link({ kind: "channel", cells: p.put(AIR, a, G + 1, far + 3 - a, 1) });
  p.put(PLAIN, door, top, under, G - 3 - top);
  const cells = p.gone(p.put(PLAIN, door, G - 3, under, 3));
  const rope = p.put(VINE, far, top, 1, G - top + 1);
  p.after.set(p.at(far, G), Tile.Empty);
  p.link({ kind: "latch", from: rope, cells });
  p.go(3.6, G).aim(door, G).wait(3.6, G, 1.2).aim(door, G, 2).go(2, G).wait(2, G, 6);
  return p.done({ kind: "long_fuse", substance: "oil", second: "fire", ground: G, entry: h.entry, goal: h.end });
};

export const SIDE_STAMPS: Record<string, StampMaker> = {
  brush_wall: brushWall,
  tinder_bridge: tinderBridge,
  slab_rope: slabRope,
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
