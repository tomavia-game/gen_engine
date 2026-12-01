/**
 * ambusher: waits hidden (`Flag.Hidden`: invisible, harmless, unhittable)
 * until the player comes near. Then it bursts out and shows a line telegraph
 * of its lunge (tracking for 60% of the tell), lunges (a leap in side view, a
 * dash in top view), recovers in the open, walks back to its hiding place and
 * hides again after a pause.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { centerY, endTell, halt, holdArmed, startTell, tellReady } from "../helpers";
import { approach, attackEvent, lineAim, mainTell, recover, recovering, setHidden } from "../kit";
import { HIT_L, HIT_R } from "../../world/collide";

const lungeSpeed = (e: Entity) => e.ai.speed * 2 + 5;
const triggerRange = (e: Entity) => Math.max(2.5, Math.min(4.5, e.ai.aggro * 0.45));

function hide(e: Entity): void {
  e.ai.st = "hidden";
  setHidden(e, true, e.ai.contact);
  setAnim(e, "idle");
}

export const ambusher: Archetype = {
  init(e, g) {
    e.ai.contact = e.dmg;
    e.ai.homeX = e.x;
    e.ai.homeY = e.y;
    e.ai.backT = 0;
    hide(e);
    void g;
  },
  interrupt(e) {
    e.dmg = e.ai.contact;
    e.ai.st = "back";
    e.ai.backT = 0;
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (e.ai.st === "recover") {
      recovering(e, g);
      if (e.ai.st !== "recover") {
        e.ai.st = "back";
        e.ai.backT = 0;
      }
      return;
    }
    switch (e.ai.st) {
      case "hidden": {
        halt(e, g);
        if (e.ai.cd > 0 || !e.ai.see || e.ai.pdist > triggerRange(e)) return;
        setHidden(e, false, e.ai.contact);
        e.ai.st = "tell";
        e.ai.aim = lineAim(e, g);
        e.ai.len = Math.min(triggerRange(e) + 1.5, e.ai.pdist + 1.2);
        startTell(e, g, "lunge", "line", e.x, centerY(g, e), e.ai.len, e.w, e.ai.aim, Math.max(e.tellTime, 0.5));
        return;
      }
      case "tell": {
        halt(e, g);
        const tg = mainTell(e);
        if (!tg) return void (e.ai.st = "back");
        if (tg.t < 0.6) {
          e.ai.aim = lineAim(e, g);
          e.ai.len = Math.min(triggerRange(e) + 1.5, e.ai.pdist + 1.2);
        }
        tg.x = e.x;
        tg.y = centerY(g, e);
        tg.dir = e.ai.aim;
        tg.r = e.ai.len;
        e.facing = Math.cos(e.ai.aim) >= 0 ? 1 : -1;
        if (!tellReady(tg)) return;
        endTell(e, tg, 0.2);
        e.ai.st = "lunge";
        e.ai.dist = 0;
        e.dmg = Math.round(e.ai.contact * 1.3);
        const sp = lungeSpeed(e);
        if (g.side && e.gravity) {
          // A low leap covering the telegraphed distance.
          const air = 0.4;
          e.vy = -g.env.gravity * air * 0.5;
          e.vx = Math.cos(e.ai.aim) * Math.min(sp, e.ai.len / air);
          e.grounded = false;
        }
        attackEvent(e, g, "lunge", e.ai.aim);
        setAnim(e, "dash");
        return;
      }
      case "lunge": {
        holdArmed(e, 0.1);
        const sp = lungeSpeed(e);
        if (g.side && e.gravity) {
          e.ai.dist += Math.abs(e.vx) * dt;
          if ((e.grounded && e.ai.dist > 0.3) || e.hits & (HIT_L | HIT_R) || e.ai.dist >= e.ai.len) {
            e.dmg = e.ai.contact;
            if (e.grounded) e.vx = 0;
            recover(e, g, 0.6);
          }
          return;
        }
        e.vx = Math.cos(e.ai.aim) * sp;
        e.vy = Math.sin(e.ai.aim) * sp;
        e.ai.dist += sp * dt;
        if (e.ai.dist >= e.ai.len || (e.hits && e.ai.dist > 0.3)) {
          e.dmg = e.ai.contact;
          recover(e, g, 0.6);
        }
        return;
      }
      default: {
        // "back" (and "idle" after a stagger): return to the hiding place, then hide.
        e.ai.backT += dt;
        const dx = e.ai.homeX - e.x;
        const dy = e.ai.homeY - e.y;
        const near = Math.hypot(dx, g.side && e.gravity ? 0 : dy) < 0.35;
        if (!near && e.ai.backT < 4) {
          approach(e, g, e.ai.homeX, g.side ? e.ai.homeY - e.h / 2 : e.ai.homeY, e.ai.speed * 0.8, false);
          return;
        }
        if (!near) {
          // Could not get home: hide where it stands.
          e.ai.homeX = e.x;
          e.ai.homeY = e.y;
        }
        halt(e, g);
        setAnim(e, "idle");
        if (e.ai.backT > 0.3 || !near) {
          e.ai.cd = e.ai.cooldown;
          hide(e);
        }
      }
    }
  },
};
