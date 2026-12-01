/**
 * summon: marks a few spots near the boss with circle telegraphs, then its
 * minion enemy (the attack's `minion`) appears on each, with the normal spawn
 * grace. Never exceeds FAIR.maxMinions live minions (the pattern is skipped
 * at the cap); with no valid minion it never enters the rotation.
 */
import { FAIR } from "@gen/spec";
import type { BossPatternModule } from "../registry";
import { halt, tellReady } from "../../ai/helpers";
import { mainTell, spotFree } from "../../ai/kit";
import { minionCount, spawnMinion } from "../helpers";
import { arenaFloor, arenaOf, bcy, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export function validMinion(g: Game, ref: string): boolean {
  return !!ref && g.spec.enemies.some((e) => e.id === ref);
}

/** Free spots for `n` minions near the boss, inside the arena. */
export function minionSpots(b: Entity, g: Game, ref: string, n: number): number[][] {
  const md = g.spec.enemies.find((e) => e.id === ref)!;
  const flying = md.flying || md.archetype === "flyer" || md.archetype === "orbiter";
  const a = arenaOf(b, g);
  const out: number[][] = [];
  const tries = 16;
  const start = Math.floor(g.rand() * tries);
  for (let i = 0; i < tries && out.length < n; i++) {
    const k = (start + i) % tries;
    if (g.side) {
      const side = k % 2 ? -1 : 1;
      const x = b.x + side * (b.w * 0.5 + 1.2 + (k >> 1) * 0.9);
      if (x < a.x + 1 || x > a.x + a.w - 1) continue;
      const f = arenaFloor(b, g, x);
      const y = flying ? Math.max(a.y + 1.2, f - 3) : f;
      if (!spotFree(g, x, y, 0.9, 0.9, 0)) continue;
      if (out.some(([ox, oy]) => Math.hypot(ox! - x, oy! - y) < 1)) continue;
      out.push([x, y]);
    } else {
      const ang = (k / tries) * Math.PI * 2;
      const r = b.w * 0.5 + 1.5 + (i % 3) * 0.6;
      const x = b.x + Math.cos(ang) * r;
      const y = b.y + Math.sin(ang) * r;
      if (x < a.x + 0.8 || x > a.x + a.w - 0.8 || y < a.y + 0.8 || y > a.y + a.h - 0.8) continue;
      if (!spotFree(g, x, y, 0.8, 0.6, flying ? 0 : 8)) continue;
      if (out.some(([ox, oy]) => Math.hypot(ox! - x, oy! - y) < 1)) continue;
      out.push([x, y]);
    }
  }
  return out;
}

export const summon: BossPatternModule = {
  canStart(b, atk, g) {
    if (!validMinion(g, atk.minion)) {
      g.warnOnce(`summon:${b.ref}`, `boss "${b.ref}" summon has no valid minion; skipped`);
      return false;
    }
    return minionCount(g, b) < FAIR.maxMinions;
  },
  start(b, atk, g) {
    halt(b, g);
    const n = Math.min(1 + Math.ceil(atk.power / 2), FAIR.maxMinions - minionCount(g, b));
    const spots = minionSpots(b, g, atk.minion, n);
    b.boss!.pat = { spots };
    if (!spots.length) return;
    tellMany(g, b, atk, spots.map(([x, y]) => ["circle", x!, g.side ? y! - 0.45 : y!, 0.7, 0, 0] as ["circle", number, number, number, number, number]));
    b.anim = "cast";
  },
  update(b, atk, g) {
    halt(b, g);
    const tg = mainTell(b);
    if (tg && !tellReady(tg)) return false;
    endAll(b, 0.1);
    for (const [x, y] of b.boss!.pat.spots as number[][]) {
      const m = spawnMinion(g, b, atk.minion, x!, y!);
      if (m) m.ai.aggro = Math.max(m.ai.aggro, 30);
    }
    g.emit({ t: "attack", id: b.id, weapon: b.ref, kind: "summon", x: b.x, y: bcy(g, b), dir: 0, combo: 0 });
    return true;
  },
};
