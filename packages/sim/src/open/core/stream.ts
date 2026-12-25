import { OPEN, districtAt, type Spawn } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { memory, spawnFrom } from "../../area";
import { enemyStats } from "../../stats";
import { cache, type CoreCache } from "./data";
import { hostileClear, reach } from "./safety";

export type SpawnFactory = (g: Game, sp: Spawn) => Entity | null;

const FACTORIES: Record<string, SpawnFactory> = {};

export function registerSpawnKind(kind: string, make: SpawnFactory): void {
  FACTORIES[kind] = make;
}

export function pin(e: Entity, owner: string): void {
  e.ai.owPin = owner || "pin";
}

export function unpin(e: Entity): void {
  delete e.ai.owPin;
}

export function isPinned(e: Entity): boolean {
  return !!e.ai.owPin;
}

export function liveCount(g: Game): number {
  return g.d.state.entities.length;
}

export const SPAWN_CAP = OPEN.maxEntities - OPEN.streamReserve;

export function room(g: Game): number {
  return Math.max(0, SPAWN_CAP - liveCount(g));
}

export function syncGone(g: Game, c: CoreCache): void {
  const gone = memory(g, g.area.id).gone;
  if (gone.length === c.goneLen) return;
  if (gone.length < c.goneLen) c.gone.clear(), (c.goneLen = 0);
  for (let i = c.goneLen; i < gone.length; i++) c.gone.add(gone[i]!);
  c.goneLen = gone.length;
}

export function indexLive(g: Game, c: CoreCache): void {
  c.live.clear();
  const spawns = new Set(g.area.spawns.map((s) => s.uid));
  for (const e of g.d.state.entities as Entity[]) if (e.uid && spawns.has(e.uid) && !e.gone && e.kind !== "player") c.live.set(e.uid, e);
}

export function instantiate(g: Game, sp: Spawn): Entity | null {
  const make = FACTORIES[sp.kind];
  let e: Entity | null;
  if (make) {
    e = make(g, sp);
    if (e) e.uid = sp.uid;
  } else e = spawnFrom(g, sp, false);
  if (e && e.kind === "enemy") scaleToDistrict(g, e);
  return e;
}

export function ensureLive(g: Game, uid: string, owner: string): Entity | null {
  const c = cache(g);
  const have = c.live.get(uid);
  if (have && !have.gone) {
    pin(have, owner);
    return have;
  }
  syncGone(g, c);
  if (c.gone.has(uid)) return null;
  const sp = g.area.spawns.find((s) => s.uid === uid);
  if (!sp) return null;
  const e = instantiate(g, sp);
  if (!e) return null;
  c.live.set(uid, e);
  pin(e, owner);
  return e;
}

export function liveSpawn(g: Game, uid: string): Entity | undefined {
  const e = cache(g).live.get(uid);
  return e && !e.gone ? e : undefined;
}

const changedLater = (sp: Spawn): boolean => sp.uid.startsWith("s:");

export function stream(g: Game, hostileOk: (x: number, y: number) => boolean): void {
  const a = g.area;
  const o = a.open;
  if (!o) return;
  const c = cache(g);
  syncGone(g, c);
  const p = g.player;
  const px = p.x;
  const py = p.y;
  const R = reach(g, OPEN.activeRadius);
  const R2 = R * R;
  const D2 = reach(g, OPEN.despawnRadius) ** 2;
  const unseen = hostileClear(g) ** 2;

  for (const [uid, e] of c.live) {
    if (e.gone) {
      c.live.delete(uid);
      continue;
    }
    if (isPinned(e)) continue;
    const dx = e.x - px;
    const dy = e.y - py;
    if (dx * dx + dy * dy > D2) {
      g.remove(e);
      c.live.delete(uid);
    }
  }

  const ch = o.chunk;
  const cols = Math.ceil(a.w / ch);
  const rows = Math.ceil(a.h / ch);
  const cx0 = Math.max(0, Math.floor((px - R) / ch));
  const cx1 = Math.min(cols - 1, Math.floor((px + R) / ch));
  const cy0 = Math.max(0, Math.floor((py - R) / ch));
  const cy1 = Math.min(rows - 1, Math.floor((py + R) / ch));
  const cand = c.cand;
  cand.length = 0;
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const nx = Math.max(cx * ch, Math.min(px, cx * ch + ch));
      const ny = Math.max(cy * ch, Math.min(py, cy * ch + ch));
      if ((nx - px) ** 2 + (ny - py) ** 2 > R2) continue;
      const list = o.chunkSpawns[cy * cols + cx];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const sp = a.spawns[list[i]!];
        if (!sp || sp.dormant) continue;
        const dx = sp.x - px;
        const dy = sp.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 > R2) continue;
        const uid = sp.uid;
        if (c.live.has(uid) || c.gone.has(uid) || c.failed.has(uid)) continue;
        if ((sp.kind === "enemy" || sp.kind === "boss") && (!hostileOk(sp.x, sp.y) || (changedLater(sp) && d2 < unseen))) continue;
        cand.push(list[i]!, d2);
      }
    }
  }
  if (!cand.length) return;
  const order: number[] = [];
  for (let i = 0; i < cand.length; i += 2) order.push(i);
  if (order.length > 1) order.sort((i, j) => cand[i + 1]! - cand[j + 1]! || cand[i]! - cand[j]!);

  let count = liveCount(g);
  let evict: { e: Entity; d2: number }[] | null = null;
  for (const i of order) {
    const sp = a.spawns[cand[i]!]!;
    const d2 = cand[i + 1]!;
    if (count >= SPAWN_CAP) {
      evict ??= evictable(g, c, px, py);
      const far = evict[evict.length - 1];
      if (!far || far.d2 <= d2 + EVICT_MARGIN) break;
      evict.pop();
      removeStreamed(g, c, far.e);
      count--;
    }
    const e = instantiate(g, sp);
    if (!e) {
      c.failed.add(sp.uid);
      continue;
    }
    c.live.set(sp.uid, e);
    count++;
  }
}

const EVICT_MARGIN = 64;

function evictable(g: Game, c: CoreCache, px: number, py: number): { e: Entity; d2: number }[] {
  const out: { e: Entity; d2: number }[] = [];
  for (const e of g.d.state.entities as Entity[]) {
    if (e.gone || isPinned(e) || e.kind === "player") continue;
    if (!(e.uid && c.live.get(e.uid) === e) && !e.ai.owAmb) continue;
    out.push({ e, d2: (e.x - px) ** 2 + (e.y - py) ** 2 });
  }
  out.sort((a, b) => a.d2 - b.d2 || a.e.id - b.e.id);
  return out;
}

function removeStreamed(g: Game, c: CoreCache, e: Entity): void {
  if (e.uid && c.live.get(e.uid) === e) c.live.delete(e.uid);
  g.remove(e);
}

export function difficultyAt(g: Game, x: number, y: number): number {
  const r = districtAt(g.area, x, y);
  return g.spec.regions.find((x2) => x2.id === r)?.difficulty ?? 3;
}

export function scaleToDistrict(g: Game, e: Entity): void {
  if (!g.area.open) return;
  const region = districtAt(g.area, e.x, e.y);
  if (region === g.area.regionId) return;
  const def = g.spec.enemies.find((x) => x.id === e.ref);
  const r = g.spec.regions.find((x) => x.id === region);
  if (!def || !r) return;
  const st = enemyStats(g.spec, def, r.difficulty, g.balance, g.d.buffs[region] ?? 0);
  e.hp = e.maxHp = st.hp;
  e.dmg = st.dmg;
  e.tellTime = st.tell;
  e.ai.cd = e.ai.cooldown > 0 ? (e.ai.cd * st.cooldown) / e.ai.cooldown : st.cooldown;
  e.ai.speed = st.speed;
  e.ai.aggro = st.aggro;
  e.ai.cooldown = st.cooldown;
  e.ai.xp = st.xp;
}
