import { POUR, POUR_HAND, type SubstanceId } from "@gen/spec";
import type { Game } from "../../game";
import { nearestHostile } from "../../combat/aim";
import { blocks, MASK } from "../../world/grid";
import type { StuffField } from "./field";
import { fieldOf } from "./index";
import { TOUCH_OF_SUBSTANCE, answers, type Touch } from "./react";

export const handOf = (g: Game): { x: number; y: number } => ({ x: g.player.x, y: g.side ? g.player.y - g.player.h * 0.6 : g.player.y });

const pointed = (g: Game): number | undefined => {
  const { aimX, aimY } = g.input;
  return aimX * aimX + aimY * aimY > 0.04 ? Math.atan2(aimY, aimX) : undefined;
};

function byKeys(g: Game): number {
  const p = g.player;
  if (!g.side) return p.dir;
  const { moveX, moveY } = g.input;
  const flat = p.facing > 0 ? 0 : Math.PI;
  if (Math.abs(moveY) <= 0.5) return flat;
  const steep = Math.abs(moveX) <= 0.3 && (moveY < 0 || !p.grounded);
  if (steep) return moveY < 0 ? -Math.PI / 2 : Math.PI / 2;
  return Math.atan2(moveY < 0 ? -1 : 1, p.facing > 0 ? 1 : -1);
}

const gap = (a: number, b: number): number => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
};

function reaches(g: Game, x0: number, y0: number, cx: number, cy: number): boolean {
  const dx = cx + 0.5 - x0;
  const dy = cy + 0.5 - y0;
  const n = Math.ceil(Math.hypot(dx, dy) * 3);
  for (let i = 1; i <= n; i++) {
    const x = Math.floor(x0 + (dx * i) / n);
    const y = Math.floor(y0 + (dy * i) / n);
    if (x === cx && y === cy) return true;
    if (blocks(g.grid.at(x, y), MASK.projectile)) return false;
  }
  return true;
}

function material(g: Game, f: StuffField, what: Touch, x0: number, y0: number, dir: number, range: number): number | undefined {
  let best: number | undefined;
  let score = Infinity;
  for (let cy = Math.max(0, Math.floor(y0 - range)); cy <= Math.min(f.h - 1, y0 + range); cy++)
    for (let cx = Math.max(0, Math.floor(x0 - range)); cx <= Math.min(f.w - 1, x0 + range); cx++) {
      const i = cy * f.w + cx;
      if (!f.kind[i] || !answers(f, i, what)) continue;
      const dx = cx + 0.5 - x0;
      const dy = cy + 0.5 - y0;
      const d = Math.hypot(dx, dy);
      if (d < 0.8 || d > range) continue;
      const a = Math.atan2(dy, dx);
      const off = gap(a, dir);
      if (off > POUR_HAND.assist) continue;
      const s = off * 4 + d * 0.15;
      if (s >= score || !reaches(g, x0, y0, cx, cy)) continue;
      score = s;
      best = a;
    }
  return best;
}

export function pourAim(g: Game, substance: SubstanceId): number {
  const at = pointed(g);
  if (at !== undefined) return at;
  const dir = byKeys(g);
  const f = fieldOf(g);
  const hand = handOf(g);
  const range = POUR[substance].range;
  const what = TOUCH_OF_SUBSTANCE[substance];
  const toward = f && what ? material(g, f, what, hand.x, hand.y, dir, range) : undefined;
  if (toward !== undefined) return toward;
  const foe = nearestHostile(g, range);
  if (!foe || substance === "oil" || substance === "water") return dir;
  const a = Math.atan2((g.side ? foe.y - foe.h / 2 : foe.y) - hand.y, foe.x - hand.x);
  return gap(a, dir) <= POUR_HAND.assist ? a : dir;
}
