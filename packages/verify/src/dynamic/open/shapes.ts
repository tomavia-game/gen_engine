import { Flag, NO_INPUT, SHAPE_FLAG, caseClueFlag, caseOf, heistKnowFlag, heistOf, holdOf, type CaseShape, type EntityView, type HeistShape, type HoldShape, type Objective } from "@gen/spec";
import { nextPurchase, shapeCommand, unsure, wantedWay } from "../shape";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

type Go = Extract<Goal, { kind: "go" }>;

const GUARD_STEP = 6;
const COMMAND_EVERY = 30;

function goTo(bot: OpenBot, ref: string, why: string, r = 1.2): Go | null {
  const at = bot.body.know.anchor(ref)[0] ?? bot.body.know.anchor(`door:${ref}`)[0];
  return at ? { kind: "go", area: at.area, x: at.x, y: at.y, r, why, feet: true } : null;
}

function talkTo(bot: OpenBot, npc: string, why: string): Goal | null {
  const e = bot.state.entities.find((x) => x.kind === "npc" && x.ref === npc);
  if (e) return { kind: "talk", area: bot.state.areaId, npc, x: e.x, y: e.y, why };
  const p = bot.body.know.placements(npc, "npc")[0];
  return p ? { kind: "talk", area: p.area, npc, x: p.spawn.x, y: p.spawn.y, why } : null;
}

function lookAt(bot: OpenBot, ref: string, why: string): Goal | null {
  const p = bot.body.know.placements(ref, "object")[0];
  return p ? { kind: "use", area: p.area, ref, x: p.spawn.x, y: p.spawn.y, why } : null;
}

function nearest(bot: OpenBot, goals: (Goal | null)[]): Goal | null {
  const me = bot.me();
  const far = (g: Goal) => ("x" in g ? (g.area === bot.state.areaId ? 0 : 1e4) + Math.hypot(g.x - me.x, g.y - me.y) : 1e6);
  return goals.filter((g): g is Goal => !!g).sort((a, b) => far(a) - far(b))[0] ?? null;
}

function command(bot: OpenBot): boolean {
  const c = shapeCommand(bot.body);
  if (!c || bot.state.tick - bot.shapeAt < COMMAND_EVERY) return false;
  bot.shapeAt = bot.state.tick;
  bot.step({ ...NO_INPUT, ui: c });
  return true;
}

function heistGoal(bot: OpenBot, h: HeistShape): Goal | null {
  if (bot.state.flags[SHAPE_FLAG.heistWay]) return null;
  const known = (id: string) => bot.state.flags[heistKnowFlag(id)];
  const learn = bot.body.style.hasty ? [] : h.intel.filter((i) => !known(i.id));
  if (learn.length) {
    return nearest(bot, learn.map((i) => {
      const why = `learn ${i.name}`;
      if (!i.from) return goTo(bot, i.at || i.region, why);
      return bot.spec.npcs.some((n) => n.id === i.from) ? talkTo(bot, i.from, why) : lookAt(bot, i.from, why);
    }));
  }
  const way = wantedWay(bot.spec, bot.body.style);
  if (command(bot)) return { kind: "skill", name: "approach", why: `go in by ${way.id}` };
  return goTo(bot, `way:${way.id}`, `the way in called ${way.id}`) ?? goTo(bot, `to:${h.place}`, `the way into ${h.place}`);
}

function caseGoal(bot: OpenBot, c: CaseShape, flag: string): Goal | null {
  const has = (id: string) => !!bot.state.flags[caseClueFlag(id)];
  const clue = () => nearest(bot, c.clues.filter((x) => !has(x.id) && (!x.after || has(x.after))).map((x) => {
    const why = `find ${x.id}`;
    return x.from === "person" ? talkTo(bot, x.ref, why) : x.from === "thing" ? lookAt(bot, x.ref, why) : goTo(bot, x.ref, why);
  }));
  if (flag === SHAPE_FLAG.caseReady) return clue();
  const more = unsure(c, bot.state, bot.body.style) ? clue() : null;
  if (more) return more;
  if (command(bot)) return { kind: "skill", name: "accuse", why: "say who did it" };
  return talkTo(bot, c.hearer, "say who did it");
}

function holdGoal(bot: OpenBot, h: HoldShape): Goal | null {
  const st = bot.state;
  if (bot.area().regionId !== h.region) return lookAt(bot, h.heart, `defend ${h.heart}`);
  const heart = bot.area().anchors.hold_heart;
  if (!heart) return null;
  if (command(bot)) return { kind: "skill", name: "hold", why: "build or begin" };
  const buy = nextPurchase(bot.spec, st, bot.body.style);
  if (buy) return { kind: "go", area: st.areaId, x: buy.pad.x, y: buy.pad.y, r: 0.6, why: `build at ${buy.pad.id}`, feet: true };
  const gap = (e: EntityView) => Math.hypot(e.x - heart.x, e.y - heart.y);
  const foe = st.entities.filter((e) => e.kind === "enemy" && e.hp > 0 && (e.flags & Flag.Hostile) !== 0).sort((a, b) => gap(a) - gap(b))[0];
  if (foe && gap(foe) > GUARD_STEP && (st.shape?.kind === "hold" ? st.shape.left : 0) > 0) return { kind: "go", area: st.areaId, x: heart.x, y: heart.y, r: 2, why: `defend ${h.heart}`, feet: true };
  if (foe) return { kind: "hunt", area: st.areaId, refs: [...new Set(st.entities.filter((e) => e.kind === "enemy").map((e) => e.ref))], x: foe.x, y: foe.y, why: `defend ${h.heart}` };
  return { kind: "hold", area: st.areaId, x: heart.x, y: heart.y + 1.5, why: `defend ${h.heart}` };
}

export function shapeGoal(bot: OpenBot, o: Objective): Goal | null {
  if (o.type !== "choice") return null;
  const heist = heistOf(bot.spec), mystery = caseOf(bot.spec), hold = holdOf(bot.spec);
  if (heist && o.ref === SHAPE_FLAG.heistWay) return heistGoal(bot, heist);
  if (mystery && (o.ref === SHAPE_FLAG.caseReady || o.ref === SHAPE_FLAG.caseNamed)) return caseGoal(bot, mystery, o.ref);
  if (hold && o.ref === SHAPE_FLAG.holdDone) return holdGoal(bot, hold);
  return null;
}

export function defendGoal(bot: OpenBot, o: Objective): Goal | null {
  if (o.type !== "defend") return null;
  const st = bot.state;
  const at = st.entities.find((e) => e.kind === "object" && e.ref === o.ref) ?? bot.body.know.placements(o.ref, "object")[0]?.spawn;
  const area = st.entities.some((e) => e.kind === "object" && e.ref === o.ref) ? st.areaId : bot.body.know.placements(o.ref, "object")[0]?.area;
  if (!at || !area) return null;
  const gap = (e: EntityView) => Math.hypot(e.x - at.x, e.y - at.y);
  const foe = area === st.areaId ? st.entities.filter((e) => e.kind === "enemy" && e.hp > 0 && (e.flags & Flag.Hostile) !== 0 && gap(e) < GUARD_STEP * 2).sort((a, b) => gap(a) - gap(b))[0] : undefined;
  if (foe) return { kind: "hunt", area, refs: [...new Set(st.entities.filter((e) => e.kind === "enemy").map((e) => e.ref))], x: foe.x, y: foe.y, why: `defend ${o.ref}` };
  return { kind: "hold", area, x: at.x, y: at.y + 1.5, why: `defend ${o.ref}` };
}
