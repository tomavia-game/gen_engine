/**
 * Fair placement of the foes a stage sends (`spawn_enemy`) on the open map (issue #75).
 *
 * The core action puts them within a few tiles of the named place whatever the player's position; a
 * model that names the giver's own place as the spawn place had bruisers appear beside the player as
 * the offer closed and fall in a second. On the open map the fairness floor holds for them too: no
 * foe appears within OPEN_FAIR.minSpawnDistance of the player or inside any camera's view
 * (`hostileClear`). When the place itself is that far away nothing changes; otherwise they appear at
 * the walkable tiles nearest the place by walking (a flood from the place, so they can always reach it
 * and be reached) that lie past that edge, at most OPEN_FAIR.missionSpawnReach tiles further out. Safe
 * zones, the respawn grace and lights do not apply: the mission needs its foes. Deterministic: a fixed
 * flood order, no random numbers. Interiors, games without an open world and the target of a chase
 * stage (it is meant to be seen getting away, and flees) keep the core action.
 */
import { OPEN_FAIR, type Action } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { ACTION_IMPLS } from "../../logic";
import { spawnEnemy } from "../../spawn";
import { hostileClear, walkable } from "../core";
import { landmarkPoint } from "./places";

/** The point a spawn action names: an anchor of this area, or an entity with that ref or uid (as the core action reads it). */
function placeOf(g: Game, at: string): { x: number; y: number } | null {
  if (!at) return null;
  const a = g.area.anchors[at];
  if (a) return a;
  const e = (g.d.state.entities as Entity[]).find((x) => x.ref === at || x.uid === at);
  return e ? { x: e.x, y: e.y } : null;
}

/** The target a current stage chases: set up where the player sees it get away, and it flees rather than fights. */
function chaseTarget(g: Game, ref: string): boolean {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const o = g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective;
    if (o?.type === "chase" && o.ref === ref) return true;
  }
  return false;
}

/** How far from the player a hostile may first appear on the open map now. */
const clearance = (g: Game): number => Math.max(OPEN_FAIR.minSpawnDistance, hostileClear(g));

/**
 * Up to `n` tile centres out of the player's sight, nearest to (cx, cy) by walking, no two on one tile.
 * Empty when the place is cut off or nothing within reach is far enough.
 */
export function fairSpots(g: Game, cx: number, cy: number, n: number, flying = false): { x: number; y: number }[] {
  const min = clearance(g);
  return spotsClearOf(g, cx, cy, n, g.player, min, min + OPEN_FAIR.missionSpawnReach, flying);
}

export function spotsClearOf(g: Game, cx: number, cy: number, n: number, p: { x: number; y: number }, min: number, max: number, flying = false): { x: number; y: number }[] {
  const a = g.area;
  const box = Math.ceil(max);
  const x0 = Math.max(1, Math.floor(cx) - box);
  const y0 = Math.max(1, Math.floor(cy) - box);
  const x1 = Math.min(a.w - 2, Math.floor(cx) + box);
  const y1 = Math.min(a.h - 2, Math.floor(cy) + box);
  const w = x1 - x0 + 1;
  const seen = new Uint8Array(w * (y1 - y0 + 1));
  const ok = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && !seen[(y - y0) * w + (x - x0)] && walkable(g, x + 0.5, y + 0.5, flying);
  const queue: number[] = [];
  const push = (x: number, y: number) => {
    seen[(y - y0) * w + (x - x0)] = 1;
    queue.push(x, y);
  };
  // Seed on the place, or the nearest walkable tile beside it (a door anchor can sit on the wall line).
  const sx = Math.floor(cx);
  const sy = Math.floor(cy);
  for (let r = 0; r <= 2 && !queue.length; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && ok(sx + dx, sy + dy)) push(sx + dx, sy + dy);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < queue.length && out.length < n; i += 2) {
    const x = queue[i]!;
    const y = queue[i + 1]!;
    const tx = x + 0.5;
    const ty = y + 0.5;
    const d2 = (tx - p.x) * (tx - p.x) + (ty - p.y) * (ty - p.y);
    const fromPlace2 = (tx - cx) * (tx - cx) + (ty - cy) * (ty - cy);
    if (d2 > min * min && fromPlace2 <= max * max && out.every((o) => Math.abs(o.x - tx) + Math.abs(o.y - ty) >= 2)) out.push({ x: tx, y: ty });
    for (const [dx, dy] of STEPS) if (ok(x + dx, y + dy)) push(x + dx, y + dy);
  }
  return out;
}

export function sendToPlace(g: Game, a: Action, n: number, clear: number): Entity[] {
  const at = landmarkPoint(g, a.at);
  if (!at || at.area !== g.area.id) return [];
  const flying = g.spec.enemies.find((e) => e.id === a.ref)?.flying;
  const there = (g.d.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive && !e.gone && Math.abs(e.x - at.x) + Math.abs(e.y - at.y) < 2 * OPEN_FAIR.postReach);
  const free = (s: { x: number; y: number }) => there.every((e) => Math.abs(e.x - s.x) + Math.abs(e.y - s.y) >= 2);
  const spots = spotsClearOf(g, at.x, at.y, n + there.length * 4, g.player, clear, OPEN_FAIR.postReach, flying).filter(free);
  const out: Entity[] = [];
  if (spots.length < Math.min(n, 4)) return out;
  for (let i = 0; i < n; i++) {
    const s = spots[i % spots.length]!;
    const e = spawnEnemy(g, a.ref, s.x, s.y, true);
    if (e) (e.room = g.roomOf(e.x, e.y)), out.push(e);
  }
  return out;
}

export function placeIsClear(g: Game, a: Action): boolean {
  const at = placeOf(g, a.at);
  return !!at && (at.x - g.player.x) ** 2 + (at.y - g.player.y) ** 2 > (clearance(g) + 3) ** 2;
}

export function startOutOfSight(g: Game, a: Action): { x: number; y: number } | null {
  const at = landmarkPoint(g, a.at);
  if (!at || at.area !== g.area.id) return null;
  const min = clearance(g) + OPEN_FAIR.postReach;
  return spotsClearOf(g, g.player.x, g.player.y, 1, at, min, min + OPEN_FAIR.missionSpawnReach)[0] ?? null;
}

const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/** Wrap the core `spawn_enemy` so that on the open map its foes keep to the fairness floor. */
export function registerFairSpawns(): void {
  const core = ACTION_IMPLS.spawn_enemy!;
  if ((core as { owFair?: boolean }).owFair) return;
  ACTION_IMPLS.spawn_enemy = Object.assign(
    (g: Game, a: Action) => {
      if (!g.spec.open || !g.area.open || chaseTarget(g, a.ref)) return core(g, a);
      const at = placeOf(g, a.at) ?? { x: g.player.x, y: g.player.y };
      // Far enough already (the core action keeps them within 2.5 tiles of the place): as before.
      if (a.at && placeIsClear(g, a)) return core(g, a);
      const def = g.spec.enemies.find((e) => e.id === a.ref);
      const n = Math.max(1, Math.min(12, a.n || 1));
      const spots = fairSpots(g, at.x, at.y, n, def?.flying);
      if (!spots.length) return core(g, a);
      for (let i = 0; i < n; i++) {
        const s = spots[i % spots.length]!;
        const e = spawnEnemy(g, a.ref, s.x, s.y, true);
        if (e) e.room = g.roomOf(e.x, e.y);
      }
    },
    { owFair: true },
  );
}
