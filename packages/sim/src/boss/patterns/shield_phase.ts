/**
 * shield_phase: a circle telegraph around the boss, then a shockwave burst
 * and a shield: the boss becomes invulnerable (and shows Flag.Shielded)
 * while its pylons, or its minions when the attack names one, live. The
 * boss keeps attacking meanwhile. The shield always ends: when every pylon
 * or minion is destroyed, on a phase change or fight reset, or after
 * SHIELD_MAX seconds (leftover pylons crumble).
 *
 * The shield is maintained by `shieldTick`, which runs every tick the boss
 * is idle or attacking (see boss/hooks.ts).
 */
import { Flag } from "@gen/spec";
import { setFlag, Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossPatternModule } from "../registry";
import { halt, strike, tellReady } from "../../ai/helpers";
import { liveIds, mainTell, spotFree } from "../../ai/kit";
import { spawnObject, OBJECT_IMPLS } from "../../objects";
import { atkDamage, minionCount, spawnMinion } from "../helpers";
import { arenaFloor, arenaOf, bcy, endAll, tellMany } from "../kit";
import { minionSpots, validMinion } from "./summon";
import { FAIR } from "@gen/spec";

export const SHIELD_MAX = 15;
export const burstR = (b: Entity) => b.w * 0.5 + 2.2;

/** Is a shield up right now? */
export const shieldUp = (b: Entity) => !!b.boss?.shield;

function dropShield(g: Game, b: Entity, crumble: boolean): void {
  const s = b.boss!.shield;
  if (!s) return;
  if (crumble) {
    for (const id of s.ids as number[]) {
      const x = g.get(id);
      if (x && x.kind === "object") g.remove(x);
    }
  }
  b.boss!.shield = null;
  setFlag(b, Flag.Shielded, false);
  g.d.guideDirty = true;
  const st = b.boss!.st;
  if (st === "idle" || st === "attack") b.boss!.invuln = false;
  g.emit({ t: "flash", color: "#ffffff" });
}

/** Keep the shield's invulnerability in step with its pylons or minions. */
export function shieldTick(b: Entity, g: Game): void {
  const bb = b.boss;
  if (!bb?.shield) return;
  const s = bb.shield;
  s.t += g.dt;
  if (bb.st === "dormant" || bb.st === "dead" || bb.phase !== s.phase) return dropShield(g, b, true);
  if (s.t >= SHIELD_MAX) return dropShield(g, b, true);
  if (liveIds(g, s.ids) === 0) return dropShield(g, b, false);
  bb.invuln = true;
  setFlag(b, Flag.Shielded, true);
}

/**
 * Top view: the nearest cell centre at most 4 tiles from (x, y), inside the arena, that is free
 * and in a clear line of fire from the player (rings outward, so deterministic). A pylon inside a
 * pillar or behind one cannot be shot and would hold the shield for its whole time.
 */
function freeNear(g: Game, a: { x: number; y: number; w: number; h: number }, x: number, y: number): [number, number] {
  const p = g.player;
  const ok = (px: number, py: number, sight: boolean) => spotFree(g, px, py, 0.9, 0.9, 0) && (!sight || g.grid.los(p.x, p.y, px, py, 1 | 2 | 4));
  for (const sight of [true, false]) {
    if (ok(x, y, sight)) return [x, y];
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    for (let r = 1; r <= 4; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const px = cx + dx + 0.5;
          const py = cy + dy + 0.5;
          if (px < a.x + 1 || px > a.x + a.w - 1 || py < a.y + 1 || py > a.y + a.h - 1) continue;
          if (ok(px, py, sight)) return [px, py];
        }
  }
  return [x, y];
}

/** Side view: x nudged sideways (half tiles, nearest first) until a pylon standing on the floor there fits. */
function sideSpot(b: Entity, g: Game, a: { x: number; w: number }, x: number): [number, number] {
  for (let k = 0; k <= 16; k++) {
    const nx = x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5;
    if (nx < a.x + 1 || nx > a.x + a.w - 1) continue;
    const ny = arenaFloor(b, g, nx);
    if (spotFree(g, nx, ny, 0.9, 0.9, 0)) return [nx, ny];
  }
  return [x, arenaFloor(b, g, x)];
}

function placePylons(b: Entity, g: Game, n: number, hp: number): number[] {
  const a = arenaOf(b, g);
  const ids: number[] = [];
  for (let k = 0; k < n; k++) {
    let x: number;
    let y: number;
    if (g.side) {
      // Spread across the arena floor, away from the boss's own spot.
      x = a.x + (a.w * (k + 1)) / (n + 1);
      if (Math.abs(x - b.x) < b.w) x += x < a.x + a.w / 2 ? b.w * 1.2 : -b.w * 1.2;
      [x, y] = sideSpot(b, g, a, x);
    } else {
      const ang = (k / n) * Math.PI * 2 + Math.PI / 4;
      const r = Math.min(a.w, a.h) * 0.35;
      x = a.x + a.w / 2 + Math.cos(ang) * r;
      y = a.y + a.h / 2 + Math.sin(ang) * r;
      // A pylon inside a pillar cannot be shot (walls stop shots) and would keep the shield up
      // for its whole time: step to the nearest free cell in the arena.
      [x, y] = freeNear(g, a, x, y);
    }
    const e = spawnObject(g, { uid: "", kind: "object", ref: "pylon", objectType: "pylon", x, y });
    if (!e || !e.obj) continue;
    e.obj.hostile = true;
    e.obj.hp = hp;
    OBJECT_IMPLS.pylon!.init(g, e);
    e.team = Team.Hostile;
    e.ai.boss = b.id;
    ids.push(e.id);
  }
  return ids;
}

export const shield_phase: BossPatternModule = {
  canStart(b) {
    return !shieldUp(b);
  },
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = {};
    tellMany(g, b, atk, [["circle", b.x, bcy(g, b), burstR(b), 0, 0]]);
    b.anim = "cast";
  },
  update(b, atk, g) {
    halt(b, g);
    const tg = mainTell(b);
    if (tg && !tellReady(tg)) return false;
    endAll(b, 0.15);
    strike(b, g, "circle", b.x, bcy(g, b), burstR(b), 0, 0, atkDamage(g, b, atk));
    g.shake(0.3);
    g.emit({ t: "attack", id: b.id, weapon: b.ref, kind: "shield", x: b.x, y: bcy(g, b), dir: 0, combo: 0 });
    const n = 2 + (atk.power >= 4 ? 1 : 0);
    let ids: number[] = [];
    if (validMinion(g, atk.minion)) {
      const room = Math.min(n, FAIR.maxMinions - minionCount(g, b));
      for (const [x, y] of minionSpots(b, g, atk.minion, room)) {
        const m = spawnMinion(g, b, atk.minion, x!, y!);
        if (m) {
          m.ai.aggro = Math.max(m.ai.aggro, 30);
          ids.push(m.id);
        }
      }
    }
    if (!ids.length) ids = placePylons(b, g, n, 20 + 10 * atk.power);
    if (ids.length) {
      b.boss!.shield = { ids, t: 0, phase: b.boss!.phase };
      // The guide says what breaks the shield while it is up (guide/index.ts, #136).
      g.d.guideDirty = true;
      shieldTick(b, g);
    }
    return true;
  },
};
