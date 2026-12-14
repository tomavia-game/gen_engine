/**
 * bomb_lob: two to four bombs (by power), one aimed at the player and the
 * rest scattered near them at least 2.4 tiles apart, each landing spot marked
 * by a circle telegraph that stays until its bomb lands. Each bomb bursts
 * and leaves a lingering hazard pool of the attack's element (fire when it
 * has none) for a few seconds. Side view: true gravity arcs, each mark moved
 * in to the farthest spot an arc under the speed cap reaches (a target beyond
 * that used to be marked where no bomb landed); top view: lobs.
 */
import type { BossPatternModule } from "../registry";
import { halt, tellReady } from "../../ai/helpers";
import { expireMarks, mainTell, markTell } from "../../ai/kit";
import { lobBomb, lobReachX } from "../../ai/archetypes/lobber";
import { atkDamage } from "../helpers";
import { arenaFloor, arenaOf, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export const BOMB_BLAST = 1.1;
export const poolVariant = (element: string) => `pool_${element === "none" ? "fire" : element}`;

function targets(b: Entity, g: Game, n: number): number[][] {
  const a = arenaOf(b, g);
  const p = g.player;
  const inArena = (x: number) => Math.max(a.x + 1, Math.min(a.x + a.w - 1, x));
  // Side view: only where an arc under the speed cap lands, so each mark is where its bomb comes down.
  const clampX = (x: number) => (g.side ? lobReachX(b, g, inArena(x), (fx) => arenaFloor(b, g, fx)) : inArena(x));
  const clampY = (y: number) => Math.max(a.y + 1, Math.min(a.y + a.h - 1, y));
  const pts: number[][] = [[clampX(p.x), g.side ? arenaFloor(b, g, clampX(p.x)) : clampY(p.y)]];
  for (let tries = 0; pts.length < n && tries < 50; tries++) {
    const ang = g.rand() * Math.PI * 2;
    const r = 2.4 + g.rand() * 1.6;
    const x = clampX(p.x + Math.cos(ang) * r);
    const y = g.side ? arenaFloor(b, g, x) : clampY(p.y + Math.sin(ang) * r);
    if (pts.every(([px, py]) => Math.hypot(px! - x, g.side ? 0 : py! - y) >= 2.4)) pts.push([x, y]);
  }
  return pts;
}

export const bomb_lob: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    const pts = targets(b, g, 2 + Math.floor(atk.power / 2));
    b.boss!.pat = { pts, land: 0, thrown: false };
    tellMany(g, b, atk, pts.map(([x, y]) => ["circle", x!, g.side ? y! - 0.25 : y!, BOMB_BLAST, 0, 0] as ["circle", number, number, number, number, number]));
    b.anim = "tell";
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    expireMarks(b);
    if (!p.thrown) {
      const tg = mainTell(b);
      if (tg && !tellReady(tg)) return false;
      endAll(b, 0.2);
      const dmg = atkDamage(g, b, atk);
      let land = 0;
      for (const [x, y] of p.pts as number[][]) {
        const T = lobBomb(b, g, x!, y!, BOMB_BLAST, { dmg, element: atk.element, linger: poolVariant(atk.element), variant: "bomb" });
        markTell(b, "circle", x!, g.side ? y! - 0.25 : y!, BOMB_BLAST, 0, 0, T);
        land = Math.max(land, T);
      }
      p.thrown = true;
      p.land = land + 0.1;
      b.anim = "attack";
      return false;
    }
    p.land -= g.dt;
    return p.land <= 0;
  },
};
