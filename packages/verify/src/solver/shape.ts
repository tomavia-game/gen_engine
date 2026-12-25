import {
  CLOCK_DAY_VAR, HOLD_ROUND_VAR, SHAPE_FLAG, caseClueFlag, caseNamedFlag, caseOf, clockLostFlag, clockOf, clockSavedFlag, heistKnowFlag, heistOf, heistOpenFlag, heistWayFlag, holdOf, momentsInOrder,
  type Action, type CaseShape, type ClockShape, type GameSpec, type HeistShape,
} from "@gen/spec";
import type { Model } from "./model";
import type { S } from "./state";

export interface ShapeHost {
  m: Model;
  act(s: S, a: Action): S[];
  run(s: S, actions: Action[]): S[];
  enter(s: S, region: string): S[];
  fire(s: S, t: { on: string; ref?: string }): S[];
}

const askedFor = (e: ShapeHost, s: S, ...flags: string[]): boolean =>
  !e.m.spec.open || e.m.spec.quests.some((q) => {
    const o = q.stages[s.quests.get(q.id) ?? q.stages.length]?.objective;
    return o?.type === "choice" && flags.includes(o.ref);
  });

const regionOf = (spec: GameSpec, place: string): string =>
  spec.open ? spec.regions.find((r) => r.id === place || r.landmarks.some((l) => l.id === place))?.id ?? place : place;

type Step = (x: S) => S[];
type Branch = { label: string; run: Step };

const flagged = (e: ShapeHost, flags: readonly string[], then: readonly unknown[] = []): Step =>
  (x) => e.run(x, [...flags.map((ref) => ({ do: "set_flag", ref, n: 0, at: "", text: "" })), ...then] as Action[]);

const done = (id: string) => `clock:${id}`;

function heistEager(e: ShapeHost, s: S, h: HeistShape): Step | null {
  for (const i of h.intel) if (!s.flags.has(heistKnowFlag(i.id)) && s.regions.has(i.region)) return flagged(e, [heistKnowFlag(i.id)], i.do);
  if (s.flags.has(SHAPE_FLAG.heistWay) && !s.flags.has(SHAPE_FLAG.heistTrouble) && s.count(h.target)) return flagged(e, [SHAPE_FLAG.heistTrouble], h.trouble.do);
  if (s.flags.has(SHAPE_FLAG.heistTrouble) && !s.flags.has(SHAPE_FLAG.heistOut) && s.regions.has(regionOf(e.m.spec, h.out))) return flagged(e, [SHAPE_FLAG.heistOut]);
  return null;
}

function heistBranches(e: ShapeHost, s: S, h: HeistShape): Branch[] {
  if (s.flags.has(SHAPE_FLAG.heistWay) || !askedFor(e, s, SHAPE_FLAG.heistWay)) return [];
  return h.approaches.filter((a) => !a.item || s.count(a.item)).map((a) => ({
    label: `choose the way in ${a.id}`,
    run: (x: S) => flagged(e, [heistOpenFlag(a.id), heistWayFlag(a.id), SHAPE_FLAG.heistWay], a.do)(x).flatMap((y) => e.enter(y, h.place)),
  }));
}

const DAYS_MOST = 10;
const asked = new WeakMap<GameSpec, number>();

function lastDayAsked(spec: GameSpec): number {
  let most = asked.get(spec);
  if (most !== undefined) return most;
  most = 0;
  const walk = (v: unknown): void => {
    if (!v || typeof v !== "object") return;
    const o = v as { ref?: unknown; n?: unknown };
    if (o.ref === CLOCK_DAY_VAR && typeof o.n === "number") most = Math.max(most!, Math.min(DAYS_MOST, o.n + 1));
    Object.values(v).forEach(walk);
  };
  walk([spec.rules, spec.dialogues, spec.quests, spec.shape]);
  asked.set(spec, most);
  return most;
}

const savedNow = (s: S, m: ClockShape["moments"][number]) => !!m.saved && s.flags.has(m.saved);

function clockEager(e: ShapeHost, s: S, c: ClockShape): Step | null {
  const loop = c.mode === "loop";
  if (s.flags.has(loop ? SHAPE_FLAG.clockBroken : SHAPE_FLAG.clockOver)) return null;
  for (const m of c.moments) if (!s.used.has(done(m.id)) && savedNow(s, m)) return (x) => { x.used.add(done(m.id)); return flagged(e, [clockSavedFlag(m.id)])(x); };
  if (c.moments.some((m) => !s.used.has(done(m.id)))) return null;
  if (!loop) return flagged(e, [SHAPE_FLAG.clockOver]);
  if (c.moments.every((m) => !m.saved || s.flags.has(clockSavedFlag(m.id)))) return flagged(e, [SHAPE_FLAG.clockBroken]);
  return (x) => {
    for (const m of c.moments) x.used.delete(done(m.id));
    for (const f of x.flags) if (!c.keep.includes(f)) x.flags.delete(f);
    for (const f of [...x.used]) if (!f.startsWith("vr:")) x.used.delete(f);
    const day = Math.min(lastDayAsked(e.m.spec), (x.vars.get(CLOCK_DAY_VAR) ?? 1) + 1);
    x.vars.clear();
    if (day) x.vars.set(CLOCK_DAY_VAR, day);
    x.regard.clear();
    for (const id of x.scars) if (!c.keep.includes(id)) x.scars.delete(id);
    x.fired.clear();
    return e.fire(x, { on: "game_start" });
  };
}

function clockBranches(e: ShapeHost, s: S, c: ClockShape): Branch[] {
  if (s.flags.has(SHAPE_FLAG.clockBroken) || s.flags.has(SHAPE_FLAG.clockOver)) return [];
  const m = momentsInOrder(c).find((x) => !s.used.has(done(x.id)));
  if (!m) return [];
  return [{ label: `${m.id} happens`, run: (x) => { x.used.add(done(m.id)); return flagged(e, m.saved ? [clockLostFlag(m.id)] : [], m.do)(x); } }];
}

const found = (s: S, c: CaseShape) => c.clues.filter((x) => s.flags.has(caseClueFlag(x.id))).length;

function caseEager(e: ShapeHost, s: S, c: CaseShape): Step | null {
  for (const x of c.clues) {
    if (s.flags.has(caseClueFlag(x.id)) || !s.regions.has(x.region) || (x.after && !s.flags.has(caseClueFlag(x.after)))) continue;
    return flagged(e, [caseClueFlag(x.id)]);
  }
  return !s.flags.has(SHAPE_FLAG.caseReady) && found(s, c) >= c.need ? flagged(e, [SHAPE_FLAG.caseReady]) : null;
}

function caseBranches(e: ShapeHost, s: S, c: CaseShape): Branch[] {
  const hearer = e.m.ix.npcs.get(c.hearer);
  if (!s.flags.has(SHAPE_FLAG.caseReady) || s.flags.has(SHAPE_FLAG.caseNamed) || !hearer || !s.regions.has(hearer.region) || !askedFor(e, s, SHAPE_FLAG.caseReady, SHAPE_FLAG.caseNamed)) return [];
  return c.suspects.map((id) => ({
    label: `name ${id}`,
    run: flagged(e, [caseNamedFlag(id), ...(id === c.culprit ? [SHAPE_FLAG.caseRight] : []), SHAPE_FLAG.caseNamed]),
  }));
}

export function shapeEager(e: ShapeHost, s: S): Step | null {
  const heist = heistOf(e.m.spec);
  if (heist) return heistEager(e, s, heist);
  const clock = clockOf(e.m.spec);
  if (clock) return clockEager(e, s, clock);
  const mystery = caseOf(e.m.spec);
  return mystery ? caseEager(e, s, mystery) : null;
}

export function shapeBranches(e: ShapeHost, s: S): Branch[] {
  const heist = heistOf(e.m.spec);
  if (heist) return heistBranches(e, s, heist);
  const clock = clockOf(e.m.spec);
  if (clock) return clockBranches(e, s, clock);
  const mystery = caseOf(e.m.spec);
  if (mystery) return caseBranches(e, s, mystery);
  const hold = holdOf(e.m.spec);
  if (!hold || s.flags.has(SHAPE_FLAG.holdDone) || !s.regions.has(hold.region) || !askedFor(e, s, SHAPE_FLAG.holdDone)) return [];
  const round = s.vars.get(HOLD_ROUND_VAR) ?? 1;
  if (round >= hold.rounds) return [{ label: "hold out through the last attack", run: flagged(e, [SHAPE_FLAG.holdDone]) }];
  return [{ label: `hold out through attack ${round}`, run: (x) => { x.vars.set(HOLD_ROUND_VAR, round + 1); return [x]; } }];
}
