import {
  CASE, SHAPE_FLAG, caseClueFlag, caseOf, clockLostFlag, clockOf, heistKnowFlag, heistOf, heistOpenFlag, momentsInOrder, type CaseShape, type ClockShape, type HeistShape, type DialogueView, type GameSpec, type SimState, type UiCommand,
} from "@gen/spec";
import type { Bot } from "./bot";
import type { Brain } from "./brain";
import type { Task } from "./types";

export interface ShapeStyle {
  accuse?: string;
  hasty?: boolean;
  allClues?: boolean;
  way?: string;
  save?: readonly string[];
  idleDays?: number;
}

export const CLOCK_WAIT = "let the clock run";
export const clockWaits = (t: Task): boolean => t.kind === "hold" && t.why === CLOCK_WAIT;

export function shapeWants(spec: GameSpec, style: ShapeStyle, flag: string): boolean {
  const c = clockOf(spec);
  return !!c && (c.keep.includes(flag) || c.moments.some((m) => m.saved === flag && (!style.save || style.save.includes(m.id))));
}

export function nearestTask(brain: Brain, tasks: readonly Task[]): Task | null {
  const here = brain.st.areaId;
  const p = brain.playerPos();
  let best: Task | null = null;
  let cost = Infinity;
  for (const t of tasks) {
    if (t.kind === "stuck") continue;
    const at = "x" in t ? t : null;
    const hops = t.area === here ? 0 : brain.host.know.route(here, t.area)?.length ?? 99;
    const d = hops * 1000 + (hops || !at ? 0 : Math.hypot(at.x - p.x, at.y - p.y));
    if (d < cost) (best = t), (cost = d);
  }
  return best ?? tasks[0] ?? null;
}

export function goTo(brain: Brain, ref: string, why: string, depth: number, r = 1.5): Task | null {
  const lm = brain.host.know.anchor(ref)[0];
  return lm ? brain.ensure({ kind: "go", area: lm.area, x: lm.x, y: lm.y, r, why }, depth) : null;
}

function clueTask(brain: Brain, s: CaseShape, depth: number, why: string): Task | null {
  const has = (id: string) => !!brain.st.flags[caseClueFlag(id)];
  const open = s.clues.filter((c) => !has(c.id) && (!c.after || has(c.after)));
  return nearestTask(brain, open.map((c) => {
    if (c.from === "person") return brain.talkTo(c.ref, why, depth);
    if (c.from === "thing") return brain.useObject(c.ref, why, depth);
    return goTo(brain, c.ref, why, depth) ?? brain.forObjective({ type: "reach", ref: c.ref, to: "", n: 1 }, depth);
  }));
}

export function unsure(s: CaseShape, st: SimState, style: ShapeStyle): boolean {
  const v = st.shape;
  if (v?.kind !== "case" || v.clues.length >= s.clues.length) return false;
  if (style.allClues) return true;
  if (style.hasty || style.accuse) return false;
  const rank = v.suspects.filter((x) => !x.cleared).map((x) => x.points).sort((a, b) => b - a);
  return (rank[0] ?? 0) < CASE.minOnCulprit || rank[0] === rank[1];
}

function intelTask(brain: Brain, h: HeistShape, depth: number, why: string): Task | null {
  if (brain.host.style.hasty) return null;
  const left = h.intel.filter((i) => !brain.st.flags[heistKnowFlag(i.id)]);
  return nearestTask(brain, left.map((i) => {
    if (i.from) return brain.spec.npcs.some((n) => n.id === i.from) ? brain.talkTo(i.from, why, depth) : brain.useObject(i.from, why, depth);
    return goTo(brain, i.at, why, depth) ?? brain.forObjective({ type: "reach", ref: i.region, to: "", n: 1 }, depth);
  }));
}

export function wantedWay(spec: GameSpec, style: ShapeStyle): HeistShape["approaches"][number] {
  const list = heistOf(spec)!.approaches;
  return list.find((a) => a.id === style.way) ?? list.find((a) => !a.item) ?? list[0]!;
}

function heistTask(brain: Brain, h: HeistShape, flag: string, depth: number, why: string): Task | null {
  if (flag === SHAPE_FLAG.heistOut) {
    if (!brain.st.flags[SHAPE_FLAG.heistTrouble]) return brain.acquire(h.target, 1, depth + 1, why);
    return brain.forObjective({ type: "reach", ref: h.out, to: "", n: 1 }, depth + 1);
  }
  if (flag !== SHAPE_FLAG.heistWay && !h.approaches.some((a) => heistOpenFlag(a.id) === flag)) return null;
  if (brain.st.flags[SHAPE_FLAG.heistWay]) return null;
  const way = wantedWay(brain.spec, brain.host.style);
  if (way.item && !brain.has(way.item)) return brain.acquire(way.item, 1, depth + 1, why);
  const intel = intelTask(brain, h, depth, why);
  if (intel) return intel;
  for (const [area, a] of Object.entries(brain.host.know.world.areas)) {
    const e = area === h.place ? undefined : a.exits.find((x) => x.gate?.ref === heistOpenFlag(way.id));
    const at = e && (a.anchors[`way:${way.id}`] ?? a.anchors[`to:${h.place}`]);
    if (at) return brain.ensure({ kind: "go", area, x: at.x, y: at.y, r: 1.5, why }, depth);
  }
  return null;
}

function clockTask(brain: Brain, c: ClockShape, flag: string, depth: number, why: string): Task | null {
  const v = brain.st.shape;
  const at = brain.playerPos();
  const wait: Task = { kind: "hold", area: brain.st.areaId, x: at.x, y: at.y, why: CLOCK_WAIT };
  if (c.moments.some((m) => clockLostFlag(m.id) === flag)) return wait;
  if (flag !== SHAPE_FLAG.clockOver && flag !== SHAPE_FLAG.clockBroken) return null;
  if (v?.kind === "clock" && v.round <= (brain.host.style.idleDays ?? 0)) return wait;
  const want = brain.host.style.save;
  const open = momentsInOrder(c).filter((m) => m.saved && !(v?.kind === "clock" && v.moments.some((x) => x.id === m.id && x.state !== "ahead")));
  const order = want ? open.filter((m) => want.includes(m.id)).sort((a, b) => want.indexOf(a.id) - want.indexOf(b.id)) : open;
  const learn = c.keep.filter((k) => !brain.st.flags[k] && !brain.has(k)).map((k) => ({ flag: k, why: `${why}: learn ${k}` }));
  const saves = order.map((m) => ({ flag: m.saved, why: `${why}: in time for ${m.id}` }));
  const lost = v?.kind === "clock" && v.moments.some((m) => m.state === "happened");
  for (const x of lost ? [...learn, ...saves] : [...saves, ...learn]) {
    const t = brain.spec.items.some((i) => i.id === x.flag) ? brain.acquire(x.flag, 1, depth + 1, x.why) : brain.setFlag(x.flag, depth + 1, x.why);
    if (t.kind !== "stuck" && !clockWaits(t)) return t;
  }
  return wait;
}

export function shapeTask(brain: Brain, flag: string, depth: number, why: string): Task | null {
  const heist = heistOf(brain.spec);
  if (heist) return heistTask(brain, heist, flag, depth, why);
  const clock = clockOf(brain.spec);
  if (clock) return clockTask(brain, clock, flag, depth, why);
  const mystery = caseOf(brain.spec);
  if (mystery) {
    if (flag === SHAPE_FLAG.caseReady) return clueTask(brain, mystery, depth, why);
    if (flag === SHAPE_FLAG.caseNamed) return (unsure(mystery, brain.st, brain.host.style) ? clueTask(brain, mystery, depth, why) : null) ?? brain.talkTo(mystery.hearer, why, depth);
  }
  return null;
}

function suspect(bot: Bot): string {
  const v = bot.state.shape;
  if (v?.kind !== "case") return "";
  if (bot.style.accuse) return bot.style.accuse;
  const left = v.suspects.filter((s) => !s.cleared);
  return [...(left.length ? left : v.suspects)].sort((a, b) => b.points - a.points)[0]!.npc;
}

function chooseTheWay(bot: Bot): UiCommand | null {
  const h = heistOf(bot.spec)!;
  const way = wantedWay(bot.spec, bot.style);
  if (bot.state.flags[SHAPE_FLAG.heistWay] || bot.state.areaId === h.place) return null;
  if (way.item && !(bot.state.player.inventory[way.item]! > 0)) return null;
  if (!bot.style.hasty && h.intel.some((i) => !bot.state.flags[heistKnowFlag(i.id)])) return null;
  const a = bot.know.world.areas[bot.state.areaId]!;
  const at = a.exits.some((e) => e.gate?.ref === heistOpenFlag(way.id)) && (a.anchors[`way:${way.id}`] ?? a.anchors[`to:${h.place}`]);
  return at && Math.hypot(at.x - bot.brain.playerPos().x, at.y - bot.brain.playerPos().y) < 3 ? { type: "approach", id: way.id } : null;
}

export function shapeCommand(bot: Bot): UiCommand | null {
  const v = bot.state.shape;
  if (!v) return null;
  if (v.kind === "heist") return chooseTheWay(bot);
  if (v.kind === "clock") return v.mode === "loop" && clockWaits(bot.task) && v.moments.some((m) => m.state === "happened") ? { type: "begin_round" } : null;
  if (v.kind === "case") {
    return v.ready && v.here && !v.named && !unsure(caseOf(bot.spec)!, bot.state, bot.style) ? { type: "accuse", npc: suspect(bot) } : null;
  }
  return null;
}

export function shapeChoice(bot: Bot, d: DialogueView): number | null {
  if (d.id === "approach") return chooseTheWay(bot) && d.name === wantedWay(bot.spec, bot.style).name && d.choices[0]!.enabled ? 0 : d.choices.length - 1;
  if (d.id === "accuse") {
    if (unsure(caseOf(bot.spec)!, bot.state, bot.style)) return d.choices.length - 1;
    const i = caseOf(bot.spec)?.suspects.indexOf(suspect(bot)) ?? -1;
    return i >= 0 ? i : d.choices.length - 1;
  }
  return null;
}
