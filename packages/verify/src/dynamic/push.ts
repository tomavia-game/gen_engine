import { NO_INPUT, Tile, topHandlingOf, topWalkSpeed } from "@gen/spec";
import type { Bot } from "./bot";
import { LiveGrid } from "./grid";
import type { Task } from "./types";

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function pushSearch(w: number, bx: number, by: number, free: (x: number, y: number) => boolean, targets: Set<number>): { found: number; prev: Map<number, { from: number; dir: number }> } {
  const start = by * w + bx;
  const prev = new Map<number, { from: number; dir: number }>([[start, { from: -1, dir: -1 }]]);
  if (targets.has(start)) return { found: start, prev };
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i]!;
    const cx = c % w;
    const cy = (c - cx) / w;
    for (let d = 0; d < 4; d++) {
      const [dx, dy] = DIRS[d]!;
      const nx = cx + dx;
      const ny = cy + dy;
      const n = ny * w + nx;
      if (prev.has(n) || !free(nx, ny) || !free(cx - dx, cy - dy)) continue;
      prev.set(n, { from: c, dir: d });
      if (targets.has(n)) return { found: n, prev };
      queue.push(n);
    }
  }
  return { found: -1, prev };
}

interface Easing {
  gain: number;
  least: number;
  still: number;
}

const PLAIN: Easing = { gain: 2.5, least: 0, still: Infinity };

function easing(bot: Bot): Easing & { near: number } {
  const feel = topHandlingOf(bot.spec);
  if (!feel) return { ...PLAIN, near: 0.6 };
  const gain = Math.min(PLAIN.gain, 1 / (1.2 * topWalkSpeed(bot.spec) * feel.move.stop));
  return { gain, least: 0.25, still: 1, near: Math.max(0.6, 1 / gain) };
}

export function pushStep(bot: Bot, task: Extract<Task, { kind: "push" }>): boolean {
  const st = bot.sim.state;
  const off = (e: { x: number; y: number }) => Math.hypot(e.x - task.block.x, e.y - task.block.y);
  const blockE = st.entities.filter((e) => e.variant === "push_block" && off(e) < 30).sort((p, q) => off(p) - off(q))[0];
  if (!blockE) return false;
  const a = bot.area;
  const grid = new LiveGrid(a, bot.sim);
  const w = a.w;
  const bx = Math.floor(blockE.x);
  const by = Math.floor(blockE.y);
  const px = Math.floor(task.plate.x);
  const py = Math.floor(task.plate.y);
  if (bx === px && by === py) return true;
  const free = (x: number, y: number) => {
    if (x === bx && y === by) return true;
    const t = grid.at(x, y);
    return t === Tile.Empty || t === Tile.OneWay || t === Tile.Ladder;
  };
  const { found, prev } = pushSearch(w, bx, by, free, new Set([py * w + px]));
  const start = by * w + bx;
  if (found < 0) return false;
  let first = found;
  while (prev.get(first)!.from !== start) first = prev.get(first)!.from;
  const [dx, dy] = DIRS[prev.get(first)!.dir]!;
  const sx = bx - dx + 0.5;
  const sy = by - dy + 0.5;
  const nav = bot.nav!;
  const ease = easing(bot);
  for (let i = 0; i < 300; i++) {
    const me = bot.me();
    if (Math.abs(me.x - sx) < 0.12 && Math.abs(me.y - sy) < 0.12 && Math.hypot(me.vx, me.vy) < ease.still) break;
    const dr = nav.drive(sx, sy, 0.1, false);
    if (dr.kind === "move") {
      const ddx = sx - me.x;
      const ddy = sy - me.y;
      const d = Math.hypot(ddx, ddy);
      const push = Math.max(ease.least, Math.min(1, d * ease.gain));
      const input = d < ease.near ? { ...NO_INPUT, moveX: (ddx / (d || 1)) * push, moveY: (ddy / (d || 1)) * push } : dr.input;
      bot.step(input);
    } else if (dr.kind === "arrived") break;
    else if (dr.kind === "unreachable") return false;
  }
  for (let i = 0; i < 60; i++) {
    const b = bot.sim.state.entities.find((e) => e.id === blockE.id);
    if (!b || Math.floor(b.x) !== bx || Math.floor(b.y) !== by) break;
    const me = bot.me();
    const fix = dx !== 0 ? { moveX: dx, moveY: Math.max(-0.3, Math.min(0.3, (by + 0.5 - me.y) * 2)) } : { moveX: Math.max(-0.3, Math.min(0.3, (bx + 0.5 - me.x) * 2)), moveY: dy };
    bot.step({ ...NO_INPUT, ...fix });
  }
  for (let i = 0; i < 14; i++) bot.step(NO_INPUT);
  return true;
}
