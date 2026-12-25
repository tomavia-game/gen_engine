import { LIFE } from "@gen/spec";
import { setAnim } from "../../../entity";
import { steer } from "../../../ai/helpers";
import { moveBody } from "../../../world/collide";
import type { EventImpl } from "./kit";
import { eventHostile, hostilePool, part, pick, pointNear, reward, specHasHostiles } from "./kit";
import { hostileSpawnOk } from "../../core";
import { enemyPlural, sentence, whereFrom } from "../texts";

const CLOSE = 18;
const AGGRO = 22;

export const AMBUSH: EventImpl = {
  label: "Ambush",
  hostile: true,
  unfit(spec) {
    return specHasHostiles(spec) ? "" : "it needs an enemy outside the law and crews to ambush the player";
  },
  start(g, ev) {
    const pool = hostilePool(g, ev.x, ev.y);
    if (!pool.length) return false;
    const ref = pick(g, pool);
    ev.s.who = ref;
    for (let i = 0; i < LIFE.ambushSize; i++) {
      const at = pointNear(g, ev.x, ev.y, 3, (x, y) => hostileSpawnOk(g, x, y));
      if (!at) continue;
      const e = eventHostile(g, ev, ref, at.x, at.y);
      if (e) e.ai.aggro = Math.max(e.ai.aggro ?? 0, AGGRO);
    }
    return ev.ids.length > 0;
  },
  tick(g, ev) {
    const p = g.player;
    let left = 0;
    let far = true;
    for (const id of ev.ids) {
      const e = part(g, id);
      if (!e) continue;
      left++;
      const d = Math.hypot(p.x - e.x, p.y - e.y);
      if (d < 70) far = false;
      if (d > CLOSE && !e.telegraphs.length) {
        steer(e, g, p.x, p.y, e.ai.speed ?? 3);
        moveBody(g.grid, null, e, e.vx * g.dt, e.vy * g.dt);
        setAnim(e, "move");
      }
    }
    if (!left) {
      ev.n.paid = reward(g);
      return "done";
    }
    return far ? "missed" : "run";
  },
  text(g, ev) {
    return sentence(`${enemyPlural(g, ev.s.who ?? "")} are closing in ${whereFrom(g, ev.x, ev.y)}. Fight them off or get away`);
  },
  doneText: () => "You beat the attackers.",
  missedText: () => "You got away from the attackers.",
};
