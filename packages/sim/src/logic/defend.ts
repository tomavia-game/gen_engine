/**
 * Defend stages: protect an object for n seconds while enemies come at it.
 *
 * - Time counts only while the target is under attack: a live hostile enemy is within
 *   DEFEND.threat tiles of it. Standing by it with nothing around counts for nothing.
 * - While the player guards the target (within DEFEND.guard tiles) and nothing threatens it,
 *   attackers from the region's enemy mix arrive around it after a short break (waves
 *   running in the same place bring their own). They come for the player beside it, and
 *   hostile bodies touching a pylon wear it down (objects/index.ts).
 * - If the target would fall, the stage is lost and starts again: the target is restored, its
 *   timer goes back to zero and the toast says what to do (defendFalls, called by the pylon).
 */
import { GEN_SIEGE, SIM_DEFEND, type Objective } from "@gen/spec";
import type { QuestData } from "../data";
import type { Entity } from "../entity";
import { Team } from "../entity";
import type { Game } from "../game";
import { spawnEnemy, regionDifficulty } from "../spawn";
import { findSpot } from "./index";
import { joinWave } from "./waves";
import { waveRoster } from "./roster";
import { capitalize, definite } from "../guide/words";

export const DEFEND = {
  /** An enemy this close to the target (tiles) is attacking it. */
  threat: 10,
  /** The player this close to the target is guarding it, and attackers come. */
  guard: 12,
  /** Seconds before the first attackers, and between one group's end and the next. */
  first: 1.5,
  gap: 3,
  /** Attackers per group, at most. */
  most: 6,
  /** Seconds the restored target cannot be hurt after the stage starts again. */
  grace: 2,
  /**
   * From SIM_DEFEND: seconds without an attack while a wave runs here before attackers come anyway (a wave whose
   * last enemies cannot walk, a spawner nest, would otherwise leave the stage's clock standing for good).
   */
  waveQuiet: 8,
} as const;

/** The live target entity of a defend objective in the loaded area, if any. */
export function defendTarget(g: Game, o: Objective): Entity | undefined {
  return (g.d.state.entities as Entity[]).find((e) => e.kind === "object" && (e.ref === o.ref || e.uid === o.ref));
}

/** Is a live hostile enemy close enough to the target to be attacking it? */
export function underAttack(g: Game, t: Entity): boolean {
  const r2 = DEFEND.threat * DEFEND.threat;
  for (const e of g.d.state.entities as Entity[]) {
    if (!e.alive || e.team !== Team.Hostile || (e.kind !== "enemy" && e.kind !== "boss")) continue;
    if ((e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= r2) return true;
  }
  return false;
}

/** Per playing tick for an active defend stage. */
export function tickDefend(g: Game, q: QuestData, o: Objective): void {
  const t = defendTarget(g, o);
  if (!t || !t.alive) return;
  if (underAttack(g, t)) {
    q.timer += g.dt;
    q.assault = DEFEND.gap;
    return;
  }
  // Nothing in the spec can attack: there is nothing to hold out against (verify reports the stage).
  if (!g.spec.enemies.length) {
    q.timer += g.dt;
    return;
  }
  const p = g.player;
  if (!p.alive || (p.x - t.x) ** 2 + (p.y - t.y) ** 2 > DEFEND.guard * DEFEND.guard) return;
  // A wave running here is the attack; its enemies count once they reach the target. From SIM_DEFEND, a wave
  // that has not reached it for DEFEND.waveQuiet seconds is helped by attackers of the stage's own.
  const waving = !!g.d.wave?.active && g.d.wave.region === g.area.regionId;
  if (waving && (g.spec.meta.sim ?? 1) < SIM_DEFEND) return;
  q.assault = (q.assault ?? DEFEND.first) - g.dt;
  if (q.assault > (waving ? DEFEND.gap - DEFEND.waveQuiet : 0)) return;
  q.assault = DEFEND.gap;
  sendAttackers(g, t);
}

/** A group of attackers from the region mix (the weakest enemy in the spec when the region has none), around the target. */
function sendAttackers(g: Game, t: Entity): void {
  const region = g.spec.regions.find((r) => r.id === g.area.regionId);
  // The roster a first wave would allow: the region's easier enemies, nothing that outranges the player.
  const pool = region ? waveRoster(g.spec, region, 1).map((e) => e.id) : [];
  if (!pool.length) {
    const weakest = [...g.spec.enemies].sort((a, z) => a.toughness - z.toughness)[0];
    if (weakest) pool.push(weakest.id);
  }
  if (!pool.length) return;
  const n = Math.min(DEFEND.most, 2 + Math.floor(regionDifficulty(g) / 3));
  for (let i = 0; i < n; i++) {
    const ref = pool[Math.floor(g.rand() * pool.length)]!;
    const def = g.spec.enemies.find((e) => e.id === ref);
    const at = findSpot(g, t.x, t.y, 5, 9, def?.flying);
    const e = spawnEnemy(g, ref, at.x, at.y, true);
    if (!e) continue;
    e.room = g.roomOf(e.x, g.side ? e.y - 0.1 : e.y);
    joinWave(g, e);
  }
}

/**
 * The target of an active defend stage is about to fall. The stage is lost and starts again:
 * the target is whole, the time held goes back to zero, attackers on top of it are pushed off.
 * Returns false when no active defend stage protects this object (it breaks as usual).
 */
export function defendFalls(g: Game, t: Entity): boolean {
  let lost = false;
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const o = g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective;
    if (o?.type !== "defend" || !(t.ref === o.ref || t.uid === o.ref)) continue;
    q.timer = 0;
    q.progress = 0;
    lost = true;
  }
  if (!lost) return false;
  // Rules may make the fall final (a defend game's lose rule, issue #69); without one the stage starts again.
  // An invulnerable player (verify's injected checks, never play) does not lose the game to a fall either from
  // SIM_DEFEND: a boss-phase check that begins during a defend stage tests the boss, not the guard.
  const checking = g.d.pl.godMode && (g.spec.meta.sim ?? 1) >= SIM_DEFEND;
  if (!g.spec.open && !checking) g.signal("object_destroyed", t.ref, 0);
  if (g.d.state.mode === "lost" || g.d.state.mode === "won") return true;
  t.hp = t.maxHp;
  if (t.obj) t.obj.hurtT = g.d.playTime + DEFEND.grace;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "enemy" || !e.alive || Math.abs(e.x - t.x) > 3 || Math.abs(e.y - t.y) > 3) continue;
    e.x += e.x < t.x ? -3 : 3;
  }
  const name = capitalize(definite(g.spec.objects.find((x) => x.id === t.ref)?.name || "target"));
  g.emit({ t: "toast", text: `${name} fell. Defend it again: keep enemies off it until the time is up.` });
  g.d.guideDirty = true;
  return true;
}

const siegeCache = new WeakMap<Game, { tick: number; targets: Entity[] }>();

/** Live targets of the active defend stages in the loaded area, worked out once per tick. */
function defendTargets(g: Game): Entity[] {
  const hit = siegeCache.get(g);
  if (hit && hit.tick === g.d.state.tick) return hit.targets;
  const targets: Entity[] = [];
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const o = g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective;
    if (o?.type !== "defend") continue;
    const t = defendTarget(g, o);
    if (t?.alive && !targets.includes(t)) targets.push(t);
  }
  siegeCache.set(g, { tick: g.d.state.tick, targets });
  return targets;
}

/**
 * The defend target a wave or defend attacker goes for (issue #69): the nearest live target of an active
 * defend stage that the player is not guarding (farther than DEFEND.threat from it), when it is nearer to the
 * attacker than the player is. Distances only, no randomness.
 */
export function siegeTarget(g: Game, e: Entity): Entity | undefined {
  // From generator version GEN_SIEGE only: a stored game plays as the bots verified it (meta.gen absent = 1).
  if ((g.spec.meta.gen ?? 1) < GEN_SIEGE) return undefined;
  const targets = defendTargets(g);
  if (!targets.length) return undefined;
  const p = g.player;
  const d2 = (x: number, y: number) => (x - e.x) * (x - e.x) + (y - e.y) * (y - e.y);
  let best: Entity | undefined;
  let bd = p.alive ? d2(p.x, p.y) : Infinity;
  const sturdy = (g.spec.meta.sim ?? 1) >= SIM_DEFEND;
  for (const t of targets) {
    // A target the player stands guard over (within DEFEND.threat) is defended by the player: the attackers
    // come for the player there, as they always did; a target left alone is what they go for.
    const guarded = p.alive && (p.x - t.x) ** 2 + (p.y - t.y) ** 2 <= DEFEND.threat * DEFEND.threat;
    if (guarded) {
      // From SIM_DEFEND, an attacker still heads for a guarded target, whoever is nearer, until it sees the player
      // within DEFEND.threat: a wave idling across the field (a wave's long aggro needs sight) would leave the
      // stage's clock (time under attack) standing.
      if (!sturdy || (e.ai.see && e.ai.pdist <= DEFEND.threat)) continue;
      const d = d2(t.x, t.y);
      if (!best || d < bd || bd === d2(p.x, p.y)) { bd = d; best = t; }
      continue;
    }
    const d = d2(t.x, t.y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
