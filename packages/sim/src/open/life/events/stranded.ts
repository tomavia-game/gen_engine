import { Flag, LIFE, MISSION, type GameSpec } from "@gen/spec";
import { setFlag } from "../../../entity";
import type { EventImpl } from "./kit";
import { eventPed, reward } from "./kit";
import { say } from "../say";
import { SAY, pedCalled, sentence, whereFrom } from "../texts";
import { definite } from "../../../guide/words";

export const STRANDED: EventImpl = {
  label: "Someone needs a ride",
  hostile: false,
  unfit(spec: GameSpec) {
    return spec.peds?.length ? "" : "it needs pedestrians (peds) to be the one asking";
  },
  start(g, ev) {
    const o = g.area.open;
    if (!o) return false;
    const dests = o.pois.filter((p) => {
      const d = Math.hypot((p.door?.x ?? p.x) - ev.x, (p.door?.y ?? p.y) - ev.y);
      return !!p.name && d >= LIFE.strandedMin && d <= LIFE.strandedMax;
    });
    if (!dests.length) return false;
    const dest = dests[Math.floor(g.rand() * dests.length) % dests.length]!;
    const e = eventPed(g, ev, ev.x, ev.y);
    if (!e) return false;
    ev.n.who = e.id;
    ev.n.dx = dest.door?.x ?? dest.x;
    ev.n.dy = dest.door?.y ?? dest.y;
    ev.s.dest = dest.name;
    return true;
  },
  tick(g, ev) {
    const e = g.get(ev.n.who ?? 0);
    if (!e || !e.alive) return "missed";
    const st = e.ai.lf as string;
    if (st !== "hold" && st !== "follow") return "missed";
    if (st === "hold" && !e.say && !ev.n.asked && Math.hypot(g.player.x - e.x, g.player.y - e.y) < 6) {
      ev.n.asked = 1;
      say(g, e, pedCalled(g, e.ref), SAY.stranded(ev.s.dest ?? ""));
    }
    if (st === "follow") {
      const x = e.ai.riding ? g.player.x : e.x;
      const y = e.ai.riding ? g.player.y : e.y;
      if (Math.hypot(x - ev.n.dx!, y - ev.n.dy!) <= MISSION.arriveRadius + 1.5) {
        if (e.ai.riding) {
          e.ai.riding = 0;
          setFlag(e, Flag.Hidden, false);
          e.x = g.player.x + 1;
          e.y = g.player.y;
        }
        say(g, e, pedCalled(g, e.ref), SAY.arrived);
        ev.n.paid = reward(g);
        return "done";
      }
    }
    return "run";
  },
  acts(g, ev, e) {
    if (e.id !== ev.n.who || e.ai.lf !== "hold") return [];
    return [{ id: "help", label: `Take ${pedCalled(g, e.ref)} to ${definite(ev.s.dest ?? "")}` }];
  },
  act(g, ev, e, id) {
    if (id !== "help" || e.id !== ev.n.who || e.ai.lf !== "hold") return;
    e.ai.lf = "follow";
    ev.st = "follow";
    ev.t = Math.max(ev.t, LIFE.eventSeconds);
    ev.x = ev.n.dx!;
    ev.y = ev.n.dy!;
    say(g, e, pedCalled(g, e.ref), SAY.follow);
  },
  text(g, ev) {
    if (ev.st === "follow") return sentence(`Take them to ${definite(ev.s.dest ?? "")}, ${whereFrom(g, ev.x, ev.y).replace(/^to the /, "")}. They will pay you there`);
    return sentence(`Someone ${whereFrom(g, ev.x, ev.y)} needs to get to ${definite(ev.s.dest ?? "")}. Go to them and offer to take them there`);
  },
  doneText: (_g, ev) => `You took them to ${definite(ev.s.dest ?? "")} and they paid you.`,
  missedText: () => "The person who needed a ride has left.",
};
