/**
 * Second-generation side chunks: pieces with vertical structure. Each keeps
 * the required route simple and on the ground or on sized jumps, and puts the
 * richness above it: roof routes over tunnels, upper tiers of platforms that
 * rejoin, floating islands, and ability nooks for the abilities the player
 * actually has. Everything on an optional route is registered with
 * `kit.optional` and pruned later if the finished stage cannot reach it.
 */
import { Tile } from "@gen/spec";
import { canJump, fullJumper, maxGapAt, maxRise } from "../physics";
import { climb, flyers, secret, sz, zone, type Chunk, type ChunkCtx } from "./chunks";
import type { Lin } from "./lin";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function optionalFoe(c: ChunkCtx, x0: number, x1: number, y0: number, y1: number, pick: (a: string) => boolean) {
  const { L } = c;
  if (L.diff < 2) return;
  const list = L.kit.enemies(1, x0, x1, { pick: (e) => pick(e.archetype), y0, y1 });
  for (const s of list) L.kit.optional.add(s.uid);
}

/* ------------------------------------------------------------- tunnels */

/**
 * A rock shelf the path runs under: a low tunnel with stalactites, and a roof
 * you can climb onto by one-way steps for a coin trail and a better view.
 */
export const tunnel: Chunk = (c) => {
  const { L } = c;
  const rng = L.rng;
  const r = L.rise;
  const th = rng.int(4, 5);
  const thick = rng.int(3, 4);
  const roof = L.gy - th - thick;
  if (roof < 5 || r < 1) { twoTier(c); return; }
  const x0 = L.x;
  L.run(2);
  // Steps up to the roof, ending one column short of the mouth.
  const sx = L.x;
  const n = Math.max(1, Math.ceil((L.gy - roof) / r) - 1);
  L.run(n * 2 + 2);
  for (let k = 0; k < n; k++) L.kit.platform(sx + k * 2, L.gy - r * (k + 1), 3);
  const len = sz(L, rng.int(14, 20));
  const mx = L.x;
  for (let i = 0; i < len; i++) {
    const x = L.x++;
    L.kit.column(x, L.gy);
    L.kit.block(x, roof, 1, thick, Tile.Solid);
    // A ragged underside: stalactites, never lower than three rows of headroom.
    if (i > 1 && i < len - 2 && rng.chance(0.22) && th >= 4) L.b.set(x, roof + thick, Tile.Solid);
    // A ragged top: the odd boulder on the roof path.
    if (i > 2 && i < len - 3 && rng.chance(0.1)) L.b.set(x, roof - 1, Tile.Solid);
  }
  L.b.waypoint(mx + 0.5, L.gy);
  L.b.waypoint(L.x - 0.5, L.gy);
  // Inside: dim, close, a foe to deal with at close quarters.
  for (let x = mx + 2; x < L.x - 2; x += rng.int(5, 7)) L.b.deco("wall", x + 0.5, L.gy - 2, "far", { scale: 0.9 });
  L.b.deco("light", mx + Math.floor(len / 2) + 0.5, L.gy - 1, "back", { light: { r: 4, color: "#ffc874" }, scale: 0.8 });
  L.kit.enemies(L.kit.content.count(1.2), mx + 3, L.x - 2, { pick: (e) => !e.flying && e.archetype !== "turret", y0: L.gy - 1, y1: L.gy + 1 });
  // On top: a coin trail and maybe a lookout.
  const pts: { x: number; y: number }[] = [];
  for (let x = mx + 1; x < L.x - 1; x += 3) if (L.b.get(x, roof - 1) === Tile.Empty) pts.push({ x: x + 0.5, y: roof });
  L.kit.trail(pts);
  optionalFoe(c, mx, L.x, roof - 1, roof + 1, (a) => a === "shooter" || a === "turret" || a === "lobber" || a === "sniper");
  L.run(3);
  L.wp();
  zone(c, x0, "set");
};

/* ------------------------------------------------------------- tiers */

/**
 * Two routes that rejoin: below, a spiked run broken by stepping stones;
 * above, a line of one-way platforms reached by a short stair, with the coins.
 */
export const twoTier: Chunk = (c) => {
  const { L } = c;
  const rng = L.rng;
  const r = L.rise;
  if (r < 2 || L.gy - 2 * r - 1 < 6) { islands(c); return; }
  const x0 = L.x;
  L.run(2);
  const base = L.gy;
  const ex = L.x;
  L.kit.platform(ex, base - r, 3);
  L.run(3);
  // The lower route: flat with gaps at take-off height.
  const lx0 = L.x;
  const segs = rng.int(2, 3) + (L.diff >= 6 ? 1 : 0);
  for (let k = 0; k < segs; k++) {
    L.gap(L.gapFor(0), 0);
    L.run(rng.int(3, 5));
  }
  const lx1 = L.x;
  // The upper route sits two hops above the lowest ground of the section.
  let low = base;
  for (let x = lx0; x < lx1; x++) { const s = L.kit.surfaceBelow(x); if (s > 0) low = Math.min(low, s); }
  const uy = Math.min(base, low) - 2 * r;
  const g = Math.max(1, Math.min(3, L.maxGap(0) - 1));
  const pts: { x: number; y: number }[] = [];
  let x = ex + 3;
  while (x < lx1 - 2) {
    const w = rng.int(3, 4);
    const y = uy - (rng.chance(0.3) ? 1 : 0);
    L.kit.platform(x, y, w);
    pts.push({ x: x + w / 2, y });
    x += w + g;
  }
  L.kit.trail(pts);
  optionalFoe(c, ex + 3, lx1, uy - 2, uy + 1, (a) => a === "shooter" || a === "lobber" || a === "turret");
  L.run(3);
  L.wp();
  flyers(c, lx0, 0.6);
  zone(c, x0, "tense");
};

/* ------------------------------------------------------------ islands */

/** Chunky floating islands over a spiked pit, each worth a coin, flyers in the gaps. */
export const islands: Chunk = (c) => {
  const { L } = c;
  const rng = L.rng;
  const x0 = L.x;
  L.run(3);
  L.wp();
  const sx = L.x;
  let x = L.x;
  let py = L.gy;
  const isl: { x: number; y: number; w: number }[] = [];
  const n = rng.int(3, 4) + (L.diff >= 6 ? 1 : 0);
  for (let k = 0; k < n; k++) {
    const up = rng.int(-2, Math.max(0, L.rise - 1));
    const ny = clamp(py - up, L.minGy + 2, L.maxGy - 1);
    x += L.gapFor(Math.max(0, py - ny));
    const w = rng.int(3, 6);
    isl.push({ x, y: ny, w });
    x += w;
    py = ny;
  }
  const up = rng.int(-1, Math.max(0, L.rise - 1));
  const land = clamp(py - up, L.minGy, L.maxGy);
  x += L.gapFor(Math.max(0, py - land));
  for (let xx = sx; xx < x; xx++) L.kit.pit(xx);
  const pts: { x: number; y: number }[] = [];
  for (const p of isl) {
    // Two or three rows of rock with a ragged belly.
    const th = rng.int(2, 3);
    L.kit.block(p.x, p.y, p.w, th, Tile.Solid);
    for (let k = 1; k < p.w - 1; k++) if (rng.chance(0.5)) L.b.set(p.x + k, p.y + th, Tile.Solid);
    L.b.waypoint(p.x + p.w / 2, p.y);
    pts.push({ x: p.x + p.w / 2, y: p.y });
  }
  L.kit.trail(pts);
  L.x = x;
  L.gy = land;
  L.run(3);
  L.wp();
  flyers(c, x0, 1);
  zone(c, x0, "tense");
};

/* ---------------------------------------------------- ability secrets */

/**
 * Wall jump: a chimney hanging over the path, open at the bottom; kick up it
 * to a hidden shelf with a reward.
 */
export const chimneySecret: Chunk = (c) => {
  const { L } = c;
  const top = L.gy - 13;
  if (!L.abilities.includes("wall_jump") || top < 3) { secret(c); return; }
  const x0 = L.x;
  L.run(4);
  const cx = L.x;
  L.run(9);
  // A great hanging rock over the path with a three-wide chimney through it,
  // open below; kick up it to a hidden shelf on top.
  const rb = L.gy - 4;
  for (let x = cx; x < cx + 9; x++) {
    const inset = x === cx || x === cx + 8 ? 2 : x === cx + 1 || x === cx + 7 ? 1 : 0;
    L.kit.block(x, top + inset, 1, rb - top - inset - (inset ? 1 : 0), Tile.Solid);
  }
  L.kit.clear(cx + 3, top, 3, rb - top);
  L.kit.platform(cx + 3, top, 3);
  const item = L.kit.content.secretItem();
  if (item) L.b.spawn("pickup", item, cx + 4.5, top);
  L.b.anchor(`secret:${c.index}`, cx + 4.5, top);
  L.kit.trail([{ x: cx + 4.5, y: L.gy - 5 }]);
  L.b.deco("hanging", cx + 1.5, rb, "back", { sway: true });
  L.b.deco("hanging", cx + 7.5, rb, "back", { sway: true });
  L.run(3);
  L.wp();
  zone(c, x0, "calm");
};

/** Dash: a shelf two hops up, and a stone slab across a gap only a dash covers. */
export const dashSecret: Chunk = (c) => {
  const { L } = c;
  const r = L.rise;
  const without = L.abilities.filter((a) => a !== "dash");
  const need = maxGapAt(fullJumper(L.kit.spec.player, without), 0) + 2;
  const T = L.gy - 2 * r;
  if (!L.abilities.includes("dash") || T < 5 || r < 2 || !canJump(L.j, need, 0)) { secret(c); return; }
  const x0 = L.x;
  L.run(2);
  const sx = L.x;
  L.run(need + 10);
  L.kit.platform(sx, L.gy - r, 3);
  L.kit.platform(sx + 2, T, 3);
  const ix = sx + 4 + need;
  L.kit.block(ix, T, 4, 1, Tile.Solid);
  const item = L.kit.content.secretItem();
  if (item) L.b.spawn("pickup", item, ix + 2.5, T);
  L.b.anchor(`secret:${c.index}`, ix + 2.5, T);
  L.run(2);
  L.wp();
  zone(c, x0, "calm");
};

/* -------------------------------------------------------- climbs */

/** A required wall-jump shaft up a cliff, for players who start with wall jump. */
export const shaftClimb: Chunk = (c) => {
  const { L } = c;
  const without = L.abilities.filter((a) => a !== "wall_jump");
  const h = Math.max(maxRise(fullJumper(L.kit.spec.player, without), 1), maxRise(fullJumper(L.kit.spec.player, L.abilities), 1)) + 3;
  if (!L.abilities.includes("wall_jump") || L.gy - h - 7 < 3) { climb(c); return; }
  const x0 = L.x;
  L.run(3);
  // A rock buttress hangs in front of the cliff, joined to it by an arch over
  // the shaft's top: walk in under the buttress, kick up between it and the cliff.
  const wallX = L.x;
  const top = L.gy - h;
  L.kit.column(L.x, L.gy);
  L.kit.column(L.x + 1, L.gy);
  L.kit.block(wallX, top - 5, 2, L.gy - 3 - (top - 5), Tile.Solid);
  L.x += 2;
  L.wp();
  const sx = L.x;
  L.run(3);
  L.wp();
  L.gy = top;
  const topX = L.x;
  L.run(L.rng.int(6, 9));
  // The arch: over the shaft mouth, three rows above the plateau.
  L.kit.block(sx, top - 5, 3, 2, Tile.Solid);
  L.kit.block(topX, top - 5, 2, 1, Tile.Solid);
  L.wp();
  L.kit.trail([{ x: wallX + 2.5, y: L.gy + h - 4 }, { x: topX + 2.5, y: L.gy }]);
  L.kit.enemies(L.kit.content.count(0.8), topX + 2, L.x, { pick: (e) => ["turret", "shooter", "sniper", "lobber"].includes(e.archetype), y0: L.gy - 1, y1: L.gy + 1 });
  zone(c, x0, "tense");
};

/* --------------------------------------------------------- gauntlets */

/**
 * A gauntlet with terraces: a long flat for chargers, a raised ledge for
 * shooters, a dip, and an upper shelf with coins as the alternative line.
 */
export const terraces: Chunk = (c) => {
  const { L } = c;
  const rng = L.rng;
  const r = L.rise;
  const x0 = L.x;
  L.run(2);
  L.wp();
  // Long flat.
  const fx = L.x;
  L.run(sz(L, rng.int(9, 12)));
  L.kit.enemies(Math.max(1, L.kit.content.count(1.5)), fx + 2, L.x, { pick: (e) => ["charger", "brute", "walker", "chaser", "guard"].includes(e.archetype), y0: L.gy - 1, y1: L.gy + 1 });
  // A terrace up, with a shooter on its lip.
  L.step(-r);
  const tx = L.x;
  L.run(sz(L, rng.int(6, 8)));
  L.kit.enemies(L.kit.content.count(1), tx, L.x, { pick: (e) => ["shooter", "turret", "lobber", "sniper"].includes(e.archetype), y0: L.gy - 1, y1: L.gy + 1 });
  // A dip back down with an upper shelf spanning it.
  const dx = L.x;
  const shelfY = L.gy - r;
  L.step(r + Math.min(2, L.maxGy - L.gy - r));
  L.run(sz(L, rng.int(6, 9)));
  const dEnd = L.x;
  L.step(-Math.min(r, L.gy - L.minGy));
  L.run(3);
  if (shelfY > 5) {
    const g = Math.max(1, Math.min(2, L.maxGap(0) - 1));
    const pts: { x: number; y: number }[] = [];
    for (let x = dx + 1; x < dEnd - 1; x += 4 + g) { L.kit.platform(x, shelfY, 4); pts.push({ x: x + 2, y: shelfY }); }
    L.kit.trail(pts);
  }
  L.kit.enemies(L.kit.content.count(1.2), dx, dEnd, { y0: L.gy - 4, y1: L.maxGy + 2 });
  L.wp();
  zone(c, x0, "tense");
};
