/**
 * exploder: runs at the player; once close it stops dead and flashes, with a
 * circle telegraph of the blast around itself, then explodes and dies. The
 * stop is the player's cue: stepping out of the circle during the flash
 * always avoids the blast. Killed before it blows, it just dies. It gives no
 * experience when it destroys itself.
 */
import { setAnim, Team } from "../../entity";
import type { Archetype } from "../registry";
import { armed, canSee, centerY, endTell, halt, startTell, tellReady } from "../helpers";
import { approach, enemyDef, idleMove, mainTell, playerCY } from "../kit";
import { explode } from "../../combat/zones";
import { kill } from "../../combat/damage";

export const exploder: Archetype = {
  init(e, g) {
    e.ai.dir = g.rand() < 0.5 ? -1 : 1;
    e.ai.blast = 1.4 + 0.15 * (enemyDef(g, e)?.power ?? 2);
  },
  update(e, g) {
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      tg.x = e.x;
      tg.y = centerY(g, e);
      if (!tellReady(tg)) return;
      endTell(e, tg, 0.1);
      if (!armed(e, "explode")) return;
      explode(g, e.x, centerY(g, e), e.ai.blast, Math.round(e.dmg * 1.6), Team.Hostile, e.atkElement, e.id);
      e.ai.xp = 0;
      kill(g, e, 0);
      return;
    }
    const aggro: number = e.ai.aggro;
    if (!canSee(e, aggro) && e.ai.st !== "run") return idleMove(e, g);
    e.ai.st = e.ai.pdist > aggro * 1.8 ? "idle" : "run";
    const trigger = e.ai.blast * 0.75 + e.w * 0.5;
    if (e.ai.pdist <= trigger && e.ai.see && (!g.side || !e.gravity || e.grounded)) {
      e.ai.st = "tell";
      halt(e, g);
      startTell(e, g, "explode", "circle", e.x, centerY(g, e), e.ai.blast, 0, 0, Math.max(e.tellTime, 0.6));
      setAnim(e, "tell");
      return;
    }
    approach(e, g, g.player.x, playerCY(g), e.ai.speed * 1.15);
  },
};
