import { GEN_SIEGE, SIM_DEFEND, districtAt, type Objective } from "@gen/spec";
import type { QuestData } from "../data";
import type { Entity } from "../entity";
import { Team } from "../entity";
import type { Game } from "../game";
import { spawnEnemy, regionDifficulty } from "../spawn";
import { findSpot } from "./index";
import { hostileClear, hostileSpawnOk, ringPoint, walkable } from "../open/core/safety";
import { joinWave } from "./waves";
import { waveRoster } from "./roster";
import { capitalize, definite } from "../guide/words";

export const DEFEND = {
  threat: 10,
  guard: 12,
  first: 1.5,
  gap: 3,
  most: 6,
  grace: 2,
  waveQuiet: 8,
  coming: 60,
  walkIn: 25,
  openTries: 24,
  openRing: 12,
} as const;

export function defendTarget(g: Game, o: Objective): Entity | undefined {
  return (g.d.state.entities as Entity[]).find((e) => e.kind === "object" && (e.ref === o.ref || e.uid === o.ref));
}

export function underAttack(g: Game, t: Entity): boolean {
  const r2 = DEFEND.threat * DEFEND.threat;
  for (const e of g.d.state.entities as Entity[]) {
    if (!e.alive || e.team !== Team.Hostile || (e.kind !== "enemy" && e.kind !== "boss")) continue;
    if ((e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= r2) return true;
  }
  return false;
}

const comingFor = (g: Game, t: Entity): boolean =>
  !!g.area.open && (g.d.state.entities as Entity[]).some((e) => e.alive && !e.gone && e.ai.siege && g.d.playTime < e.ai.siege && (e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= DEFEND.coming * DEFEND.coming);

export function tickDefend(g: Game, q: QuestData, o: Objective): void {
  const t = defendTarget(g, o);
  if (!t || !t.alive) return;
  if (underAttack(g, t) || comingFor(g, t)) {
    q.timer += g.dt;
    q.assault = DEFEND.gap;
    return;
  }
  if (!g.spec.enemies.length) {
    q.timer += g.dt;
    return;
  }
  const p = g.player;
  if (!p.alive || (p.x - t.x) ** 2 + (p.y - t.y) ** 2 > DEFEND.guard * DEFEND.guard) return;
  const waving = !!g.d.wave?.active && g.d.wave.region === g.area.regionId;
  if (waving && (g.spec.meta.sim ?? 1) < SIM_DEFEND) return;
  q.assault = (q.assault ?? DEFEND.first) - g.dt;
  if (q.assault > (waving ? DEFEND.gap - DEFEND.waveQuiet : 0)) return;
  q.assault = DEFEND.gap;
  if (g.area.open) sendFromAfar(g, t);
  else sendAttackers(g, t);
}

function attackers(g: Game, at: string): string[] {
  const region = g.spec.regions.find((r) => r.id === at);
  const pool = region ? waveRoster(g.spec, region, 1).map((e) => e.id) : [];
  if (!pool.length) {
    const weakest = [...g.spec.enemies].sort((a, z) => a.toughness - z.toughness)[0];
    if (weakest) pool.push(weakest.id);
  }
  return pool;
}

function sendFromAfar(g: Game, t: Entity): void {
  const pool = attackers(g, districtAt(g.area, t.x, t.y));
  if (!pool.length) return;
  const n = Math.min(DEFEND.most, 2 + Math.floor(regionDifficulty(g) / 3));
  const from = hostileClear(g) + 1;
  let sent = 0;
  for (let i = 0; i < DEFEND.openTries && sent < n; i++) {
    const ref = pool[Math.floor(g.rand() * pool.length)]!;
    const def = g.spec.enemies.find((e) => e.id === ref);
    const at = ringPoint(g, from, from + DEFEND.openRing);
    if (!walkable(g, at.x, at.y, def?.flying) || !hostileSpawnOk(g, at.x, at.y)) continue;
    const e = spawnEnemy(g, ref, Math.floor(at.x) + 0.5, Math.floor(at.y) + 0.5, true);
    if (!e) continue;
    joinWave(g, e);
    e.ai.siege = g.d.playTime + DEFEND.walkIn;
    sent++;
  }
}

function sendAttackers(g: Game, t: Entity): void {
  const pool = attackers(g, g.area.regionId);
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
  g.emit({ t: "toast", text: `${name} was destroyed. Defend it again.` });
  g.d.guideDirty = true;
  return true;
}

const siegeCache = new WeakMap<Game, { tick: number; targets: Entity[] }>();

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

export type SiegeHook = (g: Game, e: Entity) => { x: number; y: number } | null | undefined;
export const SIEGE_HOOKS: SiegeHook[] = [];

export function siegeTarget(g: Game, e: Entity): { x: number; y: number } | undefined {
  for (const hook of SIEGE_HOOKS) {
    const t = hook(g, e);
    if (t !== undefined) return t ?? undefined;
  }
  if ((g.spec.meta.gen ?? 1) < GEN_SIEGE) return undefined;
  const targets = defendTargets(g);
  if (!targets.length) return undefined;
  const p = g.player;
  const d2 = (x: number, y: number) => (x - e.x) * (x - e.x) + (y - e.y) * (y - e.y);
  let best: Entity | undefined;
  let bd = p.alive ? d2(p.x, p.y) : Infinity;
  const sturdy = (g.spec.meta.sim ?? 1) >= SIM_DEFEND;
  for (const t of targets) {
    const guarded = p.alive && (p.x - t.x) ** 2 + (p.y - t.y) ** 2 <= DEFEND.threat * DEFEND.threat;
    if (guarded) {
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
