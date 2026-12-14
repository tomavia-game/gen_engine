/**
 * Ambient enemies: districts keep a few of their enemy mix around the player, by day and
 * by night (Region.enemies[].when). They appear in the ring AMBIENT.ringMin..ringMax
 * around the player, only where `hostileSpawnOk` allows (never on screen, never near
 * the player, never in safe places, never in light after dark, never during respawn
 * grace), and stop before OPEN.maxEntities. Day-only enemies leave at dusk and night-only
 * ones at dawn, once off screen; all leave beyond OPEN.despawnRadius.
 *
 * Caps: day and "any" enemies up to OPEN.ambientEnemies[district difficulty];
 * night-only enemies up to CLOCK.nightCap[spec.open.clock.nights].
 */
import { AMBIENT, CLOCK, OPEN, districtAt } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { core } from "./data";
import { hostileSpawnOk, onScreen, reach, ringPoint, walkable } from "./safety";
import { room, scaleToDistrict } from "./stream";

type When = "day" | "night" | "any";

/** Is this an ambient enemy, and of which kind? */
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
  // Kinds a running stage asks the player to defeat come first, and one more of them may come when the caps
  // are full of others and none of them is around: a "Defeat 3 Rock Snappers" stage whose foes live only in
  // this mix must not wait on the draw (a stored game's hunt took five minutes of standing in their district).
  const hunt = huntedKinds(g);
  let missing = hunt.size > 0 && !(g.d.state.entities as Entity[]).some((e) => e.alive && !e.gone && hunt.has(e.ref) && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= D2);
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
    // One of the hunted kind is around now: the rest of the tick keeps to the caps (review m2: every try sent
    // another over them).
    if (hunt.has(def.id)) missing = false;
    if (kind === "night") nNight++;
    else nDay++;
  }
}

/** Enemy kinds (not bosses) that the current stage of an active quest asks the player to defeat. */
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
