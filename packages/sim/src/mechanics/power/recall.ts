import { RECALL_TUNING, trailTiles } from "@gen/spec";
import type { Game } from "../../game";
import { overlapsSolid } from "../../world/collide";
import { registerPower } from "./registry";
import { siteAt } from "./where";
import type { PowerContext, PowerData } from "./types";

interface Trail {
  pts: number[];
  n: number;
}

const trailOf = (d: PowerData): Trail => (d.bag.trail ??= { pts: [], n: 0 }) as Trail;

function restart(g: Game, d: PowerData): void {
  const p = g.player;
  d.bag.trail = { pts: [r2(p.x), r2(p.y)], n: 0 };
}

const r2 = (v: number): number => Math.round(v * 1000) / 1000;

function markAt(g: Game, d: PowerData): { x: number; y: number; at: number } | null {
  const t = trailOf(d);
  const p = g.player;
  const { x, y } = p;
  let found: { x: number; y: number; at: number } | null = null;
  for (let i = 0; i + 1 < t.pts.length && !found; i += 2) {
    p.x = t.pts[i]!;
    p.y = t.pts[i + 1]!;
    if (!overlapsSolid(g.grid, p)) found = { x: p.x, y: p.y, at: i };
  }
  p.x = x;
  p.y = y;
  return found;
}

function trim(pts: number[], most: number): void {
  let len = 0;
  for (let i = pts.length - 2; i >= 2; i -= 2) {
    len += Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!);
    if (len < most) continue;
    pts.splice(0, i - 2);
    return;
  }
}

function snap(c: PowerContext): boolean {
  const { g, d } = c;
  const p = g.player;
  const m = markAt(g, d);
  if (!m || Math.hypot(m.x - p.x, m.y - p.y) < 1) return false;
  d.bag.from = [r2(p.x), r2(p.y)];
  p.x = m.x;
  p.y = m.y;
  p.vx = p.vy = 0;
  p.groundRef = 0;
  p.grounded = false;
  const P = g.d.pl;
  P.dashT = 0;
  P.pound = 0;
  P.climbing = false;
  P.jumping = false;
  P.swing = null;
  p.invulnT = Math.max(p.invulnT, 0.25);
  trailOf(d).pts.length = m.at + 2;
  return true;
}

registerPower({
  id: "recall",
  mode: "pulse",
  on: snap,
  afterPlayer(c) {
    const { g, d } = c;
    const t = trailOf(d);
    const p = g.player;
    const site = siteAt(g)?.id ?? "";
    if (!t.pts.length || d.bag.at !== site) {
      d.bag.at = site;
      return restart(g, d);
    }
    if (g.side && !p.grounded && !g.d.pl.climbing) return;
    if (++t.n < RECALL_TUNING.every) return;
    t.n = 0;
    const lx = t.pts[t.pts.length - 2]!;
    const ly = t.pts[t.pts.length - 1]!;
    if (Math.hypot(p.x - lx, p.y - ly) < RECALL_TUNING.still * RECALL_TUNING.every) return;
    t.pts.push(r2(p.x), r2(p.y));
    trim(t.pts, trailTiles(c.numbers.seconds));
  },
  settle: (c) => restart(c.g, c.d),
  load(c, fromSave) {
    if (!fromSave) restart(c.g, c.d);
  },
  view(c, v) {
    const m = markAt(c.g, c.d);
    if (m) v.mark = { x: m.x, y: m.y };
  },
});

export const recallMark = (g: Game, d: PowerData) => markAt(g, d);

export const recalledFrom = (d: PowerData): { x: number; y: number } | null => {
  const at = d.power === "recall" ? (d.bag.from as number[] | undefined) : undefined;
  return at ? { x: at[0]!, y: at[1]! } : null;
};
