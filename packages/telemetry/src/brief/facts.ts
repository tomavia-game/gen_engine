import { fpsClassOf, traceEvents, type FaultWord, type FpsClass, type SessionEnd, type SessionTrace, type TelemetryEvent } from "@gen/spec";
import { BRIEF } from "./thresholds";
import { UNKNOWN } from "./text";

export type StuckEvent = Extract<TelemetryEvent, { e: "stuck" }>;
export type FallEvent = Extract<TelemetryEvent, { e: "fall" }>;

export interface ObjectiveFacts {
  key: string;
  quest: string;
  stage: number;
  objective: string;
  main: boolean;
  started: number | null;
  finished: number | null;
  seconds: number | null;
  stuck: StuckEvent[];
  stuckSeconds: number;
  falls: FallEvent[];
  help: number;
  map: number;
  fails: number;
  retries: number;
  abandoned: boolean;
  lastTrouble: number;
}

export interface BossFacts {
  boss: string;
  attempts: number;
  won: boolean;
  left: boolean;
  bestHp: number;
  phase: number;
  seconds: number;
  at: string | null;
  last: number;
}

export interface SessionFacts {
  id: string;
  began: boolean;
  won: boolean;
  end: SessionEnd;
  how: "closed" | "hidden" | null;
  endTime: number;
  last: string | null;
  endPlace: { area: string; x: number; y: number } | null;
  lastMinute: string[];
  objectives: Map<string, ObjectiveFacts>;
  bosses: Map<string, BossFacts>;
  faults: { why: FaultWord; t: number; at: string | null; area: string | null }[];
  played: number;
  hidden: number;
  idle: number;
  menu: number;
  fps: FpsClass | null;
  load: string | null;
  device: string;
  inputs: string[];
  renderers: string[];
  missing: number;
  lost: number;
  cut: number;
  acts: Record<string, number>;
  vehicles: Record<string, number>;
  weapons: Record<string, number>;
  damage: Record<string, number>;
  measured: boolean;
  path: SessionTrace["path"];
}

export const objectiveKey = (quest: string, stage: number): string => `${quest}#${stage}`;

function lastMinuteOf(events: readonly TelemetryEvent[], end: number): string[] {
  const near = events.filter((e) => e.t >= end - BRIEF.lastMinute);
  const n = (f: (e: TelemetryEvent) => boolean) => near.filter(f).length;
  const out: string[] = [];
  if (n((e) => e.e === "stuck")) out.push("a stall");
  if (n((e) => e.e === "fall")) out.push("a knock-down");
  if (n((e) => e.e === "help")) out.push("help opened");
  if (n((e) => e.e === "ui" && e.w === "map")) out.push("the map opened");
  if (n((e) => e.e === "mission" && e.s === "failed")) out.push("a failed mission");
  if (n((e) => e.e === "fault")) out.push("a fault");
  if (n((e) => e.e === "stage_done")) out.push("an objective finished");
  return out;
}

export function sessionFacts(trace: SessionTrace): SessionFacts {
  const events = traceEvents(trace);
  const objectives = new Map<string, ObjectiveFacts>();
  const bosses = new Map<string, BossFacts>();
  const faults: SessionFacts["faults"] = [];
  let cur: string | null = null;
  let how: SessionFacts["how"] = null;
  let endPlace: SessionFacts["endPlace"] = null;
  let endTime = 0;

  const objective = (quest: string, stage: number, kind?: string): ObjectiveFacts => {
    const key = objectiveKey(quest, stage);
    let o = objectives.get(key);
    if (!o) {
      o = {
        key, quest, stage, objective: kind ?? UNKNOWN, main: false, started: null, finished: null, seconds: null, stuck: [], stuckSeconds: 0,
        falls: [], help: 0, map: 0, fails: 0, retries: 0, abandoned: false, lastTrouble: 0,
      };
      objectives.set(key, o);
    }
    if (kind && o.objective === UNKNOWN) o.objective = kind;
    return o;
  };
  const stageOf = (quest: string): number => {
    const mine = [...objectives.values()].filter((o) => o.quest === quest && o.started !== null).sort((a, b) => b.started! - a.started!);
    return mine[0]?.stage ?? 0;
  };

  for (const e of events) {
    endTime = Math.max(endTime, e.t);
    const own = "q" in e && e.q !== undefined && "i" in e && e.i !== undefined && e.e !== "mission" ? objective(e.q, e.i, "k" in e ? e.k : undefined) : null;
    if (own && e.e !== "stage" && e.e !== "stage_done") cur = own.key;
    switch (e.e) {
      case "stage":
        own!.started ??= e.t;
        if (e.main) own!.main = true;
        if (cur === null || !objectives.get(cur) || objectives.get(cur)!.finished !== null || objectives.get(cur)!.quest === e.q || e.main) cur = own!.key;
        break;
      case "stage_done":
        own!.finished = e.t;
        own!.seconds ??= e.dt;
        break;
      case "stuck":
        own?.stuck.push(e);
        if (own) (own.stuckSeconds += e.dt), (own.lastTrouble = e.t);
        endPlace = { area: e.a, x: e.x, y: e.y };
        break;
      case "fall":
        own?.falls.push(e);
        if (own) own.lastTrouble = e.t;
        endPlace = { area: e.a, x: e.x, y: e.y };
        break;
      case "help":
        if (own) (own.help++), (own.lastTrouble = e.t);
        break;
      case "ui":
        if (own && e.w === "map") (own.map++), (own.lastTrouble = e.t);
        break;
      case "mission": {
        if (e.s !== "failed" && e.s !== "retry" && e.s !== "abandoned") break;
        const o = objective(e.q, e.i ?? stageOf(e.q));
        if (e.s === "failed") o.fails++;
        if (e.s === "retry") o.retries++;
        if (e.s === "abandoned" && o.fails > 0) o.abandoned = true;
        o.lastTrouble = e.t;
        break;
      }
      case "boss": {
        const b = bosses.get(e.ref) ?? { boss: e.ref, attempts: 0, won: false, left: false, bestHp: 100, phase: 0, seconds: 0, at: cur, last: 0 };
        b.attempts++;
        b.won ||= e.r === "won";
        b.left = e.r === "left";
        b.bestHp = Math.min(b.bestHp, e.hp);
        b.phase = Math.max(b.phase, e.phase ?? 0);
        b.seconds += e.dt;
        b.at = cur ?? b.at;
        b.last = e.t;
        bosses.set(e.ref, b);
        break;
      }
      case "fault":
        faults.push({ why: e.why, t: e.t, at: own?.key ?? cur, area: e.a ?? null });
        break;
      case "quit":
        how = e.how ?? null;
        if (e.a !== undefined && e.x !== undefined && e.y !== undefined) endPlace = { area: e.a, x: e.x, y: e.y };
        break;
      case "resume":
        how = null;
        break;
      default:
        break;
    }
  }
  return {
    id: trace.id, began: trace.began, won: trace.end === "won", end: trace.end, how, endTime, last: cur, endPlace,
    lastMinute: lastMinuteOf(events, endTime), objectives, bosses, faults,
    played: trace.played, hidden: trace.hidden, idle: trace.idle, menu: trace.menu,
    fps: fpsClassOf(trace.fps), load: trace.load ?? null, device: trace.dev, inputs: trace.inp, renderers: trace.r,
    missing: trace.missing, lost: trace.lost, cut: trace.cut,
    acts: trace.acts, vehicles: trace.veh ?? {}, weapons: trace.wpn ?? {}, damage: trace.dmg ?? {},
    measured: trace.scr !== undefined || trace.load !== undefined || !!trace.veh || !!trace.wpn || !!trace.dmg,
    path: trace.path,
  };
}

export const endedAt = (s: SessionFacts, key: string): boolean => !s.won && s.last === key;
export const gotPast = (o: ObjectiveFacts): boolean => o.finished !== null && o.finished >= o.lastTrouble;
