/**
 * The side-view chunk library: hand-authored, parametric pieces of stage, a
 * few variants per pacing beat. Each chunk advances a `Lin` cursor left to
 * right and registers a zone so the decoration pass can dress it with intent.
 *
 * Variant choice is by seed; sizes and opposition scale with difficulty and
 * region size; every required jump goes through the jump model.
 */
import { Tile, slot, type BeatRef } from "@gen/spec";
import { SIZE_MUL } from "../content";
import type { GateSpec } from "../canvas";
import type { Lin } from "./lin";
import { abilityObstacle } from "./obstacles";

export interface ChunkCtx {
  L: Lin;
  beat: BeatRef;
  index: number;
  /** Landmarks, NPCs and spec objects that this chunk should host. */
  hosts: Hosts;
  /** Set by the assembler for key_door beats. */
  doorGate?: GateSpec;
  doorRef?: string;
  bossId?: string;
  /** Called by a chunk to drop spec objects, NPCs and landmarks it hosts at a spot. */
  placeHosted: (x: number, gy: number) => void;
}

export interface Hosts {
  landmarks: string[];
  npcs: string[];
  objects: string[];
}

type Chunk = (c: ChunkCtx) => void;

const sz = (L: Lin, n: number) => Math.max(1, Math.round(n * SIZE_MUL[L.kit.plan.region.size] * L.scale));

function zone(c: ChunkCtx, x0: number, mood: "calm" | "tense" | "set", y0?: number, y1?: number) {
  const L = c.L;
  L.kit.zone({ x0, x1: L.x, y0: y0 ?? 0, y1: y1 ?? L.kit.H, beat: c.beat.beat, mood });
}

/* ------------------------------------------------------------------ calm */

const intro: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(sz(L, 7));
  const hint = L.kit.content.hint("move") ?? L.kit.content.hint("jump");
  if (hint) L.kit.sign(L.x - 2.5, L.gy, hint);
  if (L.rng.chance(0.6)) L.step(L.rng.pick([-1, 1]));
  L.run(sz(L, 6));
  L.wp();
  zone(c, x0, "calm");
};

const rest: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(2);
  L.wp();
  L.run(sz(L, 9));
  const cx = x0 + Math.floor((L.x - x0) / 2) + 0.5;
  L.kit.checkpoint(cx, L.gy);
  L.b.waypoint(cx, L.gy);
  L.run(2);
  zone(c, x0, "calm");
};

const npc: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(sz(L, 13));
  const cx = x0 + Math.floor((L.x - x0) / 2) + 0.5;
  c.placeHosted(cx, L.gy);
  L.kit.safe.push({ x: cx, y: L.gy, r: 6 });
  L.b.waypoint(cx, L.gy);
  if (c.beat.beat === "shop") {
    L.b.deco("structure", cx + 2.5, L.gy, "back", { scale: 0.9 });
    L.b.deco("container", cx + 4.2, L.gy, "mid");
    L.b.deco("container", cx + 4.9, L.gy, "mid", { scale: 0.8 });
    L.b.deco("light", cx - 2.2, L.gy, "back", { light: { r: 4.5, color: "#ffd38a" } });
  }
  zone(c, x0, "calm");
};

const landmark: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(3);
  if (L.rng.chance(0.5)) L.step(-1);
  L.run(sz(L, 14));
  const cx = x0 + Math.floor((L.x - x0) / 2) + 0.5;
  c.placeHosted(cx, L.gy);
  L.b.waypoint(cx, L.gy);
  L.run(2);
  zone(c, x0, "set");
};

const treasure: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(3);
  // A small dais lifts the chest so it reads as a reward.
  L.gy -= 1;
  L.run(1);
  L.run(3);
  const cx = L.x - 1.5;
  L.kit.chest(cx, L.gy, L.kit.content.treasureItem(c.beat));
  L.b.waypoint(cx, L.gy);
  L.b.deco("light", cx - 2, L.gy, "back", { light: { r: 3.5, color: "#ffe08a" }, scale: 0.8 });
  L.gy += 1;
  L.run(3);
  if (L.diff >= 3) L.kit.enemies(L.kit.content.count(1), L.x - 3, L.x);
  zone(c, x0, "calm");
};

/* ------------------------------------------------------------ traversal */

const stones: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(3);
  L.wp();
  const n = L.rng.int(2, 3) + (L.diff >= 6 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    L.someGap(L.rise, 2);
    L.run(L.rng.int(2, 4));
  }
  L.someGap(L.rise, 3);
  L.run(3);
  L.wp();
  flyers(c, x0, 0.8);
  zone(c, x0, "tense");
};

/** Floating one-way platforms over a long pit. */
const floaters: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(3);
  L.wp();
  const n = L.rng.int(3, 4);
  let py = L.gy;
  const startX = L.x;
  const plats: { x: number; y: number; w: number }[] = [];
  let x = L.x;
  for (let i = 0; i < n; i++) {
    const up = L.rng.int(-2, Math.max(0, L.rise - 1));
    const ny = Math.max(L.minGy + 2, Math.min(L.maxGy, py - up));
    const rise = py - ny;
    x += L.gapFor(Math.max(0, rise));
    const w = L.rng.int(3, 4);
    plats.push({ x, y: ny, w });
    x += w;
    py = ny;
  }
  const up = L.rng.int(-1, Math.max(0, L.rise - 1));
  const land = Math.max(L.minGy, Math.min(L.maxGy, py - up));
  x += L.gapFor(Math.max(0, py - land));
  for (let xx = startX; xx < x; xx++) L.kit.pit(xx);
  for (const p of plats) { L.kit.platform(p.x, p.y, p.w); L.b.waypoint(p.x + p.w / 2, p.y); }
  L.x = x;
  L.gy = land;
  L.run(3);
  L.wp();
  flyers(c, x0, 1);
  zone(c, x0, "tense");
};

/** Stairs up to a lookout, then a leap down. */
const stairsLeap: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(2);
  const steps = L.rng.int(2, 3);
  for (let i = 0; i < steps; i++) { L.gy = Math.max(L.minGy, L.gy - L.rng.int(1, L.rise)); L.run(L.rng.int(2, 3)); L.wp(); }
  L.run(2);
  const drop = L.rng.int(2, 4);
  L.gap(L.gapFor(0) + 1 > L.maxGap(-drop) ? L.maxGap(-drop) : L.gapFor(0) + 1, -drop);
  L.run(3);
  L.wp();
  flyers(c, x0, 0.6);
  zone(c, x0, "tense");
};

/**
 * A climb over a cliff: one-way ledges alternate across an alcove to a
 * plateau. Turrets like the plateau's lip.
 */
const climb: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const total = Math.min(L.rng.int(5, 8), L.gy - L.minGy);
  if (total < 3) { stones(c); return; }
  L.run(2);
  L.wp();
  const ax = L.x;
  const aw = 7;
  L.run(aw);
  const r = L.rise;
  const top = L.gy - total;
  // Ledges from the lip down, so the last hop always starts beside the cliff.
  const ys: number[] = [];
  for (let y = top + r; y < L.gy; y += r) ys.push(y);
  ys.forEach((y, k) => {
    const px = k % 2 === 0 ? ax + aw - 3 : ax;
    L.kit.platform(px, y, 3);
  });
  for (let k = ys.length - 1; k >= 0; k--) L.b.waypoint((k % 2 === 0 ? ax + aw - 1.5 : ax + 1.5), ys[k]!);
  L.gy = top;
  L.run(L.rng.int(5, 8));
  L.wp();
  L.kit.enemies(L.kit.content.count(0.8), L.x - 5, L.x, { pick: (e) => ["turret", "shooter", "sniper", "lobber", "walker", "guard"].includes(e.archetype) });
  zone(c, x0, "tense");
};

/** A drop down a shaft with one-way ledges to break the fall. */
const descent: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const depth = Math.min(L.rng.int(5, 8), L.maxGy - L.gy);
  if (depth < 3) { climb(c); return; }
  L.run(2);
  L.wp();
  const sx = L.x;
  const sw = 6;
  for (let i = 0; i < sw; i++) L.kit.column(L.x++, L.gy + depth);
  for (let y = L.gy + 3; y < L.gy + depth - 1; y += 3) L.kit.platform(sx + ((y / 3) % 2 ? 0 : 3), y, 3);
  L.gy += depth;
  L.wp();
  L.run(4);
  zone(c, x0, "tense");
};

const movingPlatforms: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(3);
  L.wp();
  const variant = L.rng.int(0, 2);
  if (variant === 0 || variant === 2 && L.gy - 7 < L.minGy) {
    // A shuttle across a pit no jump can clear.
    const w = L.maxGap(0) + L.rng.int(5, 8);
    const sx = L.x;
    for (let i = 0; i < w; i++) L.kit.pit(L.x++);
    const pw = 3;
    const from = { x: sx + 1 + pw / 2, y: L.gy };
    const to = { x: sx + w - 1 - pw / 2, y: L.gy };
    L.kit.object("moving_platform", from.x, from.y, { path: [from, to], period: Math.round((w / 2.2) * 10) / 10, w: pw, h: 1 });
    L.b.waypoint(from.x, from.y);
    L.b.waypoint(to.x, to.y);
  } else if (variant === 1) {
    // Falling platforms: keep moving.
    const n = L.rng.int(3, 4);
    const sx = L.x;
    let x = L.x;
    const plats: number[] = [];
    for (let i = 0; i < n; i++) { x += Math.max(2, L.gapFor(0) - 1); plats.push(x); x += 2; }
    x += Math.max(2, L.gapFor(0) - 1);
    for (let xx = sx; xx < x; xx++) L.kit.pit(xx);
    for (const px of plats) { L.kit.object("falling_platform", px + 1, L.gy, { w: 2, h: 1 }); L.b.waypoint(px + 1, L.gy); }
    L.x = x;
  } else {
    // A lift up a sheer cliff.
    const rise = L.rng.int(6, 8);
    const lx = L.x;
    L.run(3);
    const from = { x: lx + 1.5, y: L.gy - 1 };
    const to = { x: lx + 1.5, y: L.gy - rise };
    L.kit.object("moving_platform", from.x, from.y, { path: [from, to], period: 4, w: 3, h: 1 });
    L.b.waypoint(from.x, from.y);
    L.b.waypoint(to.x, to.y);
    L.gy -= rise;
  }
  L.run(4);
  L.wp();
  zone(c, x0, "tense");
};

/* --------------------------------------------------------------- danger */

const hazards: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(3);
  L.wp();
  const indoor = L.kit.b.info.biome && hasCeiling(L);
  const variant = L.rng.int(0, indoor ? 3 : 2);
  if (variant === 0) {
    // Spike strips to hop, the second wider with a ledge above as an option.
    for (let k = 0; k < 2; k++) {
      const w = Math.max(2, Math.min(L.maxGap(0), L.gapFor(0) + k));
      for (let i = 0; i < w; i++) { L.kit.column(L.x, L.gy); L.b.set(L.x, L.gy, Tile.Hazard); L.x++; }
      L.run(L.rng.int(3, 4));
      L.wp();
    }
  } else if (variant === 1) {
    // Saws shuttle along the floor: jump them on the beat.
    const len = sz(L, 14);
    const sx = L.x;
    L.run(len);
    const n = L.diff >= 5 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const a = sx + 2 + (i * len) / n;
      const b = a + len / n - 3;
      L.kit.object("saw", a, L.gy, { path: [{ x: a, y: L.gy }, { x: b, y: L.gy }], period: Math.max(1.6, 3.2 - L.diff * 0.15), w: 1, h: 1 });
    }
  } else if (variant === 2) {
    // Flame jets in the floor, with gaps between them that fit a body.
    const n = L.rng.int(3, 4);
    for (let i = 0; i < n; i++) {
      L.run(3);
      L.kit.object("flame_jet", L.x + 0.5, L.gy, { dir: -Math.PI / 2, period: 2.4 - Math.min(1, L.diff * 0.08), h: 3 });
      L.run(1);
    }
    L.run(3);
  } else {
    // Crushers under a low ceiling.
    const n = L.rng.int(2, 3);
    for (let i = 0; i < n; i++) {
      L.run(3);
      const cx = L.x;
      L.run(2);
      L.kit.block(cx - 1, 0, 4, L.gy - 6, Tile.Solid);
      // Positioned where it lands: it hangs h tiles above and slams down to here.
      L.kit.object("crusher", cx + 0.5, L.gy, { w: 2, h: 5, dir: Math.PI / 2, period: 2.6 });
    }
    L.run(3);
  }
  L.wp();
  if (L.diff >= 4) flyers(c, x0, 0.5);
  zone(c, x0, "tense");
};

const gauntlet: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const len = sz(L, L.rng.int(24, 30));
  L.run(3);
  L.wp();
  while (L.x - x0 < len) {
    const roll = L.rng.next();
    if (roll < 0.25) L.step(L.lean() * L.rng.int(1, L.rise));
    else if (roll < 0.5) L.step(-L.lean() * L.rng.int(1, 2));
    else if (roll < 0.62 && L.diff >= 3) L.gap(Math.min(2, L.maxGap(0)), 0);
    else if (roll < 0.75) {
      // A short raised ledge a shooter can hold.
      const lx = L.x;
      L.run(1);
      L.kit.platform(lx, L.gy - 2, 3);
    }
    L.run(L.rng.int(3, 6));
    L.wp();
  }
  L.kit.enemies(L.kit.content.count(4), x0 + 3, L.x);
  zone(c, x0, "tense");
};

const ambush: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const g = gatedRoom(c, sz(L, 20), "ambush", (rx, rw) => {
    L.kit.platform(rx + Math.floor(rw / 2) - 2, L.gy - Math.min(2, L.rise), 4);
    L.b.deco("rock", rx + 3, L.gy, "mid");
    L.b.deco("bush", rx + rw - 4, L.gy, "mid", { sway: true });
  });
  const n = Math.max(2, L.kit.content.count(4));
  L.kit.enemies(n, g.x0 + 2, g.x1 - 1, { dormant: true, room: g.room });
  zone(c, x0, "tense");
};

const miniboss: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const g = gatedRoom(c, sz(L, 22), "miniboss", (rx, rw) => {
    L.kit.platform(rx + 3, L.gy - Math.min(2, L.rise), 3);
    L.kit.platform(rx + rw - 6, L.gy - Math.min(2, L.rise), 3);
  });
  const e = L.kit.content.toughest();
  if (e) {
    L.kit.placeEnemy(e, g.x1 - 8, g.x1 - 3, [], { room: g.room });
    const sp = L.b.spawns[L.b.spawns.length - 1];
    if (sp && sp.ref === e.id) L.b.anchor("miniboss", sp.x, L.gy);
  }
  zone(c, x0, "tense");
};

const waves: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const g = gatedRoom(c, sz(L, 30), "waves", (rx, rw) => {
    // Low ledges either side and a bridge above them, each one hop up.
    const r = Math.min(2, L.rise);
    L.kit.platform(rx + 4, L.gy - r, 4);
    L.kit.platform(rx + rw - 8, L.gy - r, 4);
    L.kit.platform(rx + 9, L.gy - 2 * r, Math.max(2, rw - 18));
  });
  waveSpawns(c, g);
  zone(c, x0, "tense");
};

/** Dormant enemies per wave in the room, uid-prefixed `w<n>_` so the sim can release them by wave. */
export function waveSpawns(c: ChunkCtx, g: { x0: number; x1: number; room: string }) {
  const { L } = c;
  const w = L.kit.plan.region.waves ?? { count: 3, seconds: 30 };
  const pts = [g.x0 + 2, g.x0 + 5, g.x1 - 3, g.x1 - 6];
  pts.forEach((x, i) => L.b.anchor(`wave_spawn:${i}`, x + 0.5, L.gy - (i % 2 ? 4 : 0.01)));
  L.b.anchor("waves", (g.x0 + g.x1) / 2, L.gy);
  const waves = Math.min(w.count, 12);
  for (let i = 1; i <= waves; i++) {
    const n = Math.min(8, 1 + Math.ceil(L.kit.content.count(2)) + Math.floor(i / 2));
    const list = L.kit.enemies(n, g.x0 + 1, g.x1 - 1, { dormant: true, room: g.room });
    for (const s of list) s.uid = `w${i}_${s.uid}`;
  }
}

/**
 * A room closed by gatehouses at both ends: doors belong to the room so the
 * sim can seal them while enemies live. Returns the inner column range.
 */
export function gatedRoom(c: ChunkCtx, w: number, beat: string, furnish: (x: number, w: number) => void, exitGate?: GateSpec): { x0: number; x1: number; room: string } {
  const { L } = c;
  L.run(2);
  const room = `${beat}_${L.b.rooms.length + 1}`;
  const d1 = L.gatehouse(2);
  const rx = L.x;
  L.run(w);
  const rw = w;
  const d2 = L.gatehouse(2);
  L.b.room(room, { x: rx - 2, y: Math.max(0, L.gy - 14), w: rw + 4, h: 14 }, beat, true, true);
  L.kit.door(d1 + 0.5, L.gy, undefined, { room });
  L.kit.door(d2 + 0.5, L.gy, exitGate, { room });
  L.b.waypoint(d1 + 0.5, L.gy);
  furnish(rx, rw);
  L.b.waypoint(d2 + 0.5, L.gy);
  L.run(2);
  L.wp();
  return { x0: rx, x1: rx + rw, room };
}

/* ---------------------------------------------------------------- gates */

const puzzle: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const flag = `${L.kit.plan.region.id}_lever_${c.index}`;
  L.run(3);
  // The lever sits on a ledge you must climb to; the door ahead waits for it.
  const variant = L.rng.int(0, 1);
  if (variant === 0) {
    const lx = L.x;
    L.run(2);
    L.gy -= L.rise;
    L.run(3);
    L.kit.object("switch", L.x - 1.5, L.gy, { flag });
    L.b.waypoint(L.x - 1.5, L.gy);
    L.b.deco("light", L.x - 2.8, L.gy, "back", { light: { r: 3, color: "#9fe3ff" }, scale: 0.7 });
    L.gy += L.rise;
    L.run(4);
    void lx;
  } else {
    // A switch down in a dip beside the path.
    L.run(2);
    const depth = Math.min(L.rise, 2);
    const dx = L.x;
    for (let i = 0; i < 4; i++) L.kit.column(L.x++, L.gy + depth);
    L.kit.object("switch", dx + 2, L.gy + depth, { flag });
    L.b.waypoint(dx + 2, L.gy + depth);
    L.run(4);
  }
  const d = L.gatehouse(2);
  L.kit.door(d + 0.5, L.gy, { kind: "flag", ref: flag, n: 1 });
  L.b.waypoint(d + 0.5, L.gy);
  L.run(3);
  zone(c, x0, "tense");
};

/** A tall gate with a door in it. Uses the spec object when the beat names one. */
const keyDoor: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  L.run(4);
  const d = L.gatehouse(3);
  const gate = c.doorGate ?? { kind: "clear", ref: "", n: 1 };
  L.kit.door(d + 0.5, L.gy, gate, {}, c.doorRef);
  c.placeHosted(d - 2.5, L.gy);
  L.b.waypoint(d + 0.5, L.gy);
  L.run(3);
  zone(c, x0, "set");
};

/** An alcove on a high shelf holding a key, guarded. Inserted before key doors. */
export const keyNook = (c: ChunkCtx, item: string) => {
  const { L } = c;
  const x0 = L.x;
  L.run(3);
  const base = L.gy;
  const lift = Math.min(L.gy - L.minGy, L.rise * 2);
  // Two one-way steps up to a shelf that hangs over the path.
  L.run(6);
  const sx = L.x - 6;
  L.kit.platform(sx, base - L.rise, 3);
  const shelfY = base - lift;
  L.kit.platform(sx + 3, shelfY, 5);
  L.kit.chest(sx + 6.5, shelfY, item);
  L.b.waypoint(sx + 1.5, base - L.rise);
  L.b.waypoint(sx + 6.5, shelfY);
  L.run(4);
  L.kit.enemies(Math.max(1, L.kit.content.count(1.5)), sx, L.x);
  zone(c, x0, "tense");
};

const teach: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const ability = c.beat.ref;
  L.run(3);
  const text = L.kit.content.hint(ability) ?? defaultHint(ability);
  if (text) L.kit.sign(L.x - 1.5, L.gy, text);
  L.run(2);
  const done = ability ? abilityObstacle(L, ability, true) : false;
  if (!done) teachFallback(c, ability);
  L.run(4);
  L.wp();
  zone(c, x0, "calm");
};

function teachFallback(c: ChunkCtx, ability: string) {
  const { L } = c;
  if (ability === "stomp") {
    // A walker in a dip you can only leave by bouncing or fighting.
    const dx = L.x;
    for (let i = 0; i < 5; i++) L.kit.column(L.x++, L.gy + 1);
    const e = L.kit.content.pickEnemy((e) => e.archetype === "walker" || e.archetype === "chaser" || e.archetype === "hopper");
    if (e) L.b.spawn("enemy", e.id, dx + 2.5, L.gy + 1);
    return;
  }
  if (ability === "light") {
    for (let i = 0; i < 3; i++) { L.run(4); L.kit.object("torch", L.x - 0.5, L.gy); }
    return;
  }
  // No geometric form: a short calm stretch with a single easy foe to practise on.
  L.run(8);
  if (ability === "shield_block") L.kit.enemies(1, L.x - 6, L.x, { pick: (e) => e.archetype === "shooter" || e.archetype === "turret" });
}

const secret: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const item = L.kit.content.secretItem();
  const variant = L.rng.int(0, 1);
  L.run(3);
  // The hollow needs a two-step mound so its breakable face sits at path level.
  if (variant === 0 && L.gy - 5 > L.minGy && L.rise >= 2) {
    // A mound with a hollow behind a breakable face near path level.
    const r = L.rise;
    const mx = L.x;
    const h = r >= 2 ? 4 : 3;
    const mw = 9;
    const y = L.gy;
    const heights: number[] = [];
    for (let i = 0; i < mw; i++) heights.push(Math.min(h, r * (i + 1), r * (mw - i)));
    for (let i = 0; i < mw; i++) L.kit.column(L.x++, y - heights[i]!);
    const ent = heights[0]! >= 2 ? 0 : 1;
    for (let yy = y - 2; yy < y; yy++) L.b.set(mx + ent, yy, Tile.Breakable);
    for (let x = mx + ent + 1; x < mx + ent + 5; x++) for (let yy = y - 2; yy < y; yy++) L.b.set(x, yy, Tile.Empty);
    const px = mx + ent + 3.5;
    if (item) L.b.spawn("pickup", item, px, y);
    else L.kit.object("breakable", px, y);
    L.b.anchor(`secret:${c.index}`, px, y);
    L.b.deco("light", px - 1.2, y, "back", { light: { r: 2.5, color: "#ffe9a8" }, scale: 0.6 });
    L.b.waypoint(mx + 4.5, y - h);
  } else {
    // A ledge above the path, screened by foreground foliage.
    L.run(2);
    const sx = L.x;
    L.run(8);
    const py = L.gy - Math.min(L.rise, 2);
    L.kit.platform(sx + 1, py, 2);
    const hy = Math.max(L.minGy - 4, py - L.rise);
    L.kit.platform(sx + 4, hy, 3);
    if (item) L.b.spawn("pickup", item, sx + 5.5, hy);
    else L.kit.object("breakable", sx + 5.5, hy);
    L.b.anchor(`secret:${c.index}`, sx + 5.5, hy);
    L.b.deco("tall", sx + 5, L.gy, "front", { scale: 1.4, sway: true });
  }
  L.run(3);
  zone(c, x0, "calm");
};

/* ----------------------------------------------------------------- boss */

const boss: Chunk = (c) => {
  const { L } = c;
  const x0 = L.x;
  const bossId = c.bossId;
  const exitGate = bossId ? { kind: "boss", ref: bossId, n: 1 } : { kind: "clear", ref: "", n: 1 };
  const g = gatedRoom(c, sz(L, 34), "boss", (rx, rw) => {
    const r = Math.min(2, L.rise);
    L.kit.platform(rx + 5, L.gy - r, 4);
    L.kit.platform(rx + rw - 9, L.gy - r, 4);
    if (rw > 24) L.kit.platform(rx + 10, L.gy - 2 * r, Math.max(2, rw - 20));
  }, exitGate);
  const bx = g.x1 - 8 + 0.5;
  if (bossId) L.b.spawn("boss", bossId, bx, L.gy, { room: g.room });
  else { const e = L.kit.content.toughest(); if (e) L.b.spawn("enemy", e.id, bx, L.gy, { room: g.room }); }
  L.b.anchor("boss", bx, L.gy);
  zone(c, x0, "tense");
};

/* ----------------------------------------------------------------- table */

export const SIDE_CHUNKS: Record<string, Chunk[]> = {
  intro: [intro],
  teach: [teach],
  platforming: [stones, floaters, stairsLeap],
  vertical: [climb, descent],
  moving_platforms: [movingPlatforms],
  hazards: [hazards],
  gauntlet: [gauntlet],
  ambush: [ambush],
  combat_room: [ambush],
  puzzle: [puzzle],
  maze: [stones, floaters],
  key_door: [keyDoor],
  treasure: [treasure],
  choice: [treasure],
  secret: [secret],
  rest: [rest],
  npc: [npc],
  shop: [npc],
  landmark: [landmark],
  waves: [waves],
  miniboss: [miniboss],
  boss: [boss],
};

/** Calm connector between chunks: a few columns and the odd step, so beats breathe. */
export function connector(L: Lin, tense: boolean) {
  const n = Math.max(1, Math.round((tense ? L.rng.int(3, 5) : L.rng.int(2, 3)) * Math.min(1, L.scale + 0.2)));
  L.run(n);
  if (L.rng.chance(0.5)) L.step(L.lean() * L.rng.int(1, Math.min(2, L.rise)));
}

/** Filler traversal used to grow L-size stages. */
export const FILLERS: Chunk[] = [stones, gauntlet, climb, stairsLeap];

function flyers(c: ChunkCtx, x0: number, base: number) {
  const { L } = c;
  if (!L.kit.content.flyers.length || L.diff < 3) return;
  L.kit.enemies(L.kit.content.count(base), x0 + 3, L.x - 2, { pick: (e) => L.kit.content.flyers.includes(e) });
}

function hasCeiling(L: Lin): boolean {
  return L.kit.ceiling;
}

function defaultHint(ability: string): string {
  const map: Record<string, string> = {
    dash: "Press dash in mid-air to cross wide gaps.",
    double_jump: "Jump again in mid-air to reach high ledges.",
    wall_jump: "Slide down a wall, then jump to kick off it.",
    glide: "Hold jump while falling to glide.",
    ground_pound: "Press down in mid-air to slam through weak floors.",
    swim: "Dive into the water and swim beneath the wall.",
    stomp: "Land on a foe's head to bounce off it.",
    shield_block: "Hold your shield up to block shots from the front.",
    light: "Your light reveals what the dark hides.",
    magnet: "Pickups fly to you from afar.",
  };
  return map[ability] ?? "";
}

export const landmarkKey = slot.landmark;
