import type { Bot } from "../bot";

export interface Point {
  x: number;
  y: number;
}

const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const CELLS = 4000;

export function clearLine(from: Point, to: Point, free: (x: number, y: number) => boolean): boolean {
  const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.25);
  for (let i = 1; i < n; i++) if (!free(from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n)) return false;
  return true;
}

export function around(bot: Bot, to: Point, firm: (x: number, y: number) => boolean): Point {
  const p = bot.me();
  const r = Math.max(p.w, p.h) / 2 - 0.02;
  const free = (x: number, y: number) => firm(x - r, y - r) && firm(x + r, y - r) && firm(x - r, y + r) && firm(x + r, y + r);
  if (clearLine(p, to, free)) return to;
  const w = bot.area.w;
  const start = Math.floor(p.y) * w + Math.floor(p.x);
  const goal = Math.floor(to.y) * w + Math.floor(to.x);
  const came = new Map<number, number>([[goal, goal]]);
  const queue = [goal];
  for (let i = 0; i < queue.length && queue.length < CELLS && !came.has(start); i++) {
    const c = queue[i]!;
    for (const [dx, dy] of NEXT) {
      const n = c + dy * w + dx;
      if (came.has(n) || !firm((n % w) + 0.5, Math.floor(n / w) + 0.5)) continue;
      came.set(n, c);
      queue.push(n);
    }
  }
  if (!came.has(start)) return to;
  let at = start;
  let best = { x: (start % w) + 0.5, y: Math.floor(start / w) + 0.5 };
  while (at !== goal) {
    at = came.get(at)!;
    const c = { x: (at % w) + 0.5, y: Math.floor(at / w) + 0.5 };
    if (!clearLine(p, c, free)) break;
    best = c;
  }
  return best;
}
