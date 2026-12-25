import {
  CLOCK_DAY_VAR, CLOCK_PLAN, SHAPE_FLAG, clockLostFlag, clockOf, clockSavedFlag, clockSpan, momentAt, momentsInOrder,
  type Action, type ClockShape, type UiCommand,
} from "@gen/spec";
import type { Game } from "../../game";
import { runActions, setFlagValue, setVar } from "../../logic";
import { startQuestsAtStart } from "../../logic/quests";
import { requestTransition } from "../../modes";
import { FLAG_GUIDES } from "../../guide/registry";
import type { Plan, Planner } from "../../guide/plan";
import { definite } from "../../guide/words";
import { forgetAll } from "../../regard";
import { unscar } from "../../scars";
import { forgetStuff } from "../stuff";
import { mechData, registerMechanic } from "../systems";
import { addTally, setTally, tallyData } from "./tally";
import { planCost, say, wayToFlag } from "./talk";

type Moment = ClockShape["moments"][number];

interface ClockData {
  from: number;
  day: number;
  done: Record<string, "saved" | "happened">;
  warned: string[];
  settledAt: number;
  morning: boolean;
}

const data = (g: Game): ClockData => mechData(g, "clock", () => ({ from: 0, day: 1, done: {}, warned: [], settledAt: -1, morning: false }));
const shapeOf = (g: Game) => clockOf(g.spec)!;
const passed = (g: Game) => Math.max(0, g.d.playTime - data(g).from);
const flag = (g: Game, f: string) => !!f && !!g.d.state.flags[f];
const act = (g: Game, list: Moment["do"]) => runActions(g, list as Action[]);
const savable = (c: ClockShape) => c.moments.filter((m) => m.saved);
const ahead = (g: Game, c: ClockShape) => momentsInOrder(c).filter((m) => !data(g).done[m.id]);
const span = (g: Game) => clockSpan(shapeOf(g), !!g.spec.open);
const when = (g: Game, m: Moment) => momentAt(shapeOf(g), m.at, !!g.spec.open);
const over = (g: Game, c: ClockShape) => flag(g, c.mode === "loop" ? SHAPE_FLAG.clockBroken : SHAPE_FLAG.clockOver);

function save(g: Game, m: Moment): void {
  data(g).done[m.id] = "saved";
  setFlagValue(g, clockSavedFlag(m.id), true);
  addTally(g, "saved", 1, m.name);
  g.emit({ t: "shape", what: "saved", id: m.id, text: `You stopped ${definite(m.name)}.` });
}

function happen(g: Game, m: Moment): void {
  data(g).done[m.id] = "happened";
  if (m.saved) {
    setFlagValue(g, clockLostFlag(m.id), true);
    addTally(g, "lost", 1, m.name);
  }
  g.emit({ t: "shape", what: "moment", id: m.id, text: m.text });
  act(g, m.do);
}

function newDay(g: Game, c: ClockShape): void {
  const d = g.d;
  const s = d.state;
  const own = data(g);
  const kept = new Set(c.keep);
  own.day++;
  own.from = d.playTime;
  own.done = {};
  own.warned = [];
  own.settledAt = -1;
  own.morning = true;
  for (const f of Object.keys(s.flags)) if (!kept.has(f)) delete s.flags[f];
  const bag: Record<string, number> = {};
  for (const it of g.spec.player.items) bag[it.item] = (bag[it.item] ?? 0) + it.n;
  for (const [id, n] of Object.entries(s.player.inventory)) if (kept.has(id)) bag[id] = n;
  s.player.inventory = bag;
  s.vars = {};
  d.areas = {};
  d.rulesFired = [];
  d.ruleTimers = {};
  d.varReached = {};
  d.bossesDown = [];
  d.landmarksSeen = [];
  d.used = {};
  d.talked = [];
  d.delivered = {};
  d.buffs = {};
  d.wave = null;
  unscar(g, kept);
  forgetAll(g);
  forgetStuff(g);
  d.quests = d.quests.map((q) => (g.spec.quests.find((x) => x.id === q.id)?.main ? q : { id: q.id, state: "inactive", stage: 0, progress: 0, timer: 0, base: 0 }));
  const t = tallyData(g);
  t.names.saved = [];
  t.names.lost = [];
  t.flags = t.flags.filter((f) => !/^(saved|lost)_/.test(f));
  setTally(g, "saved", 0);
  setTally(g, "lost", 0);
  setVar(g, CLOCK_DAY_VAR, own.day);
  g.player.hp = g.player.maxHp;
  s.player.hp = g.player.hp;
  g.emit({ t: "shape", what: "round", id: String(own.day), text: `Day ${own.day} begins. You remember what you learned.` });
  requestTransition(g, g.world.startArea, g.world.startAnchor);
}

function morning(g: Game): void {
  data(g).morning = false;
  startQuestsAtStart(g);
  g.signal("game_start", "", 0);
}

const saves = (g: Game, quest: string, saved: string) => {
  const q = g.spec.quests.find((x) => x.id === quest);
  return !!saved && !!q && [...q.rewards, ...q.stages.flatMap((s) => s.then)].some((a) => a.do === "set_flag" && a.ref === saved);
};

const beingStopped = (g: Game, m: Moment) => !!g.spec.open && g.d.quests.some((q) => q.state === "active" && saves(g, q.id, m.saved));

export function tooLate(g: Game, quest: string): boolean {
  const c = clockOf(g.spec);
  return !!c && c.moments.some((m) => flag(g, clockLostFlag(m.id)) && saves(g, quest, m.saved));
}

function warn(g: Game, c: ClockShape, t: number): void {
  const d = data(g);
  const early = g.spec.open ? CLOCK_PLAN.openWarnSeconds : CLOCK_PLAN.warnSeconds;
  for (const m of ahead(g, c)) {
    const left = when(g, m) - t;
    if (left > early || left < early / 2 || d.warned.includes(m.id)) continue;
    d.warned.push(m.id);
    if (m.saved) g.emit({ t: "toast", text: `${early >= 120 ? `${Math.round(early / 60)} minutes` : `${early} seconds`} left until ${definite(m.name)}.` });
  }
}

function finish(g: Game, c: ClockShape): void {
  if (c.mode === "once") return setFlagValue(g, SHAPE_FLAG.clockOver, true);
  if (savable(c).every((m) => data(g).done[m.id] === "saved")) return setFlagValue(g, SHAPE_FLAG.clockBroken, true);
  newDay(g, c);
}

function tick(g: Game): void {
  const c = shapeOf(g);
  const d = data(g);
  if (g.d.state.mode !== "playing" || over(g, c)) return;
  if (d.morning) return morning(g);
  const t = passed(g);
  if (d.day === 1 && !g.d.state.vars[CLOCK_DAY_VAR]) setVar(g, CLOCK_DAY_VAR, 1);
  for (const m of ahead(g, c)) {
    if (flag(g, m.saved)) save(g, m);
    else if (t >= when(g, m) && !beingStopped(g, m)) happen(g, m);
  }
  warn(g, c, t);
  const left = ahead(g, c);
  if (g.spec.open) return left.length ? undefined : finish(g, c);
  const open = c.mode === "loop" ? savable(c).some((m) => d.done[m.id] !== "saved") : left.some((m) => m.saved);
  if (!open && d.settledAt < 0) d.settledAt = t;
  if (!open && t - d.settledAt >= CLOCK_PLAN.quickGap) {
    if (left[0]) {
      happen(g, left[0]);
      d.settledAt = t;
    } else finish(g, c);
  } else if (t >= span(g)) finish(g, c);
}

function command(g: Game, cmd: UiCommand): boolean {
  const c = shapeOf(g);
  if (cmd.type !== "begin_round" || c.mode !== "loop" || over(g, c) || g.d.state.mode !== "playing" || data(g).morning) return false;
  newDay(g, c);
  return true;
}

function syncClock(g: Game): void {
  const c = shapeOf(g);
  const d = data(g);
  const t = Math.min(span(g), passed(g));
  const next = ahead(g, c)[0];
  g.d.state.shape = {
    kind: "clock",
    what: c.what,
    t: Math.floor(t),
    of: span(g),
    round: d.day,
    mode: c.mode,
    next: next ? { id: next.id, name: next.name, in: Math.max(0, Math.ceil(when(g, next) - t)) } : null,
    moments: momentsInOrder(c).map((m) => ({ id: m.id, name: m.name, at: when(g, m), state: d.done[m.id] ?? "ahead" })),
  };
}

function toMoment(p: Planner, c: ClockShape): { m: Moment; plan: Plan } | null {
  const t = passed(p.g);
  let late: { m: Moment; plan: Plan } | null = null;
  for (const m of ahead(p.g, c)) {
    if (!m.saved) continue;
    const plan = wayToFlag(p, m.saved);
    if (!plan) continue;
    const cost = planCost(p, plan);
    const walk = cost < 1000 ? cost / CLOCK_PLAN.walkSpeed : (cost / 1000) * CLOCK_PLAN.areaSeconds;
    if (walk <= when(p.g, m) - t) return { m, plan };
    late ??= { m, plan };
  }
  return late;
}

FLAG_GUIDES.push((p, f) => {
  const c = clockOf(p.g.spec);
  if (!c || (f !== SHAPE_FLAG.clockOver && f !== SHAPE_FLAG.clockBroken)) return undefined;
  const to = toMoment(p, c);
  if (to) return { ...to.plan, text: say(to.plan.text, `Do it before ${definite(to.m.name)}.`) };
  for (const k of c.keep) {
    const plan = flag(p.g, k) || p.g.spec.items.some((i) => i.id === k) ? null : wayToFlag(p, k);
    if (plan) return plan;
  }
  const next = ahead(p.g, c)[0];
  if (c.mode === "loop") return { text: next ? `Watch what happens at ${definite(next.name)}. The day starts again after it.` : "The day starts again in a moment.", reason: "", spot: null };
  return { text: next ? `Nothing more can be done before ${definite(next.name)}.` : "It is over in a moment.", reason: "", spot: null };
});

registerMechanic({
  id: "clock",
  order: 40,
  on: (spec) => !!clockOf(spec),
  ui: command,
  world: tick,
  sync: syncClock,
});
