/**
 * supply_drop: a crate (a pickup) lands out of sight and is marked on the map; a pair of
 * hostiles starts LIFE.rivalLead tiles farther out and heads for it too. Picking it up
 * first is the reward (money, or the most useful thing the game has). Missed when a rival
 * reaches it first or time runs out.
 */
import { ECONOMY, LIFE, type GameSpec } from "@gen/spec";
import { setAnim } from "../../../entity";
import type { Game } from "../../../game";
import { steer } from "../../../ai/helpers";
import { moveBody } from "../../../world/collide";
import { spawnPickup } from "../../../spawn";
import type { EventImpl } from "./kit";
import { eventHostile, hostilePool, part, pick, pointNear, PIN } from "./kit";
import { hostileSpawnOk, pin } from "../../core";
import { currency } from "../../crime/economy";
import { enemyPlural, sentence, whereFrom } from "../texts";

/** What the crate holds: money where there is a currency, else ammo, a consumable or a material. */
export function crateItem(spec: GameSpec): { item: string; n: number } | null {
  const cur = spec.progression.currency || spec.items.find((i) => i.kind === "currency")?.id || "";
  if (cur) {
    const per = Math.max(1, spec.items.find((i) => i.id === cur)?.n || 1);
    return { item: cur, n: Math.max(1, Math.round(ECONOMY.reward[LIFE.eventReward]! / per)) };
  }
  for (const kind of ["ammo", "consumable", "material"]) {
    const it = spec.items.find((i) => i.kind === kind);
    if (it) return { item: it.id, n: kind === "material" ? 4 : 1 };
  }
  return null;
}

export const SUPPLY_DROP: EventImpl = {
  label: "Supply crate",
  hostile: false,
  unfit(spec) {
    return crateItem(spec) ? "" : "it needs a currency, ammo, a consumable or a material to put in the crate";
  },
  start(g, ev) {
    const c = crateItem(g.spec);
    if (!c) return false;
    const crate = spawnPickup(g, c.item, ev.x, ev.y, c.n);
    if (!crate) return false;
    crate.ai.lfEvt = ev.kind;
    pin(crate, PIN);
    ev.ids.push(crate.id);
    ev.n.crate = crate.id;
    // Rivals farther out on the far side, when the game has anyone to send.
    const pool = hostilePool(g, ev.x, ev.y);
    if (pool.length) {
      const ref = pick(g, pool);
      ev.s.who = ref;
      const p = g.player;
      const dx = ev.x - p.x;
      const dy = ev.y - p.y;
      const m = Math.hypot(dx, dy) || 1;
      const fx = ev.x + (dx / m) * LIFE.rivalLead;
      const fy = ev.y + (dy / m) * LIFE.rivalLead;
      for (let i = 0; i < 2; i++) {
        const at = pointNear(g, fx, fy, 3, (x, y) => hostileSpawnOk(g, x, y));
        if (at) eventHostile(g, ev, ref, at.x, at.y);
      }
    }
    return true;
  },
  tick(g, ev) {
    const crate = g.get(ev.n.crate ?? 0);
    if (!crate) {
      // Gone: the player picked it up, or a rival did (we removed it below).
      return ev.st === "taken" ? "missed" : "done";
    }
    for (const id of ev.ids) {
      if (id === ev.n.crate) continue;
      const e = part(g, id);
      if (!e) continue;
      const d = Math.hypot(crate.x - e.x, crate.y - e.y);
      if (d < 1.2) {
        ev.st = "taken";
        g.remove(crate);
        return "missed";
      }
      // Heading for the crate until the player is close; then their own AI fights.
      const dp = Math.hypot(g.player.x - e.x, g.player.y - e.y);
      if (dp > 10 && !e.telegraphs.length) {
        steer(e, g, crate.x, crate.y, (e.ai.speed ?? 3) * 0.7);
        moveBody(g.grid, null, e, e.vx * g.dt, e.vy * g.dt);
        setAnim(e, "move");
      }
    }
    return "run";
  },
  text(g, ev) {
    const rivals = ev.s.who ? ` before the ${enemyPlural(g, ev.s.who)} do` : "";
    return sentence(`A supply crate came down ${whereFrom(g, ev.x, ev.y)}. Get to it${rivals}`);
  },
  doneText: () => "You got the supply crate.",
  missedText: (g: Game, ev) => (ev.st === "taken" && ev.s.who ? `The ${enemyPlural(g, ev.s.who)} got the crate.` : "Nobody came for the crate in time; it is gone."),
};
