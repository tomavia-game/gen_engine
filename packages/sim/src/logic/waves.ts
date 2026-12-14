/**
 * Timed enemy waves for regions with a `waves` setting. Waves start when the
 * player enters the region's "waves" room (or the area, when there is none).
 * A wave ends when its enemies are dead; the next one arrives after a short
 * break, or when the wave's time runs out, whichever is first.
 */
import type { GameSpec, Region } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { memory, spawnFrom } from "../area";
import { spawnEnemy } from "../spawn";
import { findSpot } from "./index";
import { RANGED_ARCHETYPES, waveAllows, waveRoster } from "./roster";

const BREAK = 3;
const FIRST = 1.5;
/** Region lightings dark enough that a wave enemy carries its own small light, so it can be seen. */
const DIM = new Set(["night", "dark", "eerie"]);
const WAVE_LIGHT = 1.5;

/** Regions that run waves: a waves setting and enemies to fill them (updateWaves skips the rest). */
export function waveRegions(spec: GameSpec): Region[] {
  return spec.regions.filter((r) => !!r.waves && r.enemies.length > 0);
}

/** Is a wave running now, or does an area of a wave region still have its waves to come? */
/**
 * Waves still to come that the player can have reached: the wave running now, or an area with
 * waves the player has entered and not finished (before any wave area is reached: every wave). A survive stage is met once these have run
 * (logic/quests.ts): waves only in places the player has never been, such as a region whose door
 * opens when this very stage is done, cannot hold the stage forever (the twin-stick study game).
 */
export function reachedWavesRemain(g: Game): boolean {
  if (g.d.wave) return true;
  const regions = new Set(waveRegions(g.spec).map((r) => r.id));
  let reached = false;
  for (const id in g.world.areas) {
    if (!regions.has(g.world.areas[id]!.regionId)) continue;
    const mem = g.d.areas[id];
    if (!mem?.visited) continue;
    reached = true;
    if (!mem.objs.waves?.done) return true;
  }
  // Before the player has reached any wave area, the waves are all still to come.
  return !reached && wavesRemain(g);
}

export function wavesRemain(g: Game): boolean {
  if (g.d.wave) return true;
  const regions = new Set(waveRegions(g.spec).map((r) => r.id));
  for (const id in g.world.areas) {
    if (regions.has(g.world.areas[id]!.regionId) && !g.d.areas[id]?.objs.waves?.done) return true;
  }
  return false;
}

export function updateWaves(g: Game): void {
  const region = g.spec.regions.find((r) => r.id === g.area.regionId);
  const d = g.d;
  const s = d.state;
  if (!region?.waves || !region.enemies.length) {
    if (s.wave) s.wave = null;
    return;
  }
  const mem = memory(g, g.area.id);
  if (!d.wave || d.wave.region !== region.id) {
    if (mem.objs.waves?.done) return;
    const room = g.area.rooms.find((r) => r.beat === "waves");
    if (room && s.roomId !== room.id) return;
    d.wave = { n: 0, of: region.waves.count, t: FIRST, seconds: region.waves.seconds, spawned: [], active: false, region: region.id, by: {} };
  }
  const w = d.wave;
  w.t -= g.dt;
  if (w.active) {
    w.spawned = w.spawned.filter((id) => !!g.get(id)?.alive);
    // Each wave clears when its own enemies are down, whatever later waves are running (#137): the
    // cleared signal for wave N fires once, in wave order. Saves made before `by` clear as one.
    if (w.by) {
      for (const k of Object.keys(w.by).map(Number).sort((a, b) => a - b)) {
        const left = w.by[k]!.filter((id) => !!g.get(id)?.alive);
        if (left.length) { w.by[k] = left; continue; }
        delete w.by[k];
        waveCleared(g, w, k);
        if (!g.d.wave) return;
      }
    } else if (w.spawned.length === 0) waveCleared(g, w, w.n);
    if (w.spawned.length === 0) {
      if (w.n >= w.of) {
        (mem.objs.waves ??= {}).done = true;
        d.wave = null;
        s.wave = null;
        // A boss that comes after the last wave (a dormant boss spawn, #68) arrives now; its intro plays as it wakes.
        for (const sp of g.area.spawns) {
          if (!sp.dormant || sp.kind !== "boss" || mem.gone.includes(sp.uid) || mem.woke?.includes(sp.uid)) continue;
          // Never a second one: a held boss already in play (woken some other way) stays the only one.
          if ((g.d.state.entities as Entity[]).some((e) => e.alive && e.uid === sp.uid)) continue;
          spawnFrom(g, sp, true);
        }
        return;
      }
      w.active = false;
      w.t = BREAK;
    } else if (w.t <= 0 && w.n < w.of) startWave(g, w, region.enemies, region.difficulty);
  } else if (w.t <= 0) startWave(g, w, region.enemies, region.difficulty);
  if (!d.wave) return;
  const view = (s.wave ??= { n: 0, of: 0, remaining: 0, nextIn: 0 });
  view.n = w.n;
  view.of = w.of;
  view.remaining = w.spawned.length;
  view.ids = w.active ? w.spawned.slice() : [];
  view.nextIn = Math.max(0, w.t);
}

/**
 * A wave enemy comes for the player wherever it is. Close fighters do it through a long aggro
 * range; ranged enemies (whose attack reach follows their aggro range) keep their own and hunt
 * instead (ai/kernel.ts), so they never fire from beyond what the player can answer. In a dark
 * region each carries a small light.
 */
export function joinWave(g: Game, e: Entity): void {
  // Marks a wave or defend attacker: it goes for a defend stage's target when that is nearer than the player (ai/kernel.ts besiege).
  e.ai.wave = true;
  if (RANGED_ARCHETYPES.has(e.arch)) {
    if (e.arch !== "turret") e.ai.hunt = true;
  } else e.ai.aggro = Math.max(e.ai.aggro, 30);
  if (DIM.has(g.d.state.lighting)) e.light = Math.max(e.light ?? 0, WAVE_LIGHT);
}

function waveCleared(g: Game, w: NonNullable<Game["d"]["wave"]>, n: number): void {
  g.emit({ t: "wave", n, of: w.of, state: "cleared" });
  g.d.wavesCleared++;
  g.signal("wave_cleared", "", n);
}

function startWave(g: Game, w: NonNullable<Game["d"]["wave"]>, mix: { enemy: string; weight: number }[], difficulty: number): void {
  w.n++;
  w.active = true;
  const before = w.spawned.length;
  w.t = w.seconds;
  // World convention: the generator lists each wave's enemies as dormant spawns with uid prefix "w<n>_".
  const listed = g.area.spawns.filter((sp) => sp.dormant && sp.kind === "enemy" && sp.uid.startsWith(`w${w.n}_`));
  const region = g.spec.regions.find((r) => r.id === w.region);
  const roster = region ? waveRoster(g.spec, region, w.n) : [];
  if (listed.length) {
    listed.forEach((sp, i) => {
      // An enemy too tough (or, in wave 1, too far-reaching) for this wave gives way to one the wave allows.
      const def = g.spec.enemies.find((x) => x.id === sp.ref);
      const ref = region && def && roster.length && !waveAllows(g.spec, region, w.n, def) ? roster[(w.n + i) % roster.length]!.id : sp.ref;
      const e: Entity | null = spawnEnemy(g, ref, sp.x, sp.y, true);
      if (!e) return;
      e.uid = sp.uid;
      e.room = g.roomOf(e.x, g.side ? e.y - 0.1 : e.y);
      joinWave(g, e);
      w.spawned.push(e.id);
    });
    (w.by ??= {})[w.n] = w.spawned.slice(before);
    g.emit({ t: "wave", n: w.n, of: w.of, state: "start" });
    return;
  }
  const count = Math.min(12, 2 + w.n + Math.floor(difficulty / 3));
  // Only what this wave allows (logic/roster.ts).
  const allowed = new Set(roster.map((e) => e.id));
  const pool = allowed.size ? mix.filter((m) => allowed.has(m.enemy)) : mix;
  if (pool.length) mix = pool;
  const total = mix.reduce((a, m) => a + m.weight, 0);
  // Otherwise enemies appear at the generator's "wave_spawn:<i>" anchors, else at dormant enemy spots.
  const anchors = Object.entries(g.area.anchors).filter(([k]) => k.startsWith("wave_spawn:")).map(([, v]) => v);
  const points = anchors.length ? anchors : g.area.spawns.filter((sp) => sp.dormant && sp.kind === "enemy");
  const room = g.area.rooms.find((r) => r.id === g.d.state.roomId);
  const cx = room ? room.rect.x + room.rect.w / 2 : g.player.x;
  const cy = room ? room.rect.y + room.rect.h / 2 : g.player.y;
  for (let i = 0; i < count; i++) {
    let r = g.rand() * total;
    let ref = mix[0]!.enemy;
    for (const m of mix) {
      r -= m.weight;
      if (r <= 0) {
        ref = m.enemy;
        break;
      }
    }
    const def = g.spec.enemies.find((e) => e.id === ref);
    const pt = points.length ? points[(w.n * 7 + i) % points.length]! : findSpot(g, cx, cy, 4, 9, def?.flying);
    const e: Entity | null = spawnEnemy(g, ref, pt.x, pt.y, true);
    if (e) {
      e.room = g.roomOf(e.x, g.side ? e.y - 0.1 : e.y);
      joinWave(g, e);
      w.spawned.push(e.id);
    }
  }
  (w.by ??= {})[w.n] = w.spawned.slice(before);
  g.emit({ t: "wave", n: w.n, of: w.of, state: "start" });
}
