import { AMBIENT, CLOCK, OPEN, districtAt } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { core } from "./data";
import { hostileSpawnOk, onScreen, reach, ringPoint, walkable } from "./safety";
import { room, scaleToDistrict } from "./stream";

type When = "day" | "night" | "any";

export const ambientKind = (e: Entity): When | "" => (e.ai.owAmb as When | undefined) ?? "";

export function tickAmbient(g: Game): void {
  const a = g.area;
  if (!a.open) return;
  const c = core(g);
  if (--c.ambientT > 0) return;
  c.ambientT = OPEN.ambientEvery;

  const p = g.player;
  const night = c.phase === "night";
  const D2 = reach(g, OPEN.despawnRadius) ** 2;
  let nDay = 0;
  let nNight = 0;
  for (const e of g.d.state.entities as Entity[]) {
    const k = ambientKind(e);
    if (!k || e.gone || !e.alive) continue;
    const far = (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > D2;
    const outOfTime = (k === "night" && !night) || (k === "day" && night);
    if (far || (outOfTime && !onScreen(g, e.x, e.y))) {
      g.remove(e);
      continue;
    }
    if (k === "night") nNight++;
    else nDay++;
  }
  if (!p.alive || g.d.state.mode !== "playing") return;

  const here = g.spec.regions.find((r) => r.id === districtAt(a, p.x, p.y));
  const dayCap = OPEN.ambientEnemies[Math.max(0, Math.min(10, here?.difficulty ?? 0))] ?? 0;
  const nightCap = night ? CLOCK.nightCap[Math.max(0, Math.min(5, g.spec.open?.clock.nights ?? 0))] ?? 0 : 0;
  const hunt = huntedKinds(g);
  const missing = hunt.size > 0 && !(g.d.state.entities as Entity[]).some((e) => e.alive && !e.gone && hunt.has(e.ref) && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= D2);
  if (nDay >= dayCap && nNight >= nightCap && !missing) return;

  for (let i = 0; i < OPEN.ambientTries; i++) {
    if (room(g) <= 0) return;
    const pt = ringPoint(g, reach(g, AMBIENT.ringMin), reach(g, AMBIENT.ringMax));
    const region = g.spec.regions.find((r) => r.id === districtAt(a, pt.x, pt.y));
    if (!region || region.district?.safe) continue;
    const wantNight = nNight < nightCap;
    const wantDay = nDay < dayCap;
    const pool = region.enemies.filter((m) => {
      const w = m.when ?? "any";
      return w === "night" ? wantNight : (w === "any" || (w === "day" && !night)) && wantDay;
    });
    const wanted = hunt.size ? region.enemies.filter((m) => hunt.has(m.enemy) && ((m.when ?? "any") === "any" || ((m.when === "night") === night))) : [];
    if (!pool.length && !(missing && wanted.length)) continue;
    const first = wanted.filter((m) => missing || pool.includes(m));
    const pick = weighted(g, first.length ? first : pool);
    const def = g.spec.enemies.find((x) => x.id === pick.enemy);
    if (!def) continue;
    if (!walkable(g, pt.x, pt.y, def.flying) || !hostileSpawnOk(g, pt.x, pt.y)) continue;
    const e = spawnEnemy(g, def.id, Math.floor(pt.x) + 0.5, Math.floor(pt.y) + 0.5, true);
    if (!e) continue;
    scaleToDistrict(g, e);
    const kind: When = (pick.when ?? "any") as When;
    e.ai.owAmb = kind;
    if (kind === "night") nNight++;
    else nDay++;
  }
}

function huntedKinds(g: Game): Set<string> {
  const out = new Set<string>();
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const o = g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective;
    if (o?.type === "defeat" && o.ref && g.spec.enemies.some((e) => e.id === o.ref)) out.add(o.ref);
  }
  return out;
}

function weighted<T extends { weight: number }>(g: Game, list: T[]): T {
  let total = 0;
  for (const m of list) total += m.weight;
  let r = g.rand() * total;
  for (const m of list) {
    r -= m.weight;
    if (r <= 0) return m;
  }
  return list[list.length - 1]!;
}
