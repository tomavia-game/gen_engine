/**
 * teleport_strike: the boss vanishes (hidden: harmless and unhittable),
 * reappears beside the player on the side with more room, shows a circle
 * telegraph around itself and strikes. Stepping away from it during the
 * tell is always enough; its body is harmless until the strike resolves.
 * Power 4+ does it twice.
 */
import { setAnim } from "../../entity";
import type { BossPatternModule } from "../registry";
import { halt, strike, tellReady } from "../../ai/helpers";
import { mainTell, setHidden, spotFree } from "../../ai/kit";
import { atkDamage, restContact } from "../helpers";
import { arenaFloor, arenaOf, bcy, endAll, pcy, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

const VANISH = 0.4;
export const strikeR = (b: Entity) => b.w * 0.5 + 1.4;
const gapTo = (b: Entity) => b.w * 0.5 + 1.6;

function spot(b: Entity, g: Game): [number, number] | null {
  const a = arenaOf(b, g);
  const p = g.player;
  const d = gapTo(b);
  if (g.side) {
    const roomL = p.x - a.x;
    const roomR = a.x + a.w - p.x;
    const order = roomR >= roomL ? [1, -1] : [-1, 1];
    for (const s of order) {
      const x = p.x + s * d;
      if (x - b.w / 2 < a.x || x + b.w / 2 > a.x + a.w) continue;
      const y = b.gravity ? arenaFloor(b, g, x) : pcy(g) + b.h / 2;
      if (spotFree(g, x, y, b.w, b.h, b.mask)) return [x, y];
    }
    return null;
  }
  const start = Math.floor(g.rand() * 8);
  for (let k = 0; k < 8; k++) {
    const ang = ((start + k) / 8) * Math.PI * 2;
    const x = p.x + Math.cos(ang) * d;
    const y = p.y + Math.sin(ang) * d;
    if (x - b.w / 2 < a.x || x + b.w / 2 > a.x + a.w || y - b.h / 2 < a.y || y + b.h / 2 > a.y + a.h) continue;
    if (spotFree(g, x, y, b.w, b.h, b.mask)) return [x, y];
  }
  return null;
}

export const teleport_strike: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { st: "out", t: VANISH, n: 0, vol: atk.power >= 4 ? 2 : 1 };
    setHidden(b, true, restContact(g, b));
    g.emit({ t: "move_fx", fx: "dash", id: b.id, x: b.x, y: b.y });
    void atk;
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    if (p.st === "out") {
      p.t -= g.dt;
      if (p.t > 0) return false;
      const s = spot(b, g);
      if (s) {
        b.x = s[0];
        b.y = s[1];
      }
      // Harmless to touch until its strike resolves: it may pop in where the player is heading.
      setHidden(b, false, 0);
      g.emit({ t: "move_fx", fx: "dash", id: b.id, x: b.x, y: b.y });
      b.facing = g.player.x >= b.x ? 1 : -1;
      p.st = "tell";
      tellMany(g, b, atk, [["circle", b.x, bcy(g, b), strikeR(b), 0, 0]], p.n ? 0.8 : 1);
      return false;
    }
    if (p.st === "tell") {
      const tg = mainTell(b);
      if (!tg) return true;
      tg.x = b.x;
      tg.y = bcy(g, b);
      if (!tellReady(tg)) return false;
      endAll(b, 0.15);
      strike(b, g, "circle", b.x, bcy(g, b), strikeR(b), 0, 0, atkDamage(g, b, atk));
      g.emit({ t: "attack", id: b.id, weapon: b.ref, kind: "teleport_strike", x: b.x, y: bcy(g, b), dir: 0, combo: 0 });
      setAnim(b, "attack");
      b.dmg = restContact(g, b);
      p.n++;
      if (p.n >= p.vol) return true;
      p.st = "gap";
      p.t = 0.35;
      return false;
    }
    p.t -= g.dt;
    if (p.t <= 0) {
      p.st = "out";
      p.t = VANISH;
      setHidden(b, true, restContact(g, b));
    }
    return false;
  },
  end(b, _atk, g) {
    setHidden(b, false, restContact(g, b));
  },
};
