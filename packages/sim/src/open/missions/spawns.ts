import { OPEN_FAIR, type Action } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { ACTION_IMPLS } from "../../logic";
import { spawnEnemy } from "../../spawn";
import { hostileClear, walkable } from "../core";

function placeOf(g: Game, at: string): { x: number; y: number } | null {
  if (!at) return null;
  const a = g.area.anchors[at];
  if (a) return a;
  const e = (g.d.state.entities as Entity[]).find((x) => x.ref === at || x.uid === at);
  return e ? { x: e.x, y: e.y } : null;
}

function chaseTarget(g: Game, ref: string): boolean {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const o = g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective;
    if (o?.type === "chase" && o.ref === ref) return true;
  }
  return false;
}

const clearance = (g: Game): number => Math.max(OPEN_FAIR.minSpawnDistance, hostileClear(g));

export function fairSpots(g: Game, cx: number, cy: number, n: number, flying = false): { x: number; y: number }[] {
  const a = g.area;
  const p = g.player;
  const min = clearance(g);
  const box = Math.ceil(min + OPEN_FAIR.missionSpawnReach);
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
  const sx = Math.floor(cx);
  const sy = Math.floor(cy);
  for (let r = 0; r <= 2 && !queue.length; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && ok(sx + dx, sy + dy)) push(sx + dx, sy + dy);
  const out: { x: number; y: number }[] = [];
  const max = min + OPEN_FAIR.missionSpawnReach;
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

const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

export function registerFairSpawns(): void {
  const core = ACTION_IMPLS.spawn_enemy!;
  if ((core as { owFair?: boolean }).owFair) return;
  ACTION_IMPLS.spawn_enemy = Object.assign(
    (g: Game, a: Action) => {
      if (!g.spec.open || !g.area.open || chaseTarget(g, a.ref)) return core(g, a);
      const at = placeOf(g, a.at) ?? { x: g.player.x, y: g.player.y };
      const p = g.player;
      if (a.at && (at.x - p.x) ** 2 + (at.y - p.y) ** 2 > (clearance(g) + 3) ** 2) return core(g, a);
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
