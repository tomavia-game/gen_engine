import type { GameSpec, Region } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { memory, spawnFrom } from "../area";
import { spawnEnemy } from "../spawn";
import { findSpot } from "./index";
import { RANGED_ARCHETYPES, waveAllows, waveRoster } from "./roster";

const BREAK = 3;
const FIRST = 1.5;
const DIM = new Set(["night", "dark", "eerie"]);
const WAVE_LIGHT = 1.5;

export function waveRegions(spec: GameSpec): Region[] {
  return spec.regions.filter((r) => !!r.waves && r.enemies.length > 0);
}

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
        for (const sp of g.area.spawns) {
          if (!sp.dormant || sp.kind !== "boss" || mem.gone.includes(sp.uid) || mem.woke?.includes(sp.uid)) continue;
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

export function joinWave(g: Game, e: Entity): void {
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
  const listed = g.area.spawns.filter((sp) => sp.dormant && sp.kind === "enemy" && sp.uid.startsWith(`w${w.n}_`));
  const region = g.spec.regions.find((r) => r.id === w.region);
  const roster = region ? waveRoster(g.spec, region, w.n) : [];
  if (listed.length) {
    listed.forEach((sp, i) => {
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
  const allowed = new Set(roster.map((e) => e.id));
  const pool = allowed.size ? mix.filter((m) => allowed.has(m.enemy)) : mix;
  if (pool.length) mix = pool;
  const total = mix.reduce((a, m) => a + m.weight, 0);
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
