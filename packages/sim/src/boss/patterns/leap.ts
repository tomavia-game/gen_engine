/**
 * leap: a landing circle (the boss's shadow) follows the player for half the
 * tell, then locks; the boss jumps (a kinematic arc, harmless while
 * airborne) and lands on the mark, striking everything inside it. The mark
 * stays and grows until touchdown. Power 4+ leaps twice.
 */
import { setAnim } from "../../entity";
import type { BossPatternModule } from "../registry";
import { halt, strike, tellReady } from "../../ai/helpers";
import { expireMarks, mainTell, markTell } from "../../ai/kit";
import { atkDamage, restContact } from "../helpers";
import { arenaFloor, arenaOf, bcy, endAll, pcy, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossAttack } from "@gen/spec";

const landR = (b: Entity) => b.w * 0.5 + 1.0;
const FLIGHT = 0.6;

/** Landing point (feet in side view) for the player's current position. */
function target(b: Entity, g: Game): [number, number] {
  const a = arenaOf(b, g);
  const x = Math.max(a.x + b.w * 0.5 + 0.1, Math.min(a.x + a.w - b.w * 0.5 - 0.1, g.player.x));
  if (g.side) {
    if (b.gravity) return [x, arenaFloor(b, g, x)];
    return [x, Math.max(a.y + b.h, pcy(g) + b.h / 2)];
  }
  return [x, Math.max(a.y + b.h * 0.5, Math.min(a.y + a.h - b.h * 0.5, g.player.y))];
}

/** Centre of the boss body when standing at the target. */
const landCY = (g: Game, b: Entity, ty: number) => (g.side ? ty - b.h / 2 : ty);

function tell(b: Entity, g: Game, atk: BossAttack, mul: number): void {
  const p = b.boss!.pat;
  const [tx, ty] = target(b, g);
  p.tx = tx;
  p.ty = ty;
  tellMany(g, b, atk, [["circle", tx, landCY(g, b, ty), landR(b), 0, 0]], mul);
  setAnim(b, "tell");
}

export const leap: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { st: "tell", tx: b.x, ty: b.y, sx: 0, sy: 0, t: 0, n: 0, vol: atk.power >= 4 ? 2 : 1, grav: b.gravity, wait: 0 };
    tell(b, g, atk, 1);
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    expireMarks(b);
    if (p.st === "tell") {
      halt(b, g);
      const tg = mainTell(b);
      if (!tg) return true;
      if (tg.t < 0.5) {
        const [tx, ty] = target(b, g);
        p.tx = tx;
        p.ty = ty;
        tg.x = tx;
        tg.y = landCY(g, b, ty);
      }
      if (!tellReady(tg)) return false;
      endAll(b, FLIGHT + 0.3);
      markTell(b, "circle", tg.x, tg.y, tg.r, 0, 0, FLIGHT);
      p.st = "air";
      p.sx = b.x;
      p.sy = b.y;
      p.t = 0;
      b.gravity = false;
      b.collide = false;
      b.dmg = 0;
      setAnim(b, "jump");
      g.emit({ t: "move_fx", fx: "jump", id: b.id, x: b.x, y: b.y });
      return false;
    }
    if (p.st === "air") {
      p.t += g.dt;
      const f = Math.min(1, p.t / FLIGHT);
      const h = 4 * (2.5 + 0.1 * Math.abs(p.tx - p.sx)) * f * (1 - f);
      b.vx = b.vy = 0;
      b.x = p.sx + (p.tx - p.sx) * f;
      if (g.side) b.y = p.sy + (p.ty - p.sy) * f - h;
      else {
        b.y = p.sy + (p.ty - p.sy) * f;
        b.z = h;
      }
      if (f < 1) return false;
      b.z = 0;
      b.gravity = p.grav;
      b.collide = true;
      b.dmg = restContact(g, b);
      b.telegraphs.length = 0;
      strike(b, g, "circle", b.x, bcy(g, b), landR(b), 0, 0, atkDamage(g, b, atk));
      g.shake(0.4);
      g.emit({ t: "move_fx", fx: "land", id: b.id, x: b.x, y: b.y });
      g.emit({ t: "attack", id: b.id, weapon: b.ref, kind: "leap", x: b.x, y: bcy(g, b), dir: 0, combo: 0 });
      setAnim(b, "attack");
      p.n++;
      if (p.n >= p.vol) return true;
      p.st = "gap";
      p.wait = 0.35;
      return false;
    }
    halt(b, g);
    p.wait -= g.dt;
    if (p.wait <= 0) {
      p.st = "tell";
      tell(b, g, atk, 0.75);
    }
    return false;
  },
  end(b, _atk, g) {
    const p = b.boss!.pat;
    b.z = 0;
    if (p.grav !== undefined) b.gravity = p.grav;
    b.collide = true;
    if (b.boss) b.dmg = restContact(g, b);
  },
};
