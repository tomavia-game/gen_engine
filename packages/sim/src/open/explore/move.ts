import { Button, EXPLORE, Flag, Tile, type EntityView } from "@gen/spec";
import type { Game } from "../../game";
import { setAnim, setFlag } from "../../entity";
import { hurtPlayer } from "../../combat/damage";
import { approach, sign } from "../../math";
import { emitMove } from "../../player/common";
import { clearJump, liftOf } from "../../handling/move";
import { cache, ed, roofUnder, roofZ, type Act, type ExploreCache, type ExploreData } from "./data";

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

export function applyLevel(g: Game, d: ExploreData): void {
  const p = g.player as typeof g.player & EntityView;
  p.level = d.level;
  setFlag(p, Flag.Raised, d.level > 0 || (!!d.act && d.act.tz > 0.5));
  if (!d.act) p.z = d.level > 0 && d.roof >= 0 ? roofZ(cache(g).buildings[d.roof]?.floors ?? 1) : g.handling ? liftOf(g) : 0;
}

export function heading(g: Game): [number, number] {
  let mx = g.input.moveX, my = g.input.moveY;
  if (Math.abs(mx) < 0.2 && Math.abs(my) < 0.2) (mx = Math.cos(g.player.dir)), (my = Math.sin(g.player.dir));
  return Math.abs(mx) >= Math.abs(my) ? [sign(mx) || 1, 0] : [0, sign(my) || 1];
}

export interface Option {
  kind: "climb" | "zip" | "jump" | "drop" | "vault";
  act: Act;
}

const near = (ax: number, ay: number, bx: number, by: number, r: number) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by) <= r * r;
const canClimb = (g: Game) => g.has("climb");
const canJump = (g: Game) => g.has("climb") || g.has("vault");

export function jumpOption(g: Game): Option | null {
  const c = cache(g);
  const d = ed(g);
  const p = g.player;
  if (!c.open || g.area.id !== c.open.id || d.act) return null;
  if (d.level === 0) {
    if (canClimb(g)) {
      for (const cl of c.climbs) {
        if (cl.kind === "zipline" || !near(p.x, p.y, cl.x, cl.y, EXPLORE.useRange)) continue;
        const b = c.buildings[cl.building];
        if (!b?.walkRoof) continue;
        const z = roofZ(b.floors);
        return { kind: "climb", act: mk("up", p.x, p.y, cl.to.x, cl.to.y, 0, z, EXPLORE.climbPerFloor * Math.max(1, b.floors), 1, cl.building) };
      }
    }
    if (g.has("vault") && d.vcd <= 0) {
      const v = vaultLanding(g, c);
      if (v) return { kind: "vault", act: { ...mk("vault", p.x, p.y, v.x, v.y, 0, 0, EXPLORE.vaultAir, 0, -1), arc: EXPLORE.vaultArc } };
    }
    return null;
  }
  const cur = c.buildings[d.roof];
  if (!cur) return null;
  const z0 = roofZ(cur.floors);
  for (const cl of c.climbs) {
    if (cl.kind === "zipline") {
      if (!canClimb(g) || !near(p.x, p.y, cl.x, cl.y, EXPLORE.useRange)) continue;
      const to = c.buildings[cl.building];
      if (!to) continue;
      const len = Math.hypot(cl.to.x - cl.x, cl.to.y - cl.y);
      return { kind: "zip", act: mk("zip", p.x, p.y, cl.to.x, cl.to.y, z0, roofZ(to.floors), len / EXPLORE.zipSpeed, 1, cl.building) };
    }
    if (cl.building === d.roof && near(p.x, p.y, cl.to.x, cl.to.y, EXPLORE.useRange)) {
      return { kind: "climb", act: mk("down", p.x, p.y, cl.x, cl.y, z0, 0, EXPLORE.climbPerFloor * Math.max(1, cur.floors), 0, -1) };
    }
  }
  return edgeOption(g, c, d);
}

function mk(kind: Act["kind"], fx: number, fy: number, tx: number, ty: number, fz: number, tz: number, dur: number, level: number, roof: number): Act {
  return { kind, t: 0, dur: Math.max(0.1, dur), fx, fy, tx, ty, fz, tz, level, roof, arc: 0, hurt: 0 };
}

function edgeOption(g: Game, c: ExploreCache, d: ExploreData): Option | null {
  const open = c.open!;
  const N = open.w;
  const p = g.player;
  const cur = c.buildings[d.roof]!;
  const [dx, dy] = heading(g);
  const r = cur.rect;
  const edge = dx > 0 ? r.x + r.w - p.x : dx < 0 ? p.x - r.x : dy > 0 ? r.y + r.h - p.y : p.y - r.y;
  if (edge > EXPLORE.edgeReach) return null;
  const ox = dx > 0 ? r.x + r.w : dx < 0 ? r.x - 1 : Math.floor(p.x);
  const oy = dy > 0 ? r.y + r.h : dy < 0 ? r.y - 1 : Math.floor(p.y);
  if (canJump(g)) {
    for (let k = 0; k <= Math.floor(EXPLORE.roofGap) + 1; k++) {
      const tx = ox + dx * k, ty = oy + dy * k;
      if (tx < 0 || ty < 0 || tx >= N || ty >= N) break;
      const b = c.roofAt[ty * N + tx]! - 1;
      if (b < 0 || b === d.roof) continue;
      const to = c.buildings[b]!;
      if (k > EXPLORE.roofGap || Math.abs(to.floors - cur.floors) > EXPLORE.roofStep) break;
      const lx = tx + dx + 0.5, ly = ty + dy + 0.5;
      const land = roofUnder(c, lx, ly) === b ? { x: lx, y: ly } : { x: tx + 0.5, y: ty + 0.5 };
      const ax = dx !== 0 ? land.x : p.x, ay = dy !== 0 ? land.y : p.y;
      const fx = roofUnder(c, ax, ay) === b ? ax : land.x, fy = roofUnder(c, ax, ay) === b ? ay : land.y;
      return { kind: "jump", act: { ...mk("jump", p.x, p.y, fx, fy, roofZ(cur.floors), roofZ(to.floors), EXPLORE.jumpAir, 1, b), arc: 0.8 } };
    }
  }
  if (ox < 0 || oy < 0 || ox >= N || oy >= N) return null;
  const below = open.tiles[oy * N + ox];
  if (below !== Tile.Empty || c.roofAt[oy * N + ox]) return null;
  if (g.grid.at(ox, oy) !== Tile.Empty) return null;
  const lx = dx !== 0 ? ox + 0.5 : Math.min(Math.max(p.x, ox + 0.3), ox + 0.7);
  const ly = dy !== 0 ? oy + 0.5 : Math.min(Math.max(p.y, oy + 0.3), oy + 0.7);
  const over = Math.max(0, cur.floors - EXPLORE.safeDrop);
  const act = mk("drop", p.x, p.y, lx, ly, roofZ(cur.floors), 0, EXPLORE.dropAir + EXPLORE.dropPerFloor * cur.floors, 0, -1);
  act.hurt = over > 0 ? Math.max(1, Math.round((p.maxHp * over * EXPLORE.dropHurtPct) / 100)) : 0;
  return { kind: "drop", act };
}

function vaultLanding(g: Game, c: ExploreCache): { x: number; y: number } | null {
  const p = g.player;
  const mx = g.input.moveX, my = g.input.moveY;
  const m = Math.hypot(mx, my);
  if (m < 0.3) return null;
  const ux = mx / m, uy = my / m;
  const t1 = g.grid.atf(p.x + ux * 0.8, p.y + uy * 0.8);
  if (t1 !== Tile.Low && t1 !== Tile.Pit && t1 !== Tile.Water) return null;
  for (let s = 1.2; s <= EXPLORE.vaultGap + 0.9; s += 0.1) {
    const x = p.x + ux * s, y = p.y + uy * s;
    if (g.grid.atf(x, y) !== Tile.Empty) continue;
    if ([[-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]].some(([ox, oy]) => g.grid.atf(x + ox!, y + oy!) !== Tile.Empty)) continue;
    if (roofUnder(c, x, y) >= 0) return null;
    return { x, y };
  }
  return null;
}

export function begin(g: Game, d: ExploreData, o: Option): void {
  d.act = o.act;
  const p = g.player;
  if (g.handling) clearJump(g);
  p.vx = p.vy = 0;
  const state = o.act.kind === "up" ? "up" : o.act.kind === "down" ? "down" : o.act.kind === "zip" ? "zip" : o.act.kind === "vault" ? "vault" : null;
  if (state) g.emit({ t: "climb", state, x: round(p.x), y: round(p.y) });
  if (o.act.kind === "vault" || o.act.kind === "jump" || o.act.kind === "drop") emitMove(g, "jump");
  if (o.act.kind === "vault") d.vcd = EXPLORE.vaultCooldown + o.act.dur;
  const dx = o.act.tx - o.act.fx, dy = o.act.ty - o.act.fy;
  if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) p.dir = Math.atan2(dy, dx);
  if (Math.abs(dx) > 0.05) p.facing = sign(dx);
}

export function tickAct(g: Game, d: ExploreData): void {
  const a = d.act!;
  const p = g.player;
  a.t += g.dt;
  const k = Math.min(1, a.t / a.dur);
  if (a.kind === "up" || a.kind === "down") {
    const m = a.kind === "up" ? Math.min(1, k / 0.15) : Math.max(0, (k - 0.85) / 0.15);
    p.x = a.fx + (a.tx - a.fx) * m;
    p.y = a.fy + (a.ty - a.fy) * m;
    p.z = a.fz + (a.tz - a.fz) * k;
    setAnim(p, "idle");
  } else {
    p.x = a.fx + (a.tx - a.fx) * k;
    p.y = a.fy + (a.ty - a.fy) * k;
    p.z = a.fz + (a.tz - a.fz) * (a.kind === "drop" ? k * k : k) + 4 * a.arc * k * (1 - k);
    setAnim(p, "move");
  }
  p.vx = p.vy = 0;
  if (k < 1) return;
  d.act = null;
  d.level = a.level;
  d.roof = a.roof;
  p.x = a.tx;
  p.y = a.ty;
  if (a.kind === "vault" || a.kind === "jump" || a.kind === "drop") emitMove(g, "land");
  if (a.kind === "drop" && a.hurt > 0) {
    const dmg = p.hp >= p.maxHp ? Math.min(a.hurt, p.maxHp - 1) : a.hurt;
    if (dmg > 0) hurtPlayer(g, dmg, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
  }
  if (a.kind === "down") g.emit({ t: "climb", state: "down", x: round(p.x), y: round(p.y) });
  applyLevel(g, d);
}

export function roofWalk(g: Game, d: ExploreData): void {
  const c = cache(g);
  const p = g.player;
  const P = g.d.pl;
  const cur = c.buildings[d.roof];
  if (!cur) return;
  let mx = P.hurtLock > 0 ? 0 : g.input.moveX;
  let my = P.hurtLock > 0 ? 0 : g.input.moveY;
  const mag = Math.hypot(mx, my);
  if (mag < 0.15) mx = my = 0;
  else if (mag > 1) (mx /= mag), (my /= mag);
  P.hurtLock -= g.dt;
  const sprint = g.has("sprint") && g.held(Button.Dash) && (mx !== 0 || my !== 0);
  const speed = g.moveSpeed * (sprint ? 1.35 : 1);
  const acc = (speed / 0.09) * g.dt;
  p.vx = approach(p.vx, mx * speed, acc);
  p.vy = approach(p.vy, my * speed, acc);
  const nx = p.x + p.vx * g.dt;
  if (onRoof(c, nx, p.y, cur.floors, d)) p.x = nx;
  else p.vx = 0;
  const ny = p.y + p.vy * g.dt;
  if (onRoof(c, p.x, ny, cur.floors, d)) p.y = ny;
  else p.vy = 0;
  const under = roofUnder(c, p.x, p.y);
  if (under >= 0 && under !== d.roof) d.roof = under;
  if (Math.abs(mx) > 0.1) p.facing = sign(mx);
  if (mx !== 0 || my !== 0) p.dir = Math.atan2(my, mx);
  if (P.swing) setAnim(p, "attack");
  else if (p.hurtT < 12) setAnim(p, "hurt");
  else setAnim(p, Math.hypot(p.vx, p.vy) > 0.4 ? "move" : "idle");
  P.dashBuf -= g.dt;
  P.jumpBuf -= g.dt;
}

function onRoof(c: ExploreCache, x: number, y: number, floors: number, d: ExploreData): boolean {
  const m = EXPLORE.edgeMargin;
  for (const [ox, oy] of [[-m, -m], [m, -m], [-m, m], [m, m]] as const) {
    const b = roofUnder(c, x + ox, y + oy);
    if (b < 0) return false;
    if (b !== d.roof && c.buildings[b]!.floors !== floors) return false;
  }
  return true;
}

export function settleLevel(g: Game, d: ExploreData): void {
  const c = cache(g);
  if (d.act) return;
  if (d.level > 0 && (!c.open || g.area.id !== c.open.id || roofUnder(c, g.player.x, g.player.y) < 0)) {
    d.level = 0;
    d.roof = -1;
    applyLevel(g, d);
  }
}

export { DIRS };
const round = (v: number) => Math.round(v * 100) / 100;
