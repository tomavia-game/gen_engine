/**
 * mugging: a bystander is held up by a thief. Defeat the thief and the victim pays the
 * reward. The thief is an ordinary hostile of the district (no faction, so stopping them
 * is no crime); the victim stands and pleads. Missed when the victim is hurt or time runs out.
 */
import type { EventImpl } from "./kit";
import { eventHostile, eventPed, hostilePool, part, pointNear, reward, specHasHostiles, weakest } from "./kit";
import { hostileSpawnOk } from "../../core";
import { say } from "../say";
import { SAY, pedCalled, sentence, whereFrom } from "../texts";

export const MUGGING: EventImpl = {
  label: "Mugging",
  hostile: true,
  unfit(spec) {
    if (!spec.peds?.length) return "it needs pedestrians (peds) to rob";
    return specHasHostiles(spec) ? "" : "it needs an enemy outside the law and crews to play the thief";
  },
  start(g, ev) {
    const pool = hostilePool(g, ev.x, ev.y);
    if (!pool.length) return false;
    const victim = eventPed(g, ev, ev.x, ev.y);
    if (!victim) return false;
    const at = pointNear(g, ev.x, ev.y, 1.5, (x, y) => hostileSpawnOk(g, x, y));
    const thief = at ? eventHostile(g, ev, weakest(g, pool), at.x, at.y) : null;
    if (!thief) return false;
    ev.n.victim = victim.id;
    ev.n.thief = thief.id;
    say(g, victim, pedCalled(g, victim.ref), SAY.plea);
    return true;
  },
  tick(g, ev) {
    const victim = part(g, ev.n.victim);
    if (!victim || victim.ai.lf !== "hold") return "missed";
    const thief = part(g, ev.n.thief);
    if (!thief) {
      say(g, victim, pedCalled(g, victim.ref), SAY.thanks);
      ev.n.paid = reward(g);
      return "done";
    }
    // Pleading again every few seconds while the player is on the way.
    if (!victim.say && g.d.state.tick % 240 === 0) say(g, victim, pedCalled(g, victim.ref), SAY.plea);
    return "run";
  },
  text(g, ev) {
    return sentence(`Someone is being robbed ${whereFrom(g, ev.x, ev.y)}. Stop the thief`);
  },
  doneText: () => "You stopped the thief.",
  missedText: () => "The thief got away.",
};
