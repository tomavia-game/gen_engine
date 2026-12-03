/**
 * Animals (spec.creatures, entity kind "creature", ref = creature id).
 *
 * Wild animals are kept alive in a ring around the player by abundance where their
 * regions allow (every district without streets when none are named), at most
 * CREATURES.max at once, and always appear and leave out of sight. Night-only ones come
 * at night and leave at dawn. Prey notices the player within CREATURES.fleeRange and
 * runs (CREATURES.fleeSpeed of the player's speed) for a few seconds, then rests; herd
 * animals, pets and steeds graze and only run when hurt. Every animal can be brought
 * down with the player's weapons and gives its drops. They are not enemies: Team
 * Neutral, no contact damage, no aggro, never in a boss bar.
 *
 * Tame animals (tame.ts) use the same entity kind with the Tame flag: pets follow and
 * bite hostiles (flag Ally, never hit by the player), herd animals stay near where they
 * were tamed.
 *
 * e.ai: wild 1 (spawned by this file) or tame 1 (its record has the entity's uid); st graze | flee | rest | follow;
 * t, gx, gy: the grazing walk; fleeT, restT; fed: feeds toward taming; stuck.
 */
import { CREATURES, ENEMY_HP, Flag, OPEN, districtAt, type Creature } from "@gen/spec";
import { FEEL } from "../../feel";
import { setAnim, setFlag, Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { giveItem } from "../../logic/items";
import { angDiff } from "../../math";
import { moveBody } from "../../world/collide";
import { MASK } from "../../world/grid";
import { core, onScreen, reach, ringPoint, room, spawnOk, walkable } from "../core";
import { hasSurvival, sv } from "../survival/data";
import { creatureDef, indexCreatures, wd, wildSpec } from "./data";

/** District styles with streets: animals named for no region keep out of them. */
const STREET_STYLES: ReadonlySet<string> = new Set(["downtown", "residential", "industrial", "harbor", "oldtown"]);

const t5 = (arr: readonly number[], tier: number) => arr[Math.max(0, Math.min(arr.length - 1, Math.round(tier) - 1))]!;

/** Body size in tiles by kind. */
const SIZE: Record<string, number> = { prey: 0.7, herd: 0.95, pet: 0.6, steed: 1.1, fish: 0.5 };

/** May this animal live in this region? */
export function livesIn(g: Game, c: Creature, region: string): boolean {
  if (!region) return false;
  if (c.regions.length) return c.regions.includes(region);
  const r = g.spec.regions.find((x) => x.id === region);
  return !!r && r.layout === "top_open" && !STREET_STYLES.has(r.district?.style ?? "wilds") && !r.district?.safe;
}

export function creatureHp(c: Creature): number {
  return Math.max(1, Math.round(t5(ENEMY_HP, c.hp) * CREATURES.hpMul));
}

/** Make a creature entity (wild unless the caller marks it tame). */
export function makeCreature(g: Game, c: Creature, x: number, y: number, uid: string): Entity {
  const s = SIZE[c.kind] ?? 0.8;
  const e = g.newEntity("creature", c.id, x, y, s, s * 0.8);
  e.uid = uid;
  e.team = Team.Neutral;
  e.hp = e.maxHp = creatureHp(c);
  e.mask = MASK.walker;
  e.scale = c.look.scale ?? 1;
  e.dir = g.rand() * Math.PI * 2;
  e.ai = { wild: 1, st: "graze", t: 0, gx: 0, gy: 0, fleeT: 0, restT: 0, fed: 0, stuck: 0 };
  return e;
}

/* ------------------------------------------------------------ spawning */

/** World hook, every CREATURES.every ticks: despawn far and out-of-time animals, spawn up to abundance. */
export function tickSpawner(g: Game): void {
  const a = g.area;
  if (!a.open) return;
  const w = wildSpec(g.spec);
  if (!w.land.length) return;
  const d = wd(g);
  if (--d.spawnT > 0) return;
  d.spawnT = CREATURES.every;
  const p = g.player;
  const night = core(g).phase === "night";
  const D2 = reach(g, OPEN.despawnRadius) ** 2;
  const count: Record<string, number> = {};
  let total = 0;
  for (const e of indexCreatures(g)) {
    if (!e.ai.wild) {
      total++;
      continue;
    }
    const c = creatureDef(g, e.ref);
    const far = (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > D2;
    const outOfTime = !!c?.night && !night;
    if (!c || far || (outOfTime && !onScreen(g, e.x, e.y))) {
      g.remove(e);
      continue;
    }
    count[c.id] = (count[c.id] ?? 0) + 1;
    total++;
  }
  if (!p.alive || g.d.state.mode !== "playing") return;
  for (const c of w.land) {
    if (c.night && !night) continue;
    if ((count[c.id] ?? 0) >= t5(CREATURES.around, c.abundance)) continue;
    if (total >= CREATURES.max || room(g) <= 0) return;
    // A few tries per kind and pass: animals fill in gradually, never in sight.
    for (let i = 0; i < 4; i++) {
      const pt = ringPoint(g, reach(g, CREATURES.ringMin), reach(g, CREATURES.ringMax));
      if (!livesIn(g, c, districtAt(a, pt.x, pt.y))) continue;
      const x = Math.floor(pt.x) + 0.5;
      const y = Math.floor(pt.y) + 0.5;
      if (!walkable(g, x, y) || !spawnOk(g, x, y)) continue;
      makeCreature(g, c, x, y, `wild:${++d.wildN}`);
      count[c.id] = (count[c.id] ?? 0) + 1;
      total++;
      break;
    }
  }
}

/* --------------------------------------------------------------- moving */

/** Move toward (tx, ty) direction at speed; knockback from a hit decays first. Returns true when it moved. */
export function steer(g: Game, e: Entity, tx: number, ty: number, speed: number): boolean {
  const dt = g.dt;
  const len = Math.sqrt(tx * tx + ty * ty);
  const kb = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
  if (kb > speed + 0.5) {
    e.vx *= Math.max(0, 1 - 8 * dt);
    e.vy *= Math.max(0, 1 - 8 * dt);
  } else if (len > 1e-6 && speed > 0) {
    e.vx = (tx / len) * speed;
    e.vy = (ty / len) * speed;
  } else e.vx = e.vy = 0;
  const bx = e.x;
  const by = e.y;
  e.hits = moveBody(g.grid, null, e, e.vx * dt, e.vy * dt);
  const moved = Math.abs(e.x - bx) + Math.abs(e.y - by);
  if (len > 1e-6 && speed > 0 && moved < speed * dt * 0.2) e.ai.stuck = (e.ai.stuck ?? 0) + dt;
  else e.ai.stuck = 0;
  if (Math.abs(e.vx) > 0.1 || Math.abs(e.vy) > 0.1) {
    e.dir = Math.atan2(e.vy, e.vx);
    e.facing = e.vx < 0 ? -1 : 1;
    setAnim(e, speed > CREATURES.wander + 0.5 ? "dash" : "move");
    return true;
  }
  setAnim(e, "idle");
  return false;
}

/** Wander slowly around: walk a little, stop, pick another spot. Stays within `roam` of (hx, hy) when given. */
export function graze(g: Game, e: Entity, home?: { x: number; y: number; r: number }): void {
  const ai = e.ai;
  ai.t -= g.dt;
  if (ai.t <= 0 || ai.stuck > 0.8) {
    ai.t = 2 + g.rand() * 3;
    ai.stuck = 0;
    if (g.rand() < 0.4) {
      ai.gx = 0;
      ai.gy = 0;
    } else {
      const ang = g.rand() * Math.PI * 2;
      ai.gx = Math.cos(ang);
      ai.gy = Math.sin(ang);
      if (home) {
        const hx = home.x - e.x;
        const hy = home.y - e.y;
        if (hx * hx + hy * hy > home.r * home.r) (ai.gx = hx), (ai.gy = hy);
      }
    }
  }
  steer(g, e, ai.gx, ai.gy, CREATURES.wander);
}

/** Entity hook for wild animals. */
export function updateWild(g: Game, e: Entity): void {
  if (g.dt <= 0 || !e.alive) return;
  const c = creatureDef(g, e.ref);
  if (!c) return;
  const ai = e.ai;
  const p = g.player;
  const dx = e.x - p.x;
  const dy = e.y - p.y;
  const d2 = dx * dx + dy * dy;
  if (ai.restT > 0) ai.restT -= g.dt;
  if (ai.st === "flee") {
    ai.fleeT -= g.dt;
    steer(g, e, dx, dy, CREATURES.fleeSpeed * g.moveSpeed);
    if (ai.fleeT <= 0) {
      ai.st = "graze";
      ai.restT = c.kind === "prey" ? CREATURES.rest : 0;
    }
    return;
  }
  // Prey runs from a player who comes close (not while resting after a run).
  if (c.kind === "prey" && ai.restT <= 0 && p.alive && d2 < CREATURES.fleeRange ** 2) {
    flee(e);
    return;
  }
  // An animal being fed (or about to be) waits for the player.
  if (ai.fed > 0 && d2 < 4 * 4) {
    e.dir = Math.atan2(-dy, -dx);
    steer(g, e, 0, 0, 0);
    return;
  }
  graze(g, e);
}

export function flee(e: Entity): void {
  e.ai.st = "flee";
  e.ai.fleeT = CREATURES.fleeTime;
}

/* -------------------------------------------------------------- hunting */

/** World hook: the player's melee swing and shots hit animals (not tame ones). */
export function tickHunting(g: Game): void {
  const live = indexCreatures(g);
  if (!live.length) return;
  const p = g.player;
  const sw = g.d.pl.swing;
  if (sw && sw.t <= sw.dur * FEEL.swingActive) {
    for (const e of live) {
      if (e.ai.tame || sw.hits.includes(e.id)) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const tr = Math.max(e.w, e.h) * 0.5;
      if (!inSwing(sw.shape, sw.dir, sw.reach, sw.w, dx, dy, d, tr)) continue;
      sw.hits.push(e.id);
      const m = d || 1;
      hurtCreature(g, e, sw.dmg, dx / m, dy / m, sw.kb);
    }
  }
  for (const s of g.d.state.entities as Entity[]) {
    if (s.kind !== "projectile" || !s.alive || s.gone || !s.proj || s.proj.team !== Team.Player) continue;
    for (const e of live) {
      if (!e.alive || e.ai.tame || s.proj.hits.includes(e.id)) continue;
      const half = Math.max(e.w, e.h) / 2;
      if (Math.abs(e.x - s.x) > half + s.proj.r || Math.abs(e.y - s.y) > half + s.proj.r) continue;
      s.proj.hits.push(e.id);
      const m = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
      hurtCreature(g, e, s.proj.dmg, s.vx / m, s.vy / m, 3);
      if (s.proj.pierce > 0) s.proj.pierce--;
      else {
        g.remove(s);
        break;
      }
    }
  }
}

function inSwing(shape: string, dir: number, reachT: number, half: number, dx: number, dy: number, d: number, tr: number): boolean {
  if (d > reachT + tr + 0.3) return false;
  if (d < tr + 0.3 || shape === "circle") return true;
  if (shape === "line") {
    const c = Math.cos(dir);
    const s = Math.sin(dir);
    const along = dx * c + dy * s;
    return along >= -tr && Math.abs(-dx * s + dy * c) <= half + tr;
  }
  return Math.abs(angDiff(Math.atan2(dy, dx), dir)) <= half + Math.atan2(tr, d);
}

/** Damage an animal; at 0 it falls and gives its drops. Tame animals are never hurt. */
export function hurtCreature(g: Game, e: Entity, amount: number, dirX: number, dirY: number, kb = 3): void {
  if (!e.alive || e.gone || e.ai.tame) return;
  const dmg = Math.max(1, Math.round(amount));
  e.hp -= dmg;
  e.hurtT = 0;
  const killed = e.hp <= 0;
  g.emit({ t: "hit", target: e.id, source: g.player.id, dmg, x: e.x, y: e.y, crit: false, element: "none", killed });
  e.vx = dirX * Math.min(8, 2 + kb);
  e.vy = dirY * Math.min(8, 2 + kb);
  e.ai.fed = 0;
  if (killed) bringDown(g, e);
  else flee(e);
}

/** An animal brought down: drops into the inventory (flying from where it fell), counters, the death event. */
export function bringDown(g: Game, e: Entity): void {
  const c = creatureDef(g, e.ref);
  e.alive = false;
  setAnim(e, "dead");
  g.emit({ t: "death", id: e.id, kind: "creature", ref: e.ref, x: e.x, y: e.y });
  g.remove(e);
  if (!c) return;
  const d = wd(g);
  d.hunted[c.id] = (d.hunted[c.id] ?? 0) + 1;
  g.d.killsBy[c.id] = (g.d.killsBy[c.id] ?? 0) + 1;
  giveDrops(g, c, { x: e.x, y: e.y });
}

/** Give a creature's drops (hunted or caught); they count as gathered for gather objectives. */
export function giveDrops(g: Game, c: Creature, at: { x: number; y: number }): void {
  for (const dr of c.drops) {
    giveItem(g, dr.item, dr.n, at);
    if (hasSurvival(g)) {
      const s = sv(g);
      s.got[dr.item] = (s.got[dr.item] ?? 0) + dr.n;
    }
  }
}

/** Animals in reach of the player, nearest first. */
export function creaturesNear(g: Game, r: number, filter?: (e: Entity, c: Creature) => boolean): Entity[] {
  const p = g.player;
  const out: { e: Entity; d: number }[] = [];
  for (const e of indexCreatures(g)) {
    const c = creatureDef(g, e.ref);
    if (!c) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d <= r * r && (!filter || filter(e, c))) out.push({ e, d });
  }
  out.sort((a, b) => a.d - b.d || a.e.id - b.e.id);
  return out.map((x) => x.e);
}

export function markTame(e: Entity, pet: boolean): void {
  e.ai.tame = 1;
  delete e.ai.wild;
  setFlag(e, Flag.Tame, true);
  setFlag(e, Flag.Ally, pet);
}
