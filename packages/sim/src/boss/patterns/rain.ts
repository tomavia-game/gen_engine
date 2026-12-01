/**
 * rain: marks spots across the arena (one under the player, the rest spread
 * out at least 2.2 tiles apart), then projectiles fall onto them.
 * Side view: each mark is a vertical column from the arena ceiling to the
 * floor; a pellet falls down it. Top view: each mark is a circle on the
 * ground; a rock drops onto it and bursts there. Marks stay until the drop
 * lands. Power 3+ calls a second, offset wave with its own tell.
 */
import type { BossPatternModule } from "../registry";
import { halt, tellReady } from "../../ai/helpers";
import { expireMarks, mainTell, markTell, maxShotSpeed } from "../../ai/kit";
import { atkDamage } from "../helpers";
import { arenaFloor, arenaOf, atkShotSpeed, bossShot, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossAttack } from "@gen/spec";

export const RAIN_R = 1.0;
const COLUMN_W = 1.3;

function pickSpots(b: Entity, g: Game, k: number, avoid: number[]): number[][] {
  const a = arenaOf(b, g);
  const pts: number[][] = [];
  const ok = (x: number, y: number) => pts.every(([px, py]) => Math.hypot(px! - x, g.side ? 0 : py! - y) >= 2.2);
  const p = g.player;
  const px = Math.max(a.x + 1, Math.min(a.x + a.w - 1, p.x));
  const py = Math.max(a.y + 1, Math.min(a.y + a.h - 1, p.y));
  pts.push([px, py]);
  for (let tries = 0; pts.length < k && tries < 60; tries++) {
    const x = a.x + 1 + g.rand() * (a.w - 2);
    const y = a.y + 1 + g.rand() * (a.h - 2);
    if (ok(x, y) && avoid.every((ax) => Math.abs(ax - x) > 1.2)) pts.push([x, y]);
  }
  return pts;
}

function tell(b: Entity, g: Game, atk: BossAttack, mul: number): void {
  const p = b.boss!.pat;
  const k = 3 + Math.floor(atk.power / 2);
  const pts = pickSpots(b, g, k, p.wave > 0 ? (p.spots as number[][]).map((s) => s[0]!) : []);
  p.spots = pts;
  const a = arenaOf(b, g);
  if (g.side) {
    tellMany(g, b, atk, pts.map(([x]) => {
      const f = arenaFloor(b, g, x!);
      return ["rect", x!, a.y + 0.2, Math.max(1, f - a.y - 0.2), COLUMN_W, Math.PI / 2] as ["rect", number, number, number, number, number];
    }), mul);
  } else tellMany(g, b, atk, pts.map(([x, y]) => ["circle", x!, y!, RAIN_R, 0, 0] as ["circle", number, number, number, number, number]), mul);
}

export const rain: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { wave: 0, waves: atk.power >= 3 ? 2 : 1, spots: [], land: 0, wait: 0 };
    tell(b, g, atk, 1);
    b.anim = "cast";
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    expireMarks(b);
    const tg = mainTell(b);
    if (tg) {
      if (!tellReady(tg)) return false;
      const a = arenaOf(b, g);
      endAll(b, 0.3);
      let land = 0;
      const dmg = atkDamage(g, b, atk);
      for (const [x, y] of p.spots as number[][]) {
        if (g.side) {
          const f = arenaFloor(b, g, x!);
          const speed = atkShotSpeed(g, atk, 9, 0.8);
          const depth = f - a.y - 0.4;
          bossShot(b, g, atk, Math.PI / 2, { x: x!, y: a.y + 0.4, speed, range: depth + 0.5, r: 0.4, dmg });
          markTell(b, "rect", x!, a.y + 0.2, Math.max(1, f - a.y - 0.2), COLUMN_W, Math.PI / 2, depth / speed);
          land = Math.max(land, depth / speed);
        } else {
          // Dropped from above: a short lob onto the mark that bursts on landing.
          const sx = x! - 1.2;
          const sy = y! - 2.2;
          const speed = Math.min(maxShotSpeed(g), 6);
          bossShot(b, g, atk, Math.atan2(y! - sy, x! - sx), { x: sx, y: sy, kind: "lob", lobX: x!, lobY: y!, blast: RAIN_R, speed, r: 0.3, dmg });
          const ft = Math.max(0.35, Math.hypot(x! - sx, y! - sy) / speed);
          markTell(b, "circle", x!, y!, RAIN_R, 0, 0, ft);
          land = Math.max(land, ft);
        }
      }
      p.wave++;
      p.land = land + 0.05;
      p.wait = land + 0.25;
      return false;
    }
    p.land -= g.dt;
    p.wait -= g.dt;
    if (p.land > 0) return false;
    if (p.wave >= p.waves) return true;
    if (p.wait <= 0) tell(b, g, atk, 0.75);
    return false;
  },
};
