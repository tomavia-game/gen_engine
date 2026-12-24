/**
 * Open-world playtests (docs/OPENWORLD.md, "Proving completable within the time
 * budget"):
 *
 * 1. Per-mission runs: for each mission on the static solver's winning path
 *    (`missionPlan`), story missions and the finale first, inject the state the plan
 *    predicts at its start (items, tools, flags, missions done, money, hour 10), put
 *    the bot beside the giver and play the mission to completion within a cap of
 *    simulated seconds. Activities and side missions follow while the budget allows;
 *    the rest are reported as checked statically only. Those the plan does not reach are
 *    played once, on the first seed, from a derived start (sides.ts, issue #85).
 * 2. The survival ladder (games with blocks): one run from a fresh start until the
 *    last tool tier is crafted (ladder.ts).
 *
 * Every run is independent (its own sim from an injection), so runs can be spread
 * over workers; here they run in order within a wall-clock budget.
 */
import { Flag, SIM_ACTIVATE_FRESH, WANTED, type BuiltWorld, type GameSpec, type Issue, type PlaytestResult, type Sim } from "@gen/spec";
import { createSim } from "@gen/sim";
import type { MissionPlan, MissionStart } from "../../open/plan";
import { missionPlan } from "../../open/plan";
import { issue } from "../shared";
import { OpenBot, type BossStart, type OpenBotOptions } from "./bot";
import { balanceOpenBosses, easeBosses, OPEN_CONFIRM, OPEN_TARGETS } from "./balance";
import type { BossBalance } from "../balance";
import { missionDirector, quiet } from "./director";
import { LADDER_CAP, ladderHeld, ladderIssues, ladderTools, type LadderRun } from "./ladder";
import type { OpenRunResult, OpenStuck } from "./types";
import { escapeIssues, escapeProbes, type EscapeRun } from "./escape";
import { PaceLog, type HungerTrace, type StageTime } from "./pace";
import { derivedSideStarts } from "./sides";
import { RACE_MIN_SECONDS } from "./unplayed";

/** Simulated-second caps per run (docs/OPENWORLD.md). */
/** Story and side missions have three to five stages in generated games, so their caps allow a fifth stage's play. */
export const OPEN_CAPS = { story: 300, side: 300, activity: 240, finale: 420, ladder: 1800 } as const;

export interface MissionRun extends OpenRunResult {
  /** Continued from the previous mission's end state instead of the plan's injection. */
  chained?: boolean;
  /** Played again from its planned start at home (finaleFromHome) after this fault on the way from the chain's end. */
  restarted?: string;
  /** Boss fights the run met (their saved starts, for auto-balance). */
  bossStarts?: BossStart[];
  /** Finished with the auto-balance multipliers (re-played from its boss fight after a lost or unbalanced fight). */
  balanced?: boolean;
  /** The finale's quest was finished and the game was not won (the win condition names something else). */
  noWin?: boolean;
  quest: string;
  kind: MissionStart["kind"];
  order: number;
  seed: number;
  /** Ambient traffic seen in the open area (`trafficSample`): driven cars near the player, and how many of them moved. */
  traffic?: TrafficCount;
  /** Where the run's time went, stage by stage (pace.ts; the human pass scales it to a person's pace). */
  stages?: StageTime[];
  /** The hunger bar over the run (games with hunger). */
  hunger?: HungerTrace;
}

/** Driven cars counted near the player once a second, and how many of them were moving (issue #31). */
export interface TrafficCount {
  cars: number;
  moving: number;
}

/** Cars within this many tiles of the player are counted: about what the player sees on foot, a little more. */
const TRAFFIC_NEAR = 40;

/**
 * Once a simulated second in the open area: count the cars someone drives (traffic, gangs; not the player's own, not
 * pursuers, not parked ones) near the player, and the ones moving. A street of cars that stand for minutes behind
 * one another is what issue #31 saw; the report's share makes it visible on every generated city.
 */
export function trafficSampler(sim: Sim): { sample: () => void; count: TrafficCount } {
  const count: TrafficCount = { cars: 0, moving: 0 };
  let last = -Infinity;
  const sample = () => {
    const st = sim.state;
    if (st.tick - last < 60 || !st.open || st.mode !== "playing") return;
    const p = st.entities.find((e) => e.kind === "player");
    if (!p || !st.areaId.startsWith("open")) return;
    last = st.tick;
    const mine = st.open.vehicle?.entity;
    for (const e of st.entities) {
      if (e.kind !== "vehicle" || e.id === mine || !(e.flags & Flag.Driving) || e.flags & (Flag.Owned | Flag.Pursuing) || e.hp <= 0) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) > TRAFFIC_NEAR) continue;
      count.cars++;
      if (Math.hypot(e.vx, e.vy) > 0.5) count.moving++;
    }
  };
  return { sample, count };
}

/**
 * The simulated-second cap of a mission run: OPEN_CAPS by kind, plus 60 s for every survival work stage
 * (gather, craft, build) beyond the second, up to the finale's cap. A mission of four survival chores (mine
 * iron, smelt, make the anvil, make the coat) is more play than a mission of two, as for a person; the cap is
 * the playtest's budget, not a timer in the game.
 */
export function missionCap(spec: GameSpec, start: MissionStart): number {
  const base: number = OPEN_CAPS[start.kind];
  const q = spec.quests.find((x) => x.id === start.quest);
  const work = q ? q.stages.filter((st) => st.objective.type === "gather" || st.objective.type === "craft" || st.objective.type === "build").length : 0;
  return Math.min(Math.max(base, OPEN_CAPS.finale), base + 60 * Math.max(0, work - 2) + (work >= 2 ? 60 : 0)) + escapeTime(spec, q);
}

/**
 * Time a mission's escape stages may take by the game's own rules, on top of the cap: losing the wanted level
 * from the game's highest star takes the sum of WANTED.escape up to it once the player is out of sight and out
 * of the search circle (62 s from four stars, 90 s from five), and that is waiting, not play the cap was sized
 * for. Counted for every stage that asks to escape the law; the stage may begin with fewer stars, the cap is a
 * budget. (A published courier city's "Break the Valve Locks": hiding from four stars left the bot 14 s short
 * of a 300 s cap with the keycard in reach.)
 */
export function escapeTime(spec: GameSpec, q: GameSpec["quests"][number] | undefined): number {
  const law = spec.open?.wanted?.faction;
  if (!q || !law) return 0;
  const max = Math.max(1, Math.min(5, spec.open?.wanted?.max ?? 5));
  let decay = 0;
  for (let s = 1; s <= max; s++) decay += WANTED.escape[s] ?? 0;
  const n = q.stages.filter((st) => st.objective.type === "escape" && (!st.objective.ref || st.objective.ref === law)).length;
  return n * decay;
}

export { besidePoint, startInjection, startPlacement } from "./start";
import { startInjection, startPlacement } from "./start";

export interface MissionRunOptions extends Partial<OpenBotOptions> {
  /** Override the cap (simulated seconds). */
  cap?: number;
  /** SimOptions.balance for the run's sim (auto-balance multipliers). */
  balance?: Record<string, number>;
}

/**
 * Play one mission from its injected start, or (with `from`) continuing the sim a
 * previous mission run ended in: the player then walks to the giver themselves and
 * keeps what that run left (mined seals, leftover materials, placed stations, money).
 */
export function playMission(spec: GameSpec, world: BuiltWorld, seed: number, start: MissionStart, o: MissionRunOptions = {}, from?: Sim): { bot: OpenBot; run: MissionRun; sim: Sim } {
  const sim = from ?? createSim({ spec, world, seed, autostart: true, ...(o.balance && Object.keys(o.balance).length ? { balance: o.balance } : {}) });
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
  const bot = new OpenBot(sim, spec, { seed, ...o });
  bot.quest = start.quest;
  bot.director = missionDirector(start.quest);
  const pace = (bot.pace = new PaceLog(spec, start.quest));
  // A quiet mission (a tail, a stage the law must not see) offered with the law on the bot's heels is turned down
  // until the wanted level is gone, as the director's escape goal intends: the offer comes back.
  bot.accept = (q) => q === start.quest && !((sim.state.open?.wanted?.level ?? 0) > 0 && quiet(spec, q));
  const cap = o.cap ?? missionCap(spec, start);
  const traffic = trafficSampler(sim);
  const done = () => sim.state.quests.find((q) => q.id === start.quest)?.state === "done";
  // Played on from where the last mission ended: the walk to this one's start is not its time.
  const notTaken = () => sim.state.quests.find((q) => q.id === start.quest)?.state === "inactive";
  const res = place ? bot.run(() => (traffic.sample(), done()), cap, from ? notTaken : undefined) : {
    outcome: "softlock" as const, seconds: 0, cpuMs: 0, deaths: 0, retries: 0, drove: 0, log: [],
    stuck: { area: "", x: 0, y: 0, district: "", objective: `${start.quest}: take the mission`, note: `neither the giver ${start.giver || "-"} nor the place ${start.at || "-"} is in the built world` },
  };
  // Finishing the finale wins the game; that is the mission passing.
  const { outcome, noWin } = place ? judgeWin(spec, sim, bot, start.quest, start.kind, res.outcome, done()) : { outcome: res.outcome, noWin: undefined };
  pace.finish(spec, sim.state);
  return { bot, sim, run: { ...res, outcome, ...(noWin ? { stuck: noWin, noWin: true } : {}), quest: start.quest, kind: start.kind, order: start.order, seed, chained: !!from, ...(bot.bossStarts.length ? { bossStarts: bot.bossStarts } : {}), ...(traffic.count.cars ? { traffic: traffic.count } : {}) , ...(pace.stages.length ? { stages: pace.stages } : {}), ...(pace.hunger ? { hunger: pace.hunger } : {}) } };
}

/** Ticks a finished finale is given to end the game (the win is judged once a tick; rewards and an ending rule may take a few). */
const WIN_TICKS = 30;

/**
 * A finished mission is "done"; a finished finale only when the game is then won (study round A,
 * sky-shepherd-01: the win was a boss the finale never fought, and the game could not be won). Shared by a
 * mission's run and its replay from a boss fight (code review 4, finding 11b).
 */
function judgeWin(spec: GameSpec, sim: Sim, bot: OpenBot, quest: string, kind: MissionStart["kind"], raw: OpenRunResult["outcome"], finished: boolean): { outcome: OpenRunResult["outcome"]; noWin?: OpenStuck } {
  const outcome = raw === "won" && finished ? "done" : raw;
  if (kind !== "finale" || outcome !== "done") return { outcome };
  for (let i = 0; i < WIN_TICKS && sim.state.mode === "playing"; i++) bot.idle();
  if (sim.state.mode === "won") return { outcome };
  const p = sim.state.entities.find((e) => e.id === sim.state.player.entity);
  return {
    outcome: "softlock",
    noWin: { area: sim.state.areaId, x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), district: "", objective: `${quest}: win the game`, note: `the finale is finished and the game is not won: the win condition is ${spec.win.kind}${spec.win.ref ? ` ${spec.win.ref}` : ""}` },
  };
}

/**
 * Finish a mission from one of its boss fights with balance multipliers: load the sim
 * saved as the boss appeared and play on until the mission passes (two lost fights
 * end it, as in every run). The confirmation run of auto-balance.
 */
export function replayFromBoss(spec: GameSpec, world: BuiltWorld, seed: number, start: BossStart, kind: MissionStart["kind"], balance: Record<string, number>, cap: number): OpenRunResult & { noWin?: boolean } {
  const sim = createSim({ spec, world, seed, autostart: true, balance });
  sim.load(start.save);
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed });
  bot.quest = start.quest;
  bot.director = missionDirector(start.quest);
  bot.accept = (q) => q === start.quest;
  const done = () => sim.state.quests.find((q) => q.id === start.quest)?.state === "done";
  const res = bot.run(done, cap);
  const { outcome, noWin } = judgeWin(spec, sim, bot, start.quest, kind, res.outcome, done());
  return { ...res, outcome, ...(noWin ? { stuck: noWin, noWin: true } : {}) };
}

/** Take these bosses' multipliers out of a report: they play with the spec's own numbers again. */
export function dropBalance(out: Pick<OpenPlaytestReport, "balance" | "bosses">, refs: string[]): void {
  for (const ref of refs) {
    delete out.balance[`${ref}.hp`];
    delete out.balance[`${ref}.damage`];
    const row = out.bosses.find((x) => x.ref === ref);
    if (row) Object.assign(row, { hp: 1, damage: 1, after: row.before, inWindow: false });
  }
}

export interface OpenPlaytestOptions {
  seeds: number[];
  /** Wall-clock budget for all runs (ms); missions not reached in time are reported as static-only. */
  budgetMs?: number;
  /** Play side missions and activities too when the budget allows (default true). */
  extras?: boolean;
  plan?: MissionPlan;
  bot?: Partial<OpenBotOptions>;
  /** Run the survival ladder from a fresh start (games with blocks; default true). */
  ladder?: boolean;
  /**
   * Auto-balance the bosses the runs meet (default true): after the first seed, every boss
   * met is balanced from its saved start, the boss missions of that seed are finished again
   * with the multipliers, and later seeds play with them.
   */
  balance?: boolean;
  /** Multipliers to play with from the start (a stored GameBundle.balance); no balancing then. */
  withBalance?: Record<string, number>;
  /**
   * Continue each story mission from the end of the one before when that one passed
   * (default true): world edits, leftovers and stations carry over as they would for
   * a player. A mission after a failed one starts from the plan's injection, so one
   * failure never hides the rest.
   */
  chain?: boolean;
  /** VerifyOptions.finaleFromHome: a chained finale stuck on the way is played again from its planned start. */
  finaleFromHome?: boolean;
  /** Run the escape probes on the first seed of a game with a wanted level (default true; escape.ts). */
  escape?: boolean;
}

export interface OpenPlaytestReport {
  runs: MissionRun[];
  /** Missions on the plan not played for lack of time. */
  skipped: string[];
  ladder?: LadderRun;
  /** Ambient traffic over every mission run (issue #31): driven cars counted near the player and the share moving. */
  traffic: TrafficCount & { share: number };
  /** Escape probes (issue #14): three and five stars lost from the first story mission's start, first seed only. */
  escapes: EscapeRun[];
  /** Auto-balance multipliers (empty when no boss was met or none needed changing). */
  balance: Record<string, number>;
  bosses: BossBalance[];
  cpuMs: number;
  simSeconds: number;
  wallMs: number;
}

/** A run stuck getting somewhere (to its giver or on the way to its target), not in the mission itself. */
function onTheWay(run: MissionRun): boolean {
  const st = run.stuck;
  if (!st) return false;
  return /: take the mission\b/.test(st.objective) || /no headway|no walkable path|cannot reach|no open way|exit toward|unreachable/.test(st.note ?? "");
}

/** The order runs are made in: story and finale missions by plan order, then the rest. */
export function runOrder(plan: MissionPlan): MissionStart[] {
  const main = plan.missions.filter((m) => m.kind === "story" || m.kind === "finale");
  const rest = plan.missions.filter((m) => m.kind !== "story" && m.kind !== "finale");
  return [...main, ...rest];
}

/** Every open-world playtest of one verify run. */
export function openPlaytests(spec: GameSpec, worldFor: (seed: number) => BuiltWorld, o: OpenPlaytestOptions): OpenPlaytestReport {
  const t0 = performance.now();
  const plan = o.plan ?? missionPlan(spec);
  const budget = o.budgetMs ?? Infinity;
  const out: OpenPlaytestReport = { runs: [], skipped: [], escapes: [], traffic: { cars: 0, moving: 0, share: 1 }, balance: { ...(o.withBalance ?? {}) }, bosses: [], cpuMs: 0, simSeconds: 0, wallMs: 0 };
  let balanced = !!o.withBalance || o.balance === false;
  const order = runOrder(plan);
  const seeds = o.seeds.length ? o.seeds : [spec.meta.seed];
  // Side missions and activities the plan does not reach are played once, on the first seed, from a derived
  // start (issue #85): after everything on the plan, within the same budget, as warnings when they fail.
  const derived = o.extras === false || !plan.won ? [] : derivedSideStarts(spec, plan).starts;
  for (const seed of seeds) {
    const world = worldFor(seed);
    let prev: Sim | undefined;
    // Survival games: the chain of story missions from the first is the ladder run, with real physics
    // from the first mission's start; tiers are timed on the chain's own clock.
    const tiers = (spec.blocks?.length ?? 0) > 0 && (spec.recipes?.length ?? 0) > 0 && o.ladder !== false ? ladderTools(spec) : [];
    const ladder = tiers.length ? { at: {} as Record<string, number>, reached: [] as string[], unbroken: true, missions: [] as string[], cpuMs: 0, last: undefined as MissionRun | undefined } : null;
    for (const m of seed === seeds[0] ? [...order, ...derived] : order) {
      const main = m.kind === "story" || m.kind === "finale";
      if (!main && o.extras === false) continue;
      if (performance.now() - t0 > budget) {
        if (!out.skipped.includes(m.quest)) out.skipped.push(m.quest);
        continue;
      }
      const from = main && o.chain !== false && prev && prev.state.mode !== "won" ? prev : undefined;
      let { run, sim } = playMission(spec, world, seed, m, { ...o.bot, balance: out.balance }, from);
      // The last repair rung: a finale played on from where the mission before ended, stuck on the way (an island
      // the bot cannot leave, a giver it cannot reach from there), is played from its planned start at home.
      if (o.finaleFromHome && from && m.kind === "finale" && run.outcome !== "done" && onTheWay(run)) {
        const again = playMission(spec, world, seed, m, { ...o.bot, balance: out.balance });
        again.run.restarted = run.stuck?.note ?? run.outcome;
        ({ run, sim } = again);
      }
      prev = main && run.outcome === "done" ? sim : undefined;
      if (ladder && main && ladder.unbroken && ladder.reached.length < tiers.length) {
        ladder.cpuMs += run.cpuMs;
        ladder.last = run;
        for (const t of tiers) if (ladder.at[t] === undefined && ladderHeld(spec, sim.state.player.inventory, t)) {
          ladder.at[t] = Math.round(sim.state.tick / 6) / 10;
          ladder.reached.push(t);
        }
        if (run.outcome === "done") ladder.missions.push(m.quest);
        else ladder.unbroken = false;
      }
      out.runs.push(run);
      out.cpuMs += run.cpuMs;
      out.simSeconds += run.seconds;
    }
    if (!balanced) {
      balanced = true;
      const mine = out.runs.filter((r) => r.seed === seed);
      const starts = mine.flatMap((r) => r.bossStarts ?? []);
      if (starts.length) {
        // Balance from this seed's fights, within what is left of the budget (half of it at most).
        const left = Math.max(5_000, (budget === Infinity ? 120_000 : budget - (performance.now() - t0)) * 0.5);
        const b = balanceOpenBosses(spec, world, starts, seed, left, out.balance, OPEN_TARGETS);
        out.balance = b.balance;
        out.bosses = b.bosses;
        out.cpuMs += b.cpuMs;
        // Confirm: every boss mission of this seed finished again from its fight with the multipliers.
        for (const r of mine) {
          const st = r.bossStarts?.[0];
          if (!st || !Object.keys(out.balance).length) continue;
          let re = replayFromBoss(spec, world, seed, st, r.kind, out.balance, OPEN_CAPS[r.kind]);
          out.cpuMs += re.cpuMs;
          out.simSeconds += re.seconds;
          // A mission the run did not finish, lost again from its fight at the confirmed numbers: the replay on this
          // seed is the fight that decides, so its bosses are eased a step at a time (as the confirmation eases) and
          // it is replayed, at most OPEN_CONFIRM.rounds times (stream C, #130: confirmed on three seeds, lost on this one).
          const refs = [...new Set((r.bossStarts ?? []).map((s) => s.ref))];
          for (let k = 0; r.outcome !== "done" && re.outcome !== "done" && k < OPEN_CONFIRM.rounds; k++) {
            if (!easeBosses(out, refs)) break;
            const again = replayFromBoss(spec, world, seed, st, r.kind, out.balance, OPEN_CAPS[r.kind]);
            out.cpuMs += again.cpuMs;
            out.simSeconds += again.seconds;
            re = again;
          }
          // Balance never turns a mission the bot finished into one it loses. One fight is one sample, so a boss
          // can be made harder on the strength of a lucky one; when the confirmation then fails, every boss of
          // this mission goes back to the numbers the run was finished with, and that run stands.
          if (r.outcome === "done" && re.outcome !== "done") {
            dropBalance(out, (r.bossStarts ?? []).map((s) => s.ref));
            continue;
          }
          Object.assign(r, { ...re, quest: r.quest, kind: r.kind, order: r.order, seed: r.seed, chained: r.chained, bossStarts: r.bossStarts, balanced: true, seconds: Math.round((r.seconds + re.seconds) * 10) / 10, cpuMs: r.cpuMs + re.cpuMs });
        }
      }
    }
    // The law can be shaken off (issue #14): cheap runs (a second or two), on the first seed only.
    if (o.escape !== false && seed === seeds[0] && plan.won) out.escapes = escapeProbes(spec, world, seed, plan, out.balance);
    for (const e of out.escapes) if (e.seed === seed) out.cpuMs += e.cpuMs;
    // A ladder with no mission run (nothing on the plan) is not a ladder result: the missions say why. Nor is a
    // chain that was cut short without failing: story missions skipped for lack of time (reported static-only)
    // or a plan with no winning path (its static errors say why). Only a chain that played every story mission
    // of a winning plan, or failed on the way, is a ladder verdict.
    const cutShort = !!ladder && ladder.unbroken && ladder.reached.length < tiers.length && (!plan.won || order.some((m) => (m.kind === "story" || m.kind === "finale") && out.skipped.includes(m.quest)));
    if (ladder && !out.ladder && ladder.last && !cutShort) {
      const last = ladder.last;
      const done = ladder.reached.length === tiers.length;
      const seconds = done ? Math.max(...Object.values(ladder.at)) : (last ? Object.values(ladder.at).reduce((a, b) => Math.max(a, b), 0) : 0);
      out.ladder = {
        outcome: done ? "done" : last?.outcome === "done" ? "timeout" : last?.outcome ?? "timeout", seconds, cpuMs: ladder.cpuMs, deaths: 0, retries: 0, drove: 0, log: [],
        seed, tiers, reached: ladder.reached, at: ladder.at, missions: ladder.missions,
        ...(done || !last?.stuck ? {} : { stuck: last.stuck }),
        ...(done && seconds > LADDER_CAP ? { outcome: "timeout" as const } : {}),
      };
    }
  }
  for (const r of out.runs) {
    out.traffic.cars += r.traffic?.cars ?? 0;
    out.traffic.moving += r.traffic?.moving ?? 0;
  }
  out.traffic.share = out.traffic.cars ? Math.round((out.traffic.moving / out.traffic.cars) * 100) / 100 : 1;
  out.wallMs = Math.round(performance.now() - t0);
  return out;
}

/** A mission run as a PlaytestResult row (questsDone carries the mission). */
export function asPlaytest(run: MissionRun): PlaytestResult {
  const r: PlaytestResult = {
    seed: run.seed, skill: "mid", outcome: run.outcome === "done" || run.outcome === "won" ? "won" : run.outcome === "failed" ? "lost" : run.outcome,
    seconds: run.seconds, deaths: run.deaths, kills: 0, damageTaken: 0, questsDone: run.outcome === "done" || run.outcome === "won" ? [run.quest] : [],
    regionsVisited: [], bossFights: {},
  };
  if (run.stuck) r.stuck = { area: run.stuck.area, x: run.stuck.x, y: run.stuck.y, objective: run.stuck.objective, note: run.stuck.note };
  if (run.error) r.error = run.error;
  return r;
}

/** Spec path of a mission's current stage objective, from a stuck objective label ("m1 stage 2 (...)"). */
function stagePath(spec: GameSpec, quest: string, objective: string): string {
  const qi = spec.quests.findIndex((q) => q.id === quest);
  if (qi < 0) return "";
  const m = new RegExp(`^${quest} stage (\\d+)`).exec(objective);
  return m ? `quests[${qi}].stages[${Number(m[1]) - 1}]` : `quests[${qi}]`;
}

/** Issues for one mission run, written for repair: which mission, which stage, what the bot tried and where it got stuck. */
export function missionIssues(spec: GameSpec, run: MissionRun): Issue[] {
  if (run.outcome === "done" || run.outcome === "won") return [];
  const q = spec.quests.find((x) => x.id === run.quest);
  const title = q?.title ?? run.quest;
  const st = run.stuck;
  const path = stagePath(spec, run.quest, st?.objective ?? "");
  const where = st ? `${st.district ? `${spec.regions.find((r) => r.id === st.district)?.name ?? st.district} ` : ""}(${st.area} at x ${st.x}, y ${st.y})` : "an unknown place";
  const doing = st?.objective ?? "";
  const tag = `Mission "${title}" (${run.quest}, ${run.kind}, seed ${run.seed})`;
  const main = run.kind === "story" || run.kind === "finale";
  const sev = main ? undefined : "warn";
  if (run.noWin) {
    return [issue("playtest.open_finale_no_win", "win", `${tag}: the bot finished the last mission and the game went on: ${st?.note ?? "the game was not won"}.`,
      `Set win to { kind: "quest", ref: "${run.quest}" } so finishing the finale wins; if a boss ends the story, make defeating it the finale's last stage.`)];
  }
  switch (run.outcome) {
    case "error":
      return [issue("playtest.open_bot_error", path, `${tag}: the playtest crashed: ${(run.error ?? "").split("\n")[0]}.`, "This is an engine bug, not a spec problem; report it.")];
    case "failed":
      return [issue("playtest.open_mission_failed", path, `${tag} failed even after a retry, at ${where}, while working on ${doing}: ${st?.note ?? ""}.`,
        "Give the stage more time (a higher timer tier), a shorter route, or a fail condition the player can avoid; check that what the stage needs (a vehicle, an escort's path) is near its start.", sev)];
    case "timeout":
      return [issue("playtest.open_mission_timeout", path, `${tag} was not finished within ${run.seconds}s of play; the bot was at ${where}, working on ${doing}: ${st?.note ?? ""}.`,
        "Shorten the mission (fewer or closer stages, a giver nearer its first target) or make its next step clearer.", sev)];
    case "lost": {
      const boss = /gave up on boss (\S+)/.exec(st?.note ?? "")?.[1];
      const bi = boss ? spec.bosses.findIndex((b) => b.id === boss) : -1;
      if (bi >= 0) {
        return [issue("playtest.open_mission_lost", `bosses[${bi}]`, `${tag}: the mid-skill bot lost the fight with ${spec.bosses[bi]!.name} at ${where}: ${st?.note ?? ""}.`,
          `Lower ${spec.bosses[bi]!.name}'s toughness or attack power, or make sure the missions before it give a stronger weapon or heals; auto-balance could not bring the fight into reach${run.balanced ? " (the run was finished with its multipliers)" : ""}.`, sev)];
      }
      return [issue("playtest.open_mission_lost", path, `${tag}: the game was lost at ${where} while working on ${doing}: ${st?.note ?? ""}.`, "Lower the danger on the way (enemy toughness, wanted stars a stage adds).", sev)];
    }
    default:
      return [issue("playtest.open_mission_stuck", path, `${tag} is stuck at ${where} on ${doing}: ${st?.note ?? "no progress"}.`,
        "Make sure what this stage needs is reachable from where it starts: its target place in an open district, the vehicle or item it names spawned there, any crossing it needs already open.", sev)];
  }
}

/** Fewer driven cars than this in a report's samples say nothing about the traffic (a survival game, a short run). */
export const TRAFFIC_MIN_SAMPLES = 200;
/** Below this share of driven cars moving, the streets look parked (issue #31 saw almost none moving). */
export const TRAFFIC_MIN_SHARE = 0.5;

/** A city whose traffic stands still around the player: a warning with the share the runs saw. */
export function trafficIssues(t: OpenPlaytestReport["traffic"] | undefined): Issue[] {
  if (!t || t.cars < TRAFFIC_MIN_SAMPLES || t.share >= TRAFFIC_MIN_SHARE) return [];
  return [issue("playtest.open_traffic_stalled", "open",
    `Only ${Math.round(t.share * 100)}% of the driven cars near the player were moving over the mission runs (${t.moving} of ${t.cars} counted once a second): the streets look parked.`,
    "This is an engine fault (traffic that never gives up waiting), not a spec problem; report it. Fewer cars (a lower district traffic tier) makes it rarer.", "warn")];
}

/** Issues for the whole open playtest: failed runs, skipped missions, the ladder. */
export function openIssues(spec: GameSpec, rep: OpenPlaytestReport): Issue[] {
  const out: Issue[] = [];
  for (const r of rep.runs) out.push(...missionIssues(spec, r));
  if (rep.skipped.length) {
    out.push(issue("playtest.open_static_only", "", `Not played for lack of time (checked statically only): ${rep.skipped.join(", ")}.`));
  }
  if (rep.ladder) out.push(...ladderIssues(spec, rep.ladder));
  out.push(...escapeIssues(rep.escapes ?? []));
  out.push(...trafficIssues(rep.traffic));
  out.push(...unplayedIssues(spec, rep.runs));
  out.push(...shortRaceIssues(spec, rep.runs));
  out.push(...guideIssues(spec, rep.runs));
  for (const r of rep.runs) {
    if (!r.restarted) continue;
    const title = spec.quests.find((q) => q.id === r.quest)?.title ?? r.quest;
    out.push(issue("playtest.open_finale_home", "", `The finale "${title}" (seed ${r.seed}) was played from its start at home: from where the mission before ended the bot got stuck on the way (${r.restarted.slice(0, 160)}).`));
  }
  return out;
}

/**
 * Stages of a story mission or the finale that began and passed within one step in some run
 * (bot.ts watches them, unplayed.ts): one error per stage, with the seeds it happened on. The
 * open repair ladder drops such a stage.
 */
/** Craft lines of the guide that stood without their inputs during a run (guidewatch.ts): one warning per line. */
export function guideIssues(spec: GameSpec, runs: MissionRun[]): Issue[] {
  const out: Issue[] = [];
  const seen = new Set<string>();
  for (const r of runs) {
    const qi = spec.quests.findIndex((q) => q.id === r.quest);
    for (const f of r.guideFaults ?? []) {
      if (seen.has(f.line)) continue;
      seen.add(f.line);
      out.push(issue("playtest.open_guide_undoable", qi >= 0 && f.stage >= 0 ? `quests[${qi}].stages[${f.stage}]` : qi >= 0 ? `quests[${qi}]` : "",
        `While "${spec.quests[qi]?.title ?? r.quest}" was played (seed ${r.seed}) the guide said "${f.line}" for ${f.seconds} s although the player did not hold what it takes (${f.lacks}): a step the guide names that cannot be done.`,
        "The guide must name where the missing input comes from first; check the recipes for a ring (an item made only from what is made of it)."));
    }
  }
  return out;
}

/** Race stages the bot finished within seconds of their start (unplayed.ts `brief`): one error per stage. */
export function shortRaceIssues(spec: GameSpec, runs: MissionRun[]): Issue[] {
  const seen = new Map<string, { qi: number; k: number; seeds: number[] }>();
  for (const r of runs) {
    const qi = spec.quests.findIndex((q) => q.id === r.quest);
    if (qi < 0) continue;
    for (const k of r.shortRaces ?? []) {
      const row = seen.get(`${qi}:${k}`) ?? { qi, k, seeds: [] };
      if (!row.seeds.includes(r.seed)) row.seeds.push(r.seed);
      seen.set(`${qi}:${k}`, row);
    }
  }
  const out: Issue[] = [];
  for (const { qi, k, seeds } of seen.values()) {
    const q = spec.quests[qi]!;
    const st = q.stages[k];
    if (!st) continue;
    out.push(issue("playtest.open_race_short", `quests[${qi}].stages[${k}]`,
      `Mission "${q.title}" (${q.id}), stage ${k + 1} "${st.text}" is a race the playtest finished within ${RACE_MIN_SECONDS} seconds of its start (seed ${seeds.join(", ")}): there is no race to drive.`,
      "Give the race a start and a finish on the roads that are apart, or make the stage a drive and say so."));
  }
  return out;
}

function wonUnplayed(spec: GameSpec, q: GameSpec["quests"][number], k: number): boolean {
  return q.mission?.kind === "finale" && k === q.stages.length - 1 && (spec.meta.sim ?? 1) >= SIM_ACTIVATE_FRESH;
}

export function unplayedIssues(spec: GameSpec, runs: MissionRun[]): Issue[] {
  const seen = new Map<string, { qi: number; k: number; seeds: number[] }>();
  for (const r of runs) {
    if ((r.kind !== "story" && r.kind !== "finale") || !r.unplayed?.length) continue;
    const qi = spec.quests.findIndex((q) => q.id === r.quest);
    if (qi < 0) continue;
    for (const k of r.unplayed) {
      const key = `${qi}:${k}`;
      const row = seen.get(key) ?? { qi, k, seeds: [] };
      if (!row.seeds.includes(r.seed)) row.seeds.push(r.seed);
      seen.set(key, row);
    }
  }
  const out: Issue[] = [];
  for (const { qi, k, seeds } of seen.values()) {
    const q = spec.quests[qi]!;
    const st = q.stages[k];
    if (!st) continue;
    const o = st.objective;
    out.push(issue("playtest.open_stage_unplayed", `quests[${qi}].stages[${k}]`,
      `Mission "${q.title}" (${q.id}), stage ${k + 1} "${st.text}" (${o.type}${o.ref ? ` ${o.ref}` : ""}) passed in the moment it began (seed ${seeds.join(", ")}): the player never plays it.`,
      "Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins.",
      wonUnplayed(spec, q, k) ? "error" : undefined));
  }
  return out;
}
