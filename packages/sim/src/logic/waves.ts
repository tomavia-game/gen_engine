/**
 * Timed enemy waves for regions with a `waves` setting. Waves start when the
 * player enters the region's "waves" room (or the area, when there is none).
 * A wave ends when its enemies are dead; the next one arrives after a short
 * break, or when the wave's time runs out, whichever is first.
 */
import type { Entity } from "../entity";
import type { Game } from "../game";
import { memory } from "../area";
import { spawnEnemy } from "../spawn";
import { findSpot } from "./index";

const BREAK = 3;
const FIRST = 1.5;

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
    d.wave = { n: 0, of: region.waves.count, t: FIRST, seconds: region.waves.seconds, spawned: [], active: false, region: region.id };
  }
  const w = d.wave;
  w.t -= g.dt;
  if (w.active) {
    w.spawned = w.spawned.filter((id) => !!g.get(id)?.alive);
    if (w.spawned.length === 0) {
      g.emit({ t: "wave", n: w.n, of: w.of, state: "cleared" });
      d.wavesCleared++;
      g.signal("wave_cleared", "", w.n);
      if (w.n >= w.of) {
        (mem.objs.waves ??= {}).done = true;
        d.wave = null;
        s.wave = null;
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

function startWave(g: Game, w: NonNullable<Game["d"]["wave"]>, mix: { enemy: string; weight: number }[], difficulty: number): void {
  w.n++;
  w.active = true;
  w.t = w.seconds;
  // World convention: the generator lists each wave's enemies as dormant spawns with uid prefix "w<n>_".
  const listed = g.area.spawns.filter((sp) => sp.dormant && sp.kind === "enemy" && sp.uid.startsWith(`w${w.n}_`));
  if (listed.length) {
    for (const sp of listed) {
      const e: Entity | null = spawnEnemy(g, sp.ref, sp.x, sp.y, true);
      if (!e) continue;
      e.uid = sp.uid;
      e.room = g.roomOf(e.x, g.side ? e.y - 0.1 : e.y);
      e.ai.aggro = Math.max(e.ai.aggro, 30);
      w.spawned.push(e.id);
    }
    g.emit({ t: "wave", n: w.n, of: w.of, state: "start" });
    return;
  }
  const count = Math.min(12, 2 + w.n + Math.floor(difficulty / 3));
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
      e.ai.aggro = Math.max(e.ai.aggro, 30);
      w.spawned.push(e.id);
    }
  }
  g.emit({ t: "wave", n: w.n, of: w.of, state: "start" });
}
