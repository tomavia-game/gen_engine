/**
 * Bot play of an open world: every story mission and the finale in story order as one
 * chain (each continues from the sim the mission before ended in, as `open-playtest.ts
 * --chain` and verify do), then every side mission and activity from its start. A chained
 * mission the bot does not finish is played again from the plan's start beside its giver,
 * so a fault of the chain (stuck on the way from where the last mission ended) and a fault
 * of the mission itself are told apart.
 *
 * `playOne` is `playMission` from packages/verify/src/dynamic/open/playtest.ts with the
 * sim built here, so the study's tap records deaths, the time each stage began and a
 * Sim.save() at the mission's start and at the start of each stage.
 *
 * Side missions and activities are not on the solver's winning path, so `missionPlan` has
 * no start for most of them. Their start is derived: the planned start of the first story
 * mission whose state already holds every quest the side mission requires (`derived`).
 */
import { createSim } from "../../../packages/sim/src/index.ts";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
import type { BuiltWorld, GameSpec, Sim } from "../../../packages/spec/src/index.ts";
import { missionPlan, type MissionPlan, type MissionStart } from "../../../packages/verify/src/open/plan.ts";
import { missionCap, runOrder, trafficSampler, type TrafficCount } from "../../../packages/verify/src/dynamic/open/playtest.ts";
import { startInjection, startPlacement } from "../../../packages/verify/src/dynamic/open/start.ts";
import { missionDirector, quiet } from "../../../packages/verify/src/dynamic/open/director.ts";
import { OpenBot } from "../../../packages/verify/src/dynamic/open/bot.ts";
import { ladderTools, runLadder } from "../../../packages/verify/src/dynamic/open/ladder.ts";
import { escapeProbes } from "../../../packages/verify/src/dynamic/open/escape.ts";
import type { OpenRunResult, OpenStuck } from "../../../packages/verify/src/dynamic/open/types.ts";
import { arm, disarm, isCap, lastLines, tapSim, type Death, type SavedState, type Tap } from "./tap.ts";

export interface StageMark {
  /** 1-based stage number. */
  stage: number;
  /** Simulated seconds from the run's start when the stage began. */
  at: number;
  instruction: string;
  /** Times the bot retried this stage after a failure. */
  retries?: number;
}

export interface MissionRun {
  quest: string;
  title: string;
  kind: MissionStart["kind"];
  seed: number;
  /** "chain": continued from the end of the mission before; "plan": the solver's planned start; "derived": see the header. */
  from: "chain" | "plan" | "derived";
  /** A replay from the planned start after the chained run failed. */
  replay?: boolean;
  /** Why the start may not be one a player reaches (derived side starts). */
  note?: string;
  outcome: OpenRunResult["outcome"] | "cap";
  seconds: number;
  cpuMs: number;
  wallMs: number;
  /** Simulated-second cap of the run. */
  cap: number;
  retries: number;
  deaths: number;
  drove: number;
  stuck?: OpenStuck;
  error?: string;
  stages: StageMark[];
  stageCount: number;
  deathsAt: Death[];
  log?: string[];
  traffic?: TrafficCount;
  /** State files written for this run (relative to the run dir). */
  states: string[];
}

export interface OpenReport {
  plan: { won: boolean; paced: boolean; complete: boolean; steps: number; missions: string[] };
  runs: MissionRun[];
  /** Mission quests with no start at all (no giver or place in the built world, no plan state). */
  unstarted: { quest: string; why: string }[];
  ladder?: (OpenRunResult & { tiers: string[]; reached: string[]; at: Record<string, number>; missions: string[]; seed: number; wallMs: number; capped: boolean }) | null;
  escapes: { stars: number; outrun: boolean; outcome: string; seconds: number; stuck?: OpenStuck; from: string }[];
  traffic: TrafficCount & { share: number };
}

export interface OpenOptions {
  seeds: number[];
  liveSeed: number;
  balance: Record<string, number>;
  wallMs: number;
  /** Wall cap of the survival ladder run (it plays the whole story from a fresh start). */
  ladderWallMs: number;
  extras: boolean;
  /** Called with each state to write; returns the relative file name. */
  writeState: (s: SavedState & { quest: string; stage: number; seed: number; from: MissionRun["from"]; start?: MissionStart; placement?: ReturnType<typeof startPlacement> }) => string;
  /** Progress line per run. */
  progress: (line: string) => void;
}

const taps = new WeakMap<Sim, Tap>();

/**
 * Side missions and activities with the start they are played from. A giver offers its story
 * mission before any side mission (`offersAt` in packages/sim/src/open/missions/offers.ts), so
 * the derived start prefers a story state where the giver has no story mission to offer; when
 * every such state has one, the side mission is played from the first state that meets its
 * requirements anyway and `notes` says why it may never be offered.
 */
export function sideStarts(spec: GameSpec, plan: MissionPlan): { starts: MissionStart[]; derived: Set<string>; none: { quest: string; why: string }[]; notes: Map<string, string> } {
  const onPlan = new Set(plan.missions.map((m) => m.quest));
  const story = plan.missions.filter((m) => m.kind === "story" || m.kind === "finale");
  const starts: MissionStart[] = plan.missions.filter((m) => m.kind !== "story" && m.kind !== "finale");
  const derived = new Set<string>();
  const notes = new Map<string, string>();
  const none: { quest: string; why: string }[] = [];
  for (const q of spec.quests) {
    if (!q.mission || onPlan.has(q.id) || q.mission.kind === "story" || q.mission.kind === "finale") continue;
    const needQuests = q.mission.requires.filter((g) => g.kind === "quest").map((g) => g.ref);
    const who = q.mission.giver || q.mission.at;
    const eligible = story.filter((m) => needQuests.every((r) => m.questsDone.includes(r)));
    const free = eligible.find((m) => (m.giver || m.at) !== who);
    const base = free ?? eligible[0] ?? story[story.length - 1];
    if (!base) {
      none.push({ quest: q.id, why: "the plan has no story mission to start from" });
      continue;
    }
    if (!free && eligible.length) notes.set(q.id, `at every story state that meets its requirements, ${who} offers a story mission first (${eligible.map((m) => m.quest).join(", ")}); a player cannot be offered this until those are done`);
    const quests = { ...(base.injection.quests ?? {}) };
    for (const r of needQuests) quests[r] = -1;
    starts.push({ ...base, quest: q.id, kind: q.mission.kind, giver: q.mission.giver, at: q.mission.at, order: 1000 + starts.length, injection: { ...base.injection, quests } });
    derived.add(q.id);
  }
  return { starts, derived, none, notes };
}

function playOne(spec: GameSpec, world: BuiltWorld, seed: number, start: MissionStart, o: OpenOptions, from: Sim | undefined, kind: MissionRun["from"]): { run: MissionRun; sim: Sim } {
  const sim = from ?? createSim({ spec, world, seed, autostart: true, ...(Object.keys(o.balance).length ? { balance: o.balance } : {}) });
  const place = from ? { area: sim.state.areaId, pos: { x: 0, y: 0 } } : startPlacement(spec, world, start);
  if (!from) {
    const inj = startInjection(spec, start);
    if (place) {
      inj.area = place.area;
      inj.pos = place.pos;
    }
    sim.inject(inj);
  }
  sim.drainEvents();
  let tap = taps.get(sim);
  if (!tap) {
    tap = tapSim(sim, spec, world);
    taps.set(sim, tap);
  }
  tap.reset();
  const t0tick = sim.state.tick;
  const stages: StageMark[] = [];
  const quest = spec.quests.find((q) => q.id === start.quest);
  tap.snap(`${start.quest}`, `${quest?.title ?? start.quest}: mission start (${kind})`);
  let lastStage = -1;
  tap.onDrain = (ev) => {
    const q = sim.state.quests.find((x) => x.id === start.quest);
    for (const e of ev) if (e.t === "mission" && e.quest === start.quest && e.state === "retry" && stages.length) stages[stages.length - 1]!.retries = (stages[stages.length - 1]!.retries ?? 0) + 1;
    if (!q || q.state !== "active" || q.stage === lastStage) return;
    lastStage = q.stage;
    if (stages.some((s) => s.stage === q.stage + 1)) return;
    stages.push({ stage: q.stage + 1, at: Math.round((sim.state.tick - t0tick) / 6) / 10, instruction: q.instruction });
    tap!.snap(`${start.quest}-${q.stage + 1}`, `${quest?.title ?? start.quest}: stage ${q.stage + 1}: ${q.instruction}`);
  };
  const bot = new OpenBot(sim, spec, { seed });
  bot.quest = start.quest;
  bot.director = missionDirector(start.quest);
  bot.accept = (q) => q === start.quest && !((sim.state.open?.wanted?.level ?? 0) > 0 && quiet(spec, q));
  const cap = missionCap(spec, start);
  const traffic = trafficSampler(sim);
  const done = () => sim.state.quests.find((q) => q.id === start.quest)?.state === "done";
  const notTaken = () => sim.state.quests.find((q) => q.id === start.quest)?.state === "inactive";
  const w0 = performance.now();
  arm(o.wallMs, "open");
  const res: OpenRunResult = place ? bot.run(() => (traffic.sample(), done()), cap, from ? notTaken : undefined) : {
    outcome: "softlock", seconds: 0, cpuMs: 0, deaths: 0, retries: 0, drove: 0, log: [],
    stuck: { area: "", x: 0, y: 0, district: "", objective: `${start.quest}: take the mission`, note: `neither the giver ${start.giver || "-"} nor the place ${start.at || "-"} is in the built world` },
  };
  disarm();
  tap.onDrain = undefined;
  const wallMs = Math.round(performance.now() - w0);
  const capped = res.outcome === "error" && isCap(res.error);
  const outcome = capped ? "cap" : res.outcome === "won" && done() ? "done" : res.outcome;
  const states = tap.saves().map((s) => {
    const m = /-(\d+)$/.exec(s.key);
    return o.writeState({ ...s, quest: start.quest, stage: m ? Number(m[1]) : 0, seed, from: kind, ...(from ? {} : { start, placement: place }) });
  });
  const run: MissionRun = {
    quest: start.quest, title: quest?.title ?? start.quest, kind: start.kind, seed, from: kind, outcome,
    seconds: res.seconds, cpuMs: res.cpuMs, wallMs, cap, retries: res.retries, deaths: res.deaths, drove: res.drove,
    stages, stageCount: quest?.stages.length ?? 0, deathsAt: tap.deaths.map((d) => ({ ...d, t: Math.round((d.tick - t0tick) / 6) / 10 })), states,
    ...(res.stuck ? { stuck: res.stuck } : {}),
    ...(res.error ? { error: capped ? `stopped by the study's wall-clock cap after ${Math.round(wallMs / 1000)}s` : res.error } : {}),
    ...(outcome !== "done" ? { log: lastLines(40) } : {}),
    ...(traffic.count.cars ? { traffic: traffic.count } : {}),
  };
  return { run, sim };
}

export function playOpen(spec: GameSpec, o: OpenOptions): OpenReport {
  const plan = missionPlan(spec);
  const rep: OpenReport = {
    plan: { won: plan.won, paced: plan.paced, complete: plan.complete, steps: plan.steps.length, missions: plan.missions.map((m) => m.quest) },
    runs: [], unstarted: [], escapes: [], traffic: { cars: 0, moving: 0, share: 1 },
  };
  const { starts: sides, derived, none, notes } = sideStarts(spec, plan);
  rep.unstarted.push(...none);
  const main = runOrder(plan).filter((m) => m.kind === "story" || m.kind === "finale");
  const line = (r: MissionRun) => o.progress(`  ${r.quest} (${r.kind}, ${r.from}${r.replay ? ", replay" : ""}) ${r.outcome} ${r.seconds}s sim, ${r.wallMs} ms wall, deaths ${r.deaths}, retries ${r.retries}${r.stuck ? ` | ${r.stuck.objective}: ${r.stuck.note.slice(0, 120)}` : ""}`);
  for (const seed of o.seeds) {
    o.progress(`seed ${seed}${seed === o.liveSeed ? " (the play page's seed)" : ""}`);
    const world = buildWorld(spec, seed);
    let prev: Sim | undefined;
    for (const m of main) {
      const chained = prev && prev.state.mode !== "won" ? prev : undefined;
      const a = playOne(spec, world, seed, m, o, chained, chained ? "chain" : "plan");
      if (a.run.outcome === "done" && a.run.seconds < 5) a.run.note = `passed in ${a.run.seconds}s of play: check that it is not satisfied before the player does anything`;
      rep.runs.push(a.run);
      line(a.run);
      let next = a.run.outcome === "done" ? a.sim : undefined;
      if (chained && a.run.outcome !== "done") {
        const b = playOne(spec, world, seed, m, o, undefined, "plan");
        b.run.replay = true;
        rep.runs.push(b.run);
        line(b.run);
        if (b.run.outcome === "done") next = b.sim;
      }
      prev = next;
    }
    if (o.extras) {
      for (const m of sides) {
        const r = playOne(spec, world, seed, m, o, undefined, derived.has(m.quest) ? "derived" : "plan").run;
        const note = notes.get(m.quest);
        if (note) r.note = note;
        else if (r.outcome === "done" && r.seconds < 5) r.note = `passed in ${r.seconds}s of play: check that it is not satisfied before the player does anything`;
        rep.runs.push(r);
        line(r);
      }
    }
    // Survival games: the ladder from a fresh start (the tool tiers in story order), first seed only.
    if (seed === o.seeds[0] && (spec.blocks?.length ?? 0) > 0 && (spec.recipes?.length ?? 0) > 0 && ladderTools(spec).length) {
      const w0 = performance.now();
      arm(o.ladderWallMs, "open");
      const l = runLadder(spec, world, seed);
      disarm();
      const wallMs = Math.round(performance.now() - w0);
      rep.ladder = l ? { ...l, log: l.outcome === "done" ? [] : lastLines(40), wallMs, capped: l.outcome === "error" && isCap(l.error) } : null;
      if (l) o.progress(`  ladder ${rep.ladder?.capped ? "cap" : l.outcome} ${l.seconds}s, reached ${l.reached.join(", ") || "nothing"} of ${l.tiers.join(", ")}`);
    }
    // The law can be shaken off: three and five stars from the first story mission's start (cities only).
    if (seed === o.liveSeed && plan.won) {
      arm(o.wallMs, "open");
      try {
        rep.escapes = escapeProbes(spec, world, seed, plan, o.balance).map((e) => ({ stars: e.stars, outrun: e.outrun, outcome: e.outcome, seconds: e.seconds, from: e.from, ...(e.stuck ? { stuck: e.stuck } : {}) }));
      } finally {
        disarm();
      }
      for (const e of rep.escapes) o.progress(`  escape from ${e.stars} stars: ${e.outcome} in ${e.seconds}s`);
    }
  }
  for (const r of rep.runs) {
    rep.traffic.cars += r.traffic?.cars ?? 0;
    rep.traffic.moving += r.traffic?.moving ?? 0;
  }
  rep.traffic.share = rep.traffic.cars ? Math.round((rep.traffic.moving / rep.traffic.cars) * 100) / 100 : 1;
  return rep;
}
