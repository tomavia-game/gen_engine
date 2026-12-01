/**
 * turret: never moves and cannot be knocked back. Fires on a fixed rhythm
 * (its aggression cooldown) while it has line of sight through tiles. The
 * firing mode comes from its tiers so a model can choose it:
 *
 * - power 4+: "rotating", four shots in a cross that turns 45 degrees per volley;
 * - aggression 4+: "burst", three shots down one locked line;
 * - otherwise "straight", one aimed shot per beat.
 *
 * Every volley is shown first as line telegraphs along each shot's path.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { aimAtPlayer, canSee, centerY, enemyShot, endTell, halt, startTell, tellReady } from "../helpers";
import { enemyDef, recover, recovering } from "../kit";
import { MASK } from "../../world/grid";

function lineLen(e: Entity, g: Game, dir: number): number {
  return g.grid.castDist(e.x, centerY(g, e), dir, e.ai.aggro * 1.4, MASK.projectile);
}

function aims(e: Entity): number[] {
  if (e.ai.mode === "rotating") return [0, 1, 2, 3].map((k) => e.ai.rot + (k * Math.PI) / 2);
  return [e.ai.aim];
}

export const turret: Archetype = {
  init(e, g) {
    const def = enemyDef(g, e);
    e.kbResist = 1;
    e.heavy = true;
    e.ai.mode = (def?.power ?? 1) >= 4 ? "rotating" : (def?.aggression ?? 3) >= 4 ? "burst" : "straight";
    e.ai.rot = 0;
    e.ai.aim = 0;
    e.ai.shots = 0;
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    halt(e, g);
    if (e.ai.st === "fire") {
      // Burst: the remaining shots go down the same locked line.
      e.ai.stT -= dt;
      if (e.ai.stT <= 0 && e.ai.shots > 0) {
        enemyShot(e, g, e.ai.aim, { range: e.ai.aggro * 1.5 });
        e.ai.shots--;
        e.ai.stT = 0.12;
      }
      if (e.ai.shots <= 0) recover(e, g, 0.4);
      return;
    }
    if (recovering(e, g)) return;
    if (e.ai.st === "tell") {
      const tgs = e.telegraphs;
      if (!tgs.length) return void (e.ai.st = "idle");
      if (e.ai.mode === "burst" && tgs[0]!.t < 0.6) e.ai.aim = aimAtPlayer(e);
      const dirs = aims(e);
      for (let i = 0; i < tgs.length && i < dirs.length; i++) {
        tgs[i]!.dir = dirs[i]!;
        tgs[i]!.r = lineLen(e, g, dirs[i]!);
      }
      if (!tellReady(tgs[0]!)) return;
      const window = e.ai.mode === "burst" ? 0.45 : 0.2;
      while (tgs.length) endTell(e, tgs[0]!, window);
      for (const d of dirs) enemyShot(e, g, d, { range: e.ai.aggro * 1.5 });
      setAnim(e, "attack");
      e.ai.cd = e.ai.cooldown;
      if (e.ai.mode === "rotating") e.ai.rot += Math.PI / 4;
      if (e.ai.mode === "burst") {
        e.ai.st = "fire";
        e.ai.shots = 2;
        e.ai.stT = 0.12;
      } else recover(e, g, 0.4);
      return;
    }
    e.facing = e.ai.pdx >= 0 ? 1 : -1;
    setAnim(e, "idle");
    if (e.ai.cd > 0 || !canSee(e, e.ai.aggro * 1.3)) return;
    e.ai.aim = aimAtPlayer(e);
    e.ai.st = "tell";
    for (const d of aims(e)) startTell(e, g, "turret", "line", e.x, centerY(g, e), lineLen(e, g, d), 0.35, d, e.tellTime);
  },
};
