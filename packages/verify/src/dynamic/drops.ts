import type { Area, Enemy, GameSpec, Region, Spawn } from "@gen/spec";
import { waveAllows, waveRoster } from "@gen/sim/logic/roster";
import { SWARM_GROUP } from "@gen/sim/ai/archetypes/swarm";

export interface Drop {
  item: string;
  most: number;
  usual: number;
  from: string;
}

const SPLIT_GENERATIONS = 2;

function kills(spec: GameSpec, ref: string, placed: boolean, copies: number, out: Map<string, number>, gen = 0): void {
  const def = spec.enemies.find((e) => e.id === ref);
  if (!def || out.get(ref) === Infinity) return;
  const tough = def.toughness;
  const n = copies * (placed && def.archetype === "swarm" ? SWARM_GROUP + (tough >= 3 ? 1 : 0) : 1);
  out.set(ref, (out.get(ref) ?? 0) + n);
  const minion = def.minion && def.minion !== ref && spec.enemies.some((e) => e.id === def.minion) ? def.minion : "";
  if (def.archetype === "spawner" && minion) kills(spec, minion, false, Infinity, out);
  if (def.archetype === "splitter" && gen < SPLIT_GENERATIONS) {
    const parts = n * (tough >= 4 ? 3 : 2);
    if (minion) kills(spec, minion, false, parts, out, gen + 1);
    else if (gen === 0) out.set(ref, out.get(ref)! + parts);
  }
  for (const step of stepsOf(spec, def)) {
    if (step.do !== "spawn_minion") continue;
    const born = step.ref || def.minion;
    if (born && born !== ref) kills(spec, born, false, Infinity, out);
  }
}

const stepsOf = (spec: GameSpec, def: Enemy) => (spec.behaviors.find((b) => b.id === def.behavior)?.states ?? []).flatMap((s) => [...s.enter, ...s.tick]);

export function enemyDrops(spec: GameSpec, ref: string, copies: number, placed: boolean): Drop[] {
  const all = new Map<string, number>();
  kills(spec, ref, placed, copies, all);
  const out: Drop[] = [];
  for (const [id, n] of all) {
    const def = spec.enemies.find((e) => e.id === id)!;
    for (const d of def.drops) if (d.chance > 0) out.push({ item: d.item, most: n, usual: n * Math.min(1, d.chance), from: `${id} drops` });
    for (const step of stepsOf(spec, def)) if (step.do === "give_item" && step.ref) out.push({ item: step.ref, most: Infinity, usual: Infinity, from: id });
  }
  return out;
}

const waveOf = (s: Spawn) => Number(/^w(\d+)_/.exec(s.uid)?.[1] ?? 0);

export function spawnedAs(spec: GameSpec, region: Region | undefined, area: Area, s: Spawn): string {
  const n = s.dormant ? waveOf(s) : 0;
  const def = spec.enemies.find((e) => e.id === s.ref);
  if (!n || !region?.waves || !def) return s.ref;
  const roster = waveRoster(spec, region, n);
  if (!roster.length || waveAllows(spec, region, n, def)) return s.ref;
  const i = area.spawns.filter((x) => x.dormant && x.kind === "enemy" && waveOf(x) === n).indexOf(s);
  return roster[(n + i) % roster.length]!.id;
}

export function unlistedWaves(spec: GameSpec, region: Region | undefined, area: Area): Drop[] {
  if (!region?.waves || !region.enemies.length) return [];
  const listed = new Set(area.spawns.filter((s) => s.dormant && s.kind === "enemy").map(waveOf));
  const out: Drop[] = [];
  for (let n = 1; n <= region.waves.count; n++) {
    if (listed.has(n)) continue;
    const size = Math.min(12, 2 + n + Math.floor(region.difficulty / 3));
    const allowed = new Set(waveRoster(spec, region, n).map((e) => e.id));
    const pool = region.enemies.filter((m) => allowed.has(m.enemy));
    const total = pool.reduce((a, m) => a + m.weight, 0);
    const best = new Map<string, Drop>();
    for (const m of pool) {
      for (const d of enemyDrops(spec, m.enemy, size, false)) {
        const was = best.get(d.item) ?? { item: d.item, most: 0, usual: 0, from: `${region.id} waves` };
        best.set(d.item, { ...was, most: Math.max(was.most, d.most), usual: was.usual + d.usual * (total > 0 ? m.weight / total : 0) });
      }
    }
    out.push(...best.values());
  }
  return out;
}

export function siegeDrops(spec: GameSpec, target: string): Drop[] {
  const region = spec.regions.find((r) => r.id === spec.objects.find((o) => o.id === target)?.region);
  const pool = region ? waveRoster(spec, region, 1) : [];
  if (!pool.length) pool.push(...[...spec.enemies].sort((a, z) => a.toughness - z.toughness).slice(0, 1));
  return pool.flatMap((e) => enemyDrops(spec, e.id, Infinity, false));
}
