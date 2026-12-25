import {
  BUILD_COST, CASE, HOLD, SHAPE_FLAG, caseClueFlag, caseOf, clockLostFlag, clockOf, heistKnowFlag, heistOf, heistOpenFlag, holdOf, momentsInOrder, type CaseShape, type ClockShape, type HeistShape, type HoldShape, type DialogueView, type GameSpec, type SimState, type UiCommand,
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
  builds?: readonly string[];
  desert?: boolean;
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

const CHASE_LAST = 3;
const GUARD_STEP = 5;

const WANTED = ["turret", "source", "wall", "turret", "trap", "lamp", "wall", "mender", "turret", "lure", "trap", "wall"];

export interface Purchase {
  pad: { id: string; x: number; y: number };
  build: string;
}

export function nextPurchase(spec: GameSpec, st: SimState, style: ShapeStyle): Purchase | null {
  const v = st.shape;
  const h = holdOf(spec);
  if (v?.kind !== "hold" || !h || v.state !== "build") return null;
  const cost = (id: string) => BUILD_COST[h.builds.find((b) => b.id === id)!.cost as 1 | 2 | 3 | 4 | 5];
  const allowed = h.builds.filter((b) => !style.builds || style.builds.includes(b.kind));
  const hurt = v.pads.find((p) => p.built && p.hp < 0.6 && Math.ceil(cost(p.built) * HOLD.repair * (1 - p.hp)) <= v.material);
  if (hurt) return { pad: hurt, build: hurt.built };
  const free = v.pads.filter((p) => !p.built);
  const have = v.pads.filter((p) => p.built).map((p) => h.builds.find((b) => b.id === p.built)!.kind as string);
  if (!free.length || !allowed.length) return null;
  const left = [...have];
  const kinds = WANTED.filter((k) => {
    const i = left.indexOf(k);
    if (i >= 0) left.splice(i, 1);
    return i < 0 && allowed.some((b) => b.kind === k) && !(k === "source" && v.round > v.of - 2);
  });
  const kind = kinds.find((k) => allowed.some((b) => b.kind === k && cost(b.id) <= v.material));
  const build = allowed.filter((b) => b.kind === kind && cost(b.id) <= v.material).sort((a, b) => b.cost - a.cost)[0];
  if (!build) return null;
  const at = v.from[0] ?? free[0]!;
  const gap = (p: { x: number; y: number }) => Math.hypot(p.x - at.x, p.y - at.y);
  const pads = [...free].sort((a, b) => gap(a) - gap(b));
  return { pad: build.kind === "source" ? pads[pads.length - 1]! : pads[0]!, build: build.id };
}

function holdTask(brain: Brain, h: HoldShape, flag: string, depth: number, why: string): Task | null {
  if (flag !== SHAPE_FLAG.holdDone) return null;
  if (brain.host.know.regionOf(brain.st.areaId) !== h.region) return brain.forObjective({ type: "reach", ref: h.region, to: "", n: 1 }, depth + 1);
  const area = brain.st.areaId;
  const p = brain.playerPos();
  if (brain.host.style.desert) return { kind: "hold", area, x: p.x, y: p.y, why: CLOCK_WAIT };
  const buy = nextPurchase(brain.spec, brain.st, brain.host.style);
  if (buy) return { kind: "go", area, x: buy.pad.x, y: buy.pad.y, r: 1.2, why: `${why}: build` };
  const heart = brain.host.know.world.areas[area]!.anchors.hold_heart!;
  const foe = brain.st.entities.filter((e) => e.kind === "enemy" && e.hp > 0).sort((a, b) => Math.hypot(a.x - heart.x, a.y - heart.y) - Math.hypot(b.x - heart.x, b.y - heart.y))[0];
  if (foe && (brain.st.shape?.kind === "hold" ? brain.st.shape.left : 0) <= CHASE_LAST && Math.hypot(foe.x - heart.x, foe.y - heart.y) > GUARD_STEP) return { kind: "go", area, x: foe.x, y: foe.y, r: 1, why: "meet the attackers" };
  return { kind: "hold", area, x: heart.x, y: heart.y, why: `defend ${h.heart}` };
}

function holdCommand(bot: Bot): UiCommand | null {
  const v = bot.state.shape;
  if (v?.kind !== "hold" || v.state !== "build" || bot.style.desert) return null;
  const buy = nextPurchase(bot.spec, bot.state, bot.style);
  if (buy) return v.at === buy.pad.id ? { type: "raise", pad: buy.pad.id, build: buy.build } : null;
  const heart = bot.know.world.areas[bot.state.areaId]?.anchors.hold_heart;
  const p = bot.brain.playerPos();
  return heart && Math.hypot(heart.x - p.x, heart.y - p.y) < 4 && bot.state.player.hp > bot.state.player.maxHp * 0.5 ? { type: "begin_round" } : null;
}

export function shapeTask(brain: Brain, flag: string, depth: number, why: string): Task | null {
  const heist = heistOf(brain.spec);
  if (heist) return heistTask(brain, heist, flag, depth, why);
  const hold = holdOf(brain.spec);
  if (hold) return holdTask(brain, hold, flag, depth, why);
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
  if (v.kind === "hold") return holdCommand(bot);
  if (v.kind === "clock") return v.mode === "loop" && clockWaits(bot.task) && v.moments.some((m) => m.state === "happened") ? { type: "begin_round" } : null;
  if (v.kind === "case") {
    return v.ready && v.here && !v.named && !unsure(caseOf(bot.spec)!, bot.state, bot.style) ? { type: "accuse", npc: suspect(bot) } : null;
  }
  return null;
}

export function shapeChoice(bot: Bot, d: DialogueView): number | null {
  if (d.id === "approach") return chooseTheWay(bot) && d.name === wantedWay(bot.spec, bot.style).name && d.choices[0]!.enabled ? 0 : d.choices.length - 1;
  if (d.id === "build") return d.choices.length - 1;
  if (d.id === "accuse") {
    if (unsure(caseOf(bot.spec)!, bot.state, bot.style)) return d.choices.length - 1;
    const i = caseOf(bot.spec)?.suspects.indexOf(suspect(bot)) ?? -1;
    return i >= 0 ? i : d.choices.length - 1;
  }
  return null;
}
