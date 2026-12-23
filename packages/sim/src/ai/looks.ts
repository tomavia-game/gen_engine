import { GUARD_VIEW, SIM_GUARD_VIEW, type GameSpec } from "@gen/spec";
import { angDiff, TAU } from "../math";
import type { Grid } from "../world/grid";

export const guardsLook = (spec: GameSpec): boolean => !spec.open && (spec.meta.sim ?? 1) >= SIM_GUARD_VIEW;

export const guardRange = (aggro: number) => Math.max(3, Math.min(6, aggro * 0.6));

export function lookDirs(grid: Grid, x: number, y: number, range: number, first: number, mask: number): number[] {
  if (grid.side) return Math.cos(first) >= 0 ? [0, Math.PI] : [Math.PI, 0];
  const ways = Array.from({ length: GUARD_VIEW.samples }, (_, i) => {
    const dir = (i / GUARD_VIEW.samples) * TAU;
    return { dir, reach: grid.castDist(x, y, dir, range, mask), off: Math.abs(angDiff(dir, first)) };
  });
  const need = Math.min(GUARD_VIEW.open, Math.max(...ways.map((w) => w.reach)));
  const open = ways.filter((w) => w.reach >= need).sort((a, b) => b.reach - a.reach || a.off - b.off || a.dir - b.dir);
  const apart = TAU / GUARD_VIEW.looks - 1e-6;
  const picked: number[] = [];
  for (const w of open) if (picked.length < GUARD_VIEW.looks && picked.every((d) => Math.abs(angDiff(d, w.dir)) >= apart)) picked.push(w.dir);
  if (picked.length === 1) return [picked[0]! - GUARD_VIEW.sway, picked[0]! + GUARD_VIEW.sway];
  picked.sort((a, b) => a - b);
  const start = picked.reduce((best, d, i) => (Math.abs(angDiff(d, first)) < Math.abs(angDiff(picked[best]!, first)) ? i : best), 0);
  return [...picked.slice(start), ...picked.slice(0, start)];
}

export function sweepCovers(looks: readonly number[], a: number): boolean {
  return looks.some((from, i) => {
    const turn = angDiff(looks[(i + 1) % looks.length]!, from);
    const rel = (turn < 0 ? -1 : 1) * angDiff(a, from) + GUARD_VIEW.half;
    return (rel + TAU) % TAU <= Math.abs(turn) + 2 * GUARD_VIEW.half;
  });
}
