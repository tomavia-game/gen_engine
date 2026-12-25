import type { GameSpec, Quest, QuestStage, Region } from "./spec";
import type { CaseShape, ClockShape, HeistShape, HoldShape } from "./shape";
import { CLOCK_SPAN_SECONDS, HOLD_CALM_SECONDS } from "./shape";
import { CLOCK_PLAN, HOLD } from "./shapeTuning";
import { placeInSentence } from "./words";

export const SHAPE_FLAG = {
  heistWay: "heist_way",
  heistTrouble: "heist_trouble",
  heistOut: "heist_out",
  clockOver: "clock_over",
  clockBroken: "clock_broken",
  caseReady: "case_ready",
  caseNamed: "case_named",
  caseRight: "case_right",
  holdDone: "hold_done",
  holdLost: "hold_lost",
} as const;

export const heistWayFlag = (approach: string) => `heist_way_${approach}`;
export const heistOpenFlag = (approach: string) => `heist_open_${approach}`;
export const heistKnowFlag = (intel: string) => `heist_know_${intel}`;
export const clockSavedFlag = (moment: string) => `clock_saved_${moment}`;
export const clockLostFlag = (moment: string) => `clock_lost_${moment}`;
export const caseClueFlag = (clue: string) => `case_clue_${clue}`;
export const caseNamedFlag = (npc: string) => `case_named_${npc}`;

export const CLOCK_DAY_VAR = "clock_day";
export const HOLD_ROUND_VAR = "hold_round";

type ShapeSpec = Pick<GameSpec, "shape"> & Partial<Pick<GameSpec, "open">>;

export const heistOf = (spec: ShapeSpec): HeistShape | undefined => (spec.shape?.kind === "heist" ? spec.shape : undefined);
export const clockOf = (spec: ShapeSpec): ClockShape | undefined => (spec.shape?.kind === "clock" ? spec.shape : undefined);
export const caseOf = (spec: ShapeSpec): CaseShape | undefined => (spec.shape?.kind === "case" ? spec.shape : undefined);
export const holdOf = (spec: ShapeSpec): HoldShape | undefined => (spec.shape?.kind === "hold" ? spec.shape : undefined);

export const clockSpan = (c: ClockShape, open = false): number => CLOCK_SPAN_SECONDS[c.span as 1 | 2 | 3 | 4 | 5] * (open ? CLOCK_PLAN.openTimes : 1);
export const momentAt = (c: ClockShape, at: number, open = false): number => (clockSpan(c, open) * at) / CLOCK_PLAN.parts;

export function shapeStageSeconds(spec: ShapeSpec, flag: string): number {
  const clock = clockOf(spec);
  if (clock && (flag === SHAPE_FLAG.clockBroken || flag === SHAPE_FLAG.clockOver)) return clockSpan(clock, !!spec.open) * (clock.mode === "loop" ? CLOCK_PLAN.daysToProve : 1);
  const hold = holdOf(spec);
  if (hold && flag === SHAPE_FLAG.holdDone) return hold.rounds * (HOLD_CALM_SECONDS[hold.calm as 1 | 2 | 3 | 4 | 5] + HOLD.attackAbout);
  return 0;
}

export function momentsInOrder(c: ClockShape): ClockShape["moments"] {
  return [...c.moments].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
}

export function shapeVars(spec: ShapeSpec): string[] {
  return [...(clockOf(spec) ? [CLOCK_DAY_VAR] : []), ...(holdOf(spec) ? [HOLD_ROUND_VAR] : [])];
}

export function shapeFlags(spec: ShapeSpec): string[] {
  const heist = heistOf(spec);
  if (heist) return [SHAPE_FLAG.heistWay, SHAPE_FLAG.heistTrouble, SHAPE_FLAG.heistOut, ...heist.approaches.flatMap((a) => [heistWayFlag(a.id), heistOpenFlag(a.id)]), ...heist.intel.map((i) => heistKnowFlag(i.id))];
  const clock = clockOf(spec);
  if (clock) return [clock.mode === "loop" ? SHAPE_FLAG.clockBroken : SHAPE_FLAG.clockOver, ...clock.moments.flatMap((m) => [clockSavedFlag(m.id), clockLostFlag(m.id)])];
  const mystery = caseOf(spec);
  if (mystery) return [SHAPE_FLAG.caseReady, SHAPE_FLAG.caseNamed, SHAPE_FLAG.caseRight, ...mystery.clues.map((c) => caseClueFlag(c.id)), ...mystery.suspects.map(caseNamedFlag)];
  if (holdOf(spec)) return [SHAPE_FLAG.holdDone, SHAPE_FLAG.holdLost];
  return [];
}

const clip = (text: string, max = 80) => (text.length <= max ? text : text.slice(0, max).replace(/\s+\S*$/, ""));
const stage = (text: string, type: QuestStage["objective"]["type"], ref: string, n = 1): QuestStage => ({ text: clip(text), objective: { type, ref, to: "", n }, then: [] });

const regionOf = (spec: GameSpec, id: string) => spec.regions.find((r) => r.id === id);
const placeName = (spec: GameSpec, id: string) => placeInSentence(regionOf(spec, id)?.name ?? spec.regions.flatMap((r) => r.landmarks).find((l) => l.id === id)?.name ?? id);
const npcName = (spec: GameSpec, id: string) => spec.npcs.find((n) => n.id === id)?.name ?? id;
const itemName = (spec: GameSpec, id: string) => spec.items.find((n) => n.id === id)?.name ?? id;
const objectName = (spec: GameSpec, id: string) => placeInSentence(spec.objects.find((o) => o.id === id)?.name || id);

export function shapeStages(spec: GameSpec): QuestStage[] {
  const heist = heistOf(spec);
  if (heist) return [
    stage(`Choose a way into ${placeName(spec, heist.place)}`, "choice", SHAPE_FLAG.heistWay),
    stage(`Take ${placeInSentence(itemName(spec, heist.target))}`, "collect", heist.target),
    stage(`Get out to ${placeName(spec, heist.out)}`, "choice", SHAPE_FLAG.heistOut),
  ];
  const clock = clockOf(spec);
  if (clock) return [clock.mode === "loop"
    ? stage("Save everybody within one day", "choice", SHAPE_FLAG.clockBroken)
    : stage("Save what you can in time", "choice", SHAPE_FLAG.clockOver)];
  const mystery = caseOf(spec);
  if (mystery) return [
    stage("Find out who did it", "choice", SHAPE_FLAG.caseReady),
    stage(`Tell ${npcName(spec, mystery.hearer)} who did it`, "choice", SHAPE_FLAG.caseNamed),
  ];
  const hold = holdOf(spec);
  if (hold) return [stage(`Keep ${objectName(spec, hold.heart)} standing through ${hold.rounds} attacks`, "choice", SHAPE_FLAG.holdDone)];
  return [];
}

const TITLE = {
  heist: (_: GameSpec, made: readonly QuestStage[]) => made[1]!.text,
  clock: (_: GameSpec, made: readonly QuestStage[]) => made[0]!.text,
  case: (_: GameSpec, made: readonly QuestStage[]) => made[0]!.text,
  hold: (spec: GameSpec) => `Keep ${objectName(spec, holdOf(spec)!.heart)} standing`,
};

const isShapeStage = (made: readonly QuestStage[], s: QuestStage) => made.some((m) => m.objective.type === s.objective.type && m.objective.ref === s.objective.ref);

export function shapeQuests(spec: GameSpec, finale?: readonly QuestStage[]): Quest[] {
  const made = shapeStages(spec);
  if (!made.length) return spec.quests;
  const main = spec.quests.find((q) => q.id === spec.win.ref && q.main) ?? spec.quests.find((q) => q.main);
  const had = main ? main.stages.map((s) => isShapeStage(made, s)).lastIndexOf(true) : -1;
  const after = finale ?? (main && had >= 0 ? main.stages.slice(had + 1) : []);
  const kept = made.map((m) => main?.stages.find((s) => isShapeStage([m], s)) ?? m);
  const quest: Quest = main
    ? { ...main, main: true, auto: true, stages: [...kept, ...after] }
    : { id: "shape_main", title: clip(TITLE[spec.shape!.kind as keyof typeof TITLE](spec, made), 60), desc: "", main: true, auto: true, stages: [...kept, ...after], rewards: [], next: "" };
  return main ? spec.quests.map((q) => (q === main ? quest : q)) : [quest, ...spec.quests];
}

const FIGHT_BEATS = new Set(["waves", "boss", "miniboss", "ambush", "combat_room", "gauntlet"]);

function holdRegion(spec: GameSpec, r: Region): Region {
  const { waves: _waves, ...rest } = r;
  const beats = r.beats.filter((b) => !FIGHT_BEATS.has(b.beat));
  return { ...rest, layout: spec.meta.view === "side" ? "side_arena" : "top_arena", boss: "", beats: beats.length ? beats : [{ beat: "intro", ref: "" }] };
}

function tooLateToSave(spec: GameSpec, c: ClockShape): GameSpec["dialogues"] {
  const late = new Map(c.moments.filter((m) => m.saved).map((m) => [m.saved, clockLostFlag(m.id)]));
  return spec.dialogues.map((d) => ({
    ...d,
    nodes: d.nodes.map((n) => ({
      ...n,
      choices: n.choices.map((x) => {
        const lost = x.do.flatMap((a) => (a.do === "set_flag" && late.has(a.ref) ? [late.get(a.ref)!] : [])).filter((f) => !x.if.some((i) => i.test === "flag" && i.ref === f));
        return lost.length ? { ...x, if: [...x.if, ...lost.map((ref) => ({ test: "flag" as const, ref, op: "not" as const, n: 0 }))] } : x;
      }),
    })),
  }));
}

const NO_STAGE_NEEDED: ReadonlySet<string> = new Set(["defeat", "clear"]);

function openShapeQuests(spec: GameSpec, finale?: readonly QuestStage[]): Quest[] {
  const made = clockOf(spec) ? [] : shapeStages(spec);
  const last = spec.quests.find((q) => q.mission?.kind === "finale");
  if (!made.length || !last) return spec.quests;
  const hold = holdOf(spec);
  const cut = new Set(hold ? [hold.region, regionOf(spec, hold.region)?.boss] : []);
  const old = last.stages.map((s) => isShapeStage(made, s)).lastIndexOf(true);
  const after = (finale ?? (old >= 0 ? last.stages.slice(old + 1) : [])).filter((s) => !(NO_STAGE_NEEDED.has(s.objective.type) && cut.has(s.objective.ref)));
  const kept = made.map((m) => last.stages.find((s) => isShapeStage([m], s)) ?? m);
  return spec.quests.map((q) => (q === last ? { ...last, stages: [...kept, ...after] } : q));
}

function applyOpenShape(spec: GameSpec, finale?: readonly QuestStage[]): GameSpec {
  const hold = holdOf(spec);
  const clock = clockOf(spec);
  return {
    ...spec,
    quests: openShapeQuests(spec, finale),
    dialogues: clock ? tooLateToSave(spec, clock) : spec.dialogues,
    regions: hold ? spec.regions.map((r) => (r.id === hold.region && r.layout !== "top_open" ? holdRegion(spec, r) : r)) : spec.regions,
  };
}

export function applyShape(spec: GameSpec, finale?: readonly QuestStage[]): GameSpec {
  if (!spec.shape || spec.shape.kind === "journey") return spec;
  if (spec.open) return applyOpenShape(spec, finale);
  const quests = shapeQuests(spec, finale);
  const main = quests.find((q) => q.id === spec.win.ref && q.main) ?? quests.find((q) => q.main)!;
  const chained = spec.win.kind === "flag" || spec.win.kind === "boss" || quests.some((q) => q.id === spec.win.ref && q !== main);
  const hold = holdOf(spec);
  const clock = clockOf(spec);
  return {
    ...spec,
    quests,
    dialogues: clock ? tooLateToSave(spec, clock) : spec.dialogues,
    win: chained ? spec.win : { ...spec.win, kind: "quest", ref: main.id },
    regions: hold ? spec.regions.map((r) => (r.id === hold.region ? holdRegion(spec, r) : r)) : spec.regions,
  };
}

export interface FinaleRoute {
  if: GameSpec["rules"][number]["if"];
  quest: string;
}

export const FINALE_FLAG = "finale_done";

export function routeFinales(spec: GameSpec, routes: readonly FinaleRoute[]): GameSpec {
  const main = spec.quests.find((q) => q.main);
  if (!main || !routes.length) return spec;
  const finales = new Set(routes.map((r) => r.quest));
  const done = { do: "set_flag" as const, ref: FINALE_FLAG, n: 0, at: "", text: "" };
  const start = (quest: string) => ({ do: "start_quest" as const, ref: quest, n: 0, at: "", text: "" });
  const taken = (i: number) => `finale_route_${i + 1}`;
  const flag = (ref: string) => ({ do: "set_flag" as const, ref, n: 0, at: "", text: "" });
  const rules = routes.map((r, i) => ({
    id: taken(i), on: "quest_done" as const, ref: main.id, n: 0, once: true,
    if: [{ test: "flag" as const, ref: "finale_routed", op: "not" as const, n: 0 }, ...r.if],
    do: [flag("finale_routed"), start(r.quest)],
  }));
  return {
    ...spec,
    quests: spec.quests.map((q) => (finales.has(q.id) ? { ...q, main: true, auto: false, next: "", rewards: [...q.rewards.filter((a) => a.ref !== FINALE_FLAG && a.do !== "win"), done] } : q === main ? { ...q, next: "", rewards: q.rewards.filter((a) => a.do !== "win") } : q)),
    rules: [...spec.rules.filter((r) => !/^finale_route_\d+$/.test(r.id)), ...rules],
    win: { ...spec.win, kind: "flag", ref: FINALE_FLAG },
  };
}

