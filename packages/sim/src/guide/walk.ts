import { SIM_GUIDE_REACH } from "@gen/spec";
import type { Game } from "../game";
import { blocks, M, type Grid } from "../world/grid";
import { walkMask } from "../world/reach";

export const openReach = (g: Game): boolean => !!g.spec.open && (g.spec.meta.sim ?? 1) >= SIM_GUIDE_REACH;

interface Walked {
  key: string;
  seen: Uint8Array;
}

const walks = new WeakMap<Grid, Map<string, Walked>>();

function moverMask(g: Game): number {
  const ref = g.d.state.open?.vehicle?.ref;
  const kind = ref ? g.spec.vehicles?.find((v) => v.id === ref)?.kind : "";
  return walkMask(g.player.mask) | (kind === "boat" || kind === "hover" ? M.PassWater : 0);
}

export function walked(g: Game, slot = "", through?: (cell: number) => boolean): Uint8Array {
  const grid = g.grid;
  const { w, h, tiles } = grid;
  const mask = moverMask(g);
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(g.player.x)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(g.player.y)));
  const start = y0 * w + x0;
  const key = `${grid.ver}|${mask}`;
  let mine = walks.get(grid);
  if (!mine) walks.set(grid, (mine = new Map()));
  const name = slot ? "cut" : "walk";
  const hit = mine.get(name);
  if (hit && hit.key === `${key}|${slot}` && hit.seen[start]) return hit.seen;
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let tail = 0;
  const visit = (c: number) => {
    if (seen[c] || (blocks(tiles[c]!, mask) && !through?.(c))) return;
    seen[c] = 1;
    queue[tail++] = c;
  };
  seen[start] = 1;
  queue[tail++] = start;
  for (let head = 0; head < tail; head++) {
    const c = queue[head]!;
    const x = c % w;
    if (x > 0) visit(c - 1);
    if (x < w - 1) visit(c + 1);
    if (c >= w) visit(c - w);
    if (c + w < seen.length) visit(c + w);
  }
  mine.set(name, { key: `${key}|${slot}`, seen });
  return seen;
}

export function besides(g: Game, seen: Uint8Array, x: number, y: number, within: number): boolean {
  const { w, h } = g.grid;
  const R = Math.ceil(within);
  for (let ty = Math.max(0, Math.floor(y) - R); ty <= Math.min(h - 1, Math.floor(y) + R); ty++)
    for (let tx = Math.max(0, Math.floor(x) - R); tx <= Math.min(w - 1, Math.floor(x) + R); tx++)
      if (seen[ty * w + tx] && (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2 <= within * within) return true;
  return false;
}
