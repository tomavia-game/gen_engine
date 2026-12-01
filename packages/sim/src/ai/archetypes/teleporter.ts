/**
 * teleporter: blinks out (hidden: harmless, unhittable), reappears a short
 * step from the player, shows a circle telegraph around itself and strikes;
 * it then stands open for a moment before blinking away to a spot several
 * tiles off. Side view: it always reappears on a floor.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { canSee, centerY, endTell, halt, startTell, strike, tellReady } from "../helpers";
import { attackEvent, facePlayer, floorBelow, idleMove, mainTell, recover, recovering, setHidden, spotFree } from "../kit";

const BLINK = 0.35;
const STRIKE_R = 1.5;

/** A spot `dist` from the player (or from `fromX/fromY`), free for this body. */
function blinkSpot(e: Entity, g: Game, dist: number): { x: number; y: number } | null {
  const p = g.player;
  const n = 12;
  const start = Math.floor(g.rand() * n);
  for (let k = 0; k < n; k++) {
    const a = ((start + k) / n) * Math.PI * 2;
    if (g.side) {
      const x = p.x + (Math.cos(a) >= 0 ? 1 : -1) * (dist * (0.8 + 0.2 * Math.abs(Math.cos(a))));
      if (e.gravity) {
        const f = floorBelow(g, x, p.y - 1.5, 6);
        if (Number.isNaN(f) || !spotFree(g, x, f, e.w, e.h, e.mask)) continue;
        if (!g.grid.los(x, f - e.h / 2, p.x, p.y - p.h / 2, e.mask)) continue;
        return { x, y: f };
      }
      const y = p.y - p.h / 2 + Math.sin(a) * dist * 0.5 + e.h / 2;
      if (spotFree(g, x, y, e.w, e.h, e.mask) && g.grid.los(x, y - e.h / 2, p.x, p.y - p.h / 2, e.mask)) return { x, y };
      continue;
    }
    const x = p.x + Math.cos(a) * dist;
    const y = p.y + Math.sin(a) * dist;
    if (spotFree(g, x, y, e.w, e.h, e.mask) && g.grid.los(x, y, p.x, p.y, e.mask)) return { x, y };
  }
  return null;
}

export const teleporter: Archetype = {
  init(e, g) {
    e.ai.dir = g.rand() < 0.5 ? -1 : 1;
    e.ai.contact = e.dmg;
  },
  interrupt(e) {
    setHidden(e, false, e.ai.contact);
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (e.ai.st === "recover") {
      recovering(e, g);
      if (e.ai.st !== "recover") {
        // Blink away.
        e.ai.st = "away";
        e.ai.stT = BLINK;
        setHidden(e, true, e.ai.contact);
        g.emit({ t: "move_fx", fx: "dash", id: e.id, x: e.x, y: e.y });
      }
      return;
    }
    switch (e.ai.st) {
      case "out":
      case "away": {
        halt(e, g);
        e.ai.stT -= dt;
        if (e.ai.stT > 0) return;
        const s = blinkSpot(e, g, e.ai.st === "out" ? 1.6 : Math.min(6, e.ai.aggro * 0.7));
        if (s) {
          e.x = s.x;
          e.y = s.y;
          e.vx = e.vy = 0;
        }
        // Harmless to touch until its strike resolves (it pops in beside the player).
        setHidden(e, false, e.ai.st === "out" && s ? 0 : e.ai.contact);
        g.emit({ t: "move_fx", fx: "dash", id: e.id, x: e.x, y: e.y });
        if (e.ai.st === "away" || !s) {
          e.ai.st = "idle";
          e.ai.cd = e.ai.cooldown * 1.2;
          return;
        }
        e.ai.st = "tell";
        facePlayer(e);
        startTell(e, g, "blink_strike", "circle", e.x, centerY(g, e), STRIKE_R, 0, 0, e.tellTime);
        return;
      }
      case "tell": {
        halt(e, g);
        const tg = mainTell(e);
        if (!tg) return void (e.ai.st = "idle");
        tg.x = e.x;
        tg.y = centerY(g, e);
        if (!tellReady(tg)) return;
        endTell(e, tg, 0.15);
        strike(e, g, "circle", tg.x, tg.y, tg.r, 0, 0, e.ai.contact);
        attackEvent(e, g, "blink_strike", 0);
        e.dmg = e.ai.contact;
        setAnim(e, "attack");
        return recover(e, g, 0.55);
      }
    }
    if (!canSee(e, e.ai.aggro)) return idleMove(e, g);
    halt(e, g);
    facePlayer(e);
    setAnim(e, "idle");
    if (e.ai.cd <= 0 && (!g.side || !e.gravity || e.grounded)) {
      e.ai.st = "out";
      e.ai.stT = BLINK;
      setHidden(e, true, e.ai.contact);
      g.emit({ t: "move_fx", fx: "dash", id: e.id, x: e.x, y: e.y });
    }
  },
};
