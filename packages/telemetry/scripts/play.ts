import { Tile, type Area, type BuiltWorld, type GameSpec, type Sim, type SimEvent } from "@gen/spec";
import { createSim } from "@gen/sim";
import { runStatic } from "@gen/verify";
import { Bot } from "@gen/verify/dynamic/bot";
import type { PlanHints } from "@gen/verify/dynamic/brain";
import { heldBossAt, stageCap } from "@gen/verify/dynamic/inject";
import { OpenBot } from "@gen/verify/dynamic/open/bot";
import { guideDirector, missionDirector, quiet } from "@gen/verify/dynamic/open/director";
import { missionCap, openPlaytests } from "@gen/verify/dynamic/open/playtest";
import { startInjection, startPlacement } from "@gen/verify/dynamic/open/start";
import { playthrough } from "@gen/verify/dynamic/playtest";
import { planHints } from "@gen/verify/dynamic/shared";
import { missionPlan } from "@gen/verify/open/plan";
import { followGuide, type GuidePoint } from "./guide";

export const DEFAULT_SECONDS = 180;
const TRIES_AT_A_BOSS = 6;
const GUIDE_IS_ENOUGH = new Set(["reach", "talk", "deliver", "collect", "gather", "defeat", "clear", "activate", "choice", "steal", "escort", "destroy"]);

export interface Spot {
  area: string;
  x: number;
  y: number;
}

export interface StageAsk {
  quest: string;
  stage: number;
  at?: Spot;
  seconds?: number;
  god?: boolean;
}

export interface Attempt {
  finished: boolean;
  seconds: number;
  start: Spot;
  end: Spot;
  knockdowns: number;
  fails: number;
  healthLost: number;
  hurtBy: [string, number][];
  guide: GuidePoint[];
  stuck: string;
}

export interface StageRun {
  reached: string;
  moved: string;
  seconds: number;
  bot: Attempt;
  guided: Attempt | null;
}

export type StageOutcome = { ok: true; run: StageRun } | { ok: false; why: string };

export interface WholeRun {
  finished: boolean;
  lines: string[];
}

export interface Played {
  spec: GameSpec;
  world: BuiltWorld;
  seed: number;
  balance: Record<string, number>;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

function here(sim: Sim): Spot {
  const st = sim.state;
  const id = st.open?.vehicle?.entity ?? st.player.entity;
  const p = st.entities.find((e) => e.id === id);
  return { area: st.areaId, x: round1(p?.x ?? 0), y: round1(p?.y ?? 0) };
}

const newSim = (g: Played, autostart: boolean): Sim =>
  createSim({ spec: g.spec, world: g.world, seed: g.seed, autostart, ...(Object.keys(g.balance).length ? { balance: g.balance } : {}) });

function hintsFor(spec: GameSpec): PlanHints {
  return planHints({ static: runStatic(spec, {}) });
}

const stageNow = (sim: Sim, quest: string): number => {
  const q = sim.state.quests.find((x) => x.id === quest);
  return !q || q.state === "inactive" ? -1 : q.state === "done" ? Infinity : q.stage;
};

interface Known {
  bossesDown: ReadonlySet<string>;
  consumed: ReadonlySet<string>;
}

type Reached = { save: string; note: string; known?: Known; set?: Record<string, number> } | { why: string };

function verdict(sim: Sim, quest: string, stage: number, note: string, reason: string, known?: Known): Reached {
  const now = stageNow(sim, quest);
  if (now === stage) return { save: sim.save(), note, ...(known ? { known } : {}) };
  const p = here(sim);
  if (now > stage) return { why: `stage ${stage} of ${quest} passed in the moment it began, so there is no state in which the player works on it` };
  return { why: `the bot did not get as far as stage ${stage} of ${quest}: ${reason || "it stopped"}, at tile ${Math.floor(p.x)},${Math.floor(p.y)} in ${p.area}` };
}

function reachRegional(g: Played, ask: StageAsk, hints: PlanHints): Reached {
  const sim = newSim(g, false);
  const bot = new Bot(sim, g.spec, { seed: g.seed, hints, maxBossAttempts: TRIES_AT_A_BOSS });
  const cap = Math.max(600, g.spec.meta.minutes * 90);
  const r = bot.runUntil(() => stageNow(sim, ask.quest) > ask.stage || (stageNow(sim, ask.quest) === ask.stage && sim.state.mode === "playing"), cap);
  return verdict(sim, ask.quest, ask.stage, `the bot played from the start of the game to the beginning of this stage in ${Math.round(sim.state.tick / 60)} seconds of play, and the state is that one`, `${r.reason} while on "${bot.task.why}" ${bot.navNote}`.trim(), bot);
}

export function asOnlyGoal(spec: GameSpec, quest: string): GameSpec {
  return { ...spec, quests: spec.quests.map((q) => ({ ...q, main: q.id === quest })), win: { ...spec.win, kind: "quest", ref: quest } };
}

function reachSide(g: Played, ask: StageAsk, hints: PlanHints): Reached {
  const sim = newSim(g, false);
  const bot = new Bot(sim, g.spec, { seed: g.seed, hints, maxBossAttempts: TRIES_AT_A_BOSS });
  const area = ask.at?.area ?? g.world.startArea;
  bot.runUntil(() => sim.state.areaId === area && sim.state.mode === "playing", Math.max(600, g.spec.meta.minutes * 90));
  if (sim.state.areaId !== area || sim.state.mode !== "playing") return { why: `the bot never came to ${area} on its way through the main story` };
  return { save: sim.save(), known: bot, set: { [ask.quest]: ask.stage }, note: `the bots play only the main story, so one played it until it first came to ${area}, and this side quest was then set to this stage` };
}

function openBot(sim: Sim, g: Played, quest: string): OpenBot {
  const bot = new OpenBot(sim, g.spec, { seed: g.seed, maxRetries: 3, maxBossDeaths: TRIES_AT_A_BOSS });
  bot.quest = quest;
  bot.director = missionDirector(quest);
  bot.accept = (q) => q === quest && !((sim.state.open?.wanted?.level ?? 0) > 0 && quiet(g.spec, q));
  return bot;
}

function reachOpen(g: Played, ask: StageAsk): Reached {
  const start = missionPlan(g.spec).missions.find((m) => m.quest === ask.quest);
  if (!start) return { why: `the mission plan holds no way to start ${ask.quest}` };
  const place = startPlacement(g.spec, g.world, start);
  if (!place) return { why: `neither the giver nor the place of ${ask.quest} is in the built world` };
  const sim = newSim(g, true);
  sim.inject({ ...startInjection(g.spec, start), area: place.area, pos: place.pos });
  sim.drainEvents();
  const bot = openBot(sim, g, ask.quest);
  const r = bot.run(() => stageNow(sim, ask.quest) > ask.stage || (stageNow(sim, ask.quest) === ask.stage && sim.state.mode === "playing"), missionCap(g.spec, start));
  return verdict(sim, ask.quest, ask.stage, "the mission was started with what the story gives by then, and the bot played it to the beginning of this stage", r.stuck ? `${r.stuck.objective} (${r.stuck.note})` : r.outcome);
}

export function standable(area: Area, cx: number, cy: number): boolean {
  if (cx < 0 || cy < 0 || cx >= area.w || cy >= area.h) return false;
  const t = (y: number) => (y < 0 ? Tile.Empty : area.tiles[y * area.w + cx]);
  if (area.view !== "side") return t(cy) === Tile.Empty;
  const open = (v: number | undefined) => v === Tile.Empty || v === Tile.OneWay || v === Tile.Ladder;
  return (t(cy) === Tile.Solid || t(cy) === Tile.OneWay) && open(t(cy - 1)) && open(t(cy - 2));
}

export function nearestStand(area: Area, x: number, y: number, reach = 12): { x: number; y: number } | null {
  let best: { x: number; y: number; d: number } | null = null;
  for (let cy = y - reach; cy <= y + reach; cy++) for (let cx = x - reach; cx <= x + reach; cx++) {
    const d = Math.hypot(cx - x, cy - y);
    if ((!best || d < best.d) && standable(area, cx, cy)) best = { x: cx, y: cy, d };
  }
  return best && { x: best.x, y: best.y };
}

function moveTo(sim: Sim, world: BuiltWorld, at: Spot): string {
  const area = world.areas[at.area];
  if (!area) throw new Error(`the built world has no area ${at.area}; it has ${Object.keys(world.areas).slice(0, 20).join(", ")}`);
  const spot = nearestStand(area, Math.floor(at.x), Math.floor(at.y));
  if (!spot) throw new Error(`nobody can stand near tile ${at.x},${at.y} in ${at.area} (${area.w} by ${area.h} tiles)`);
  sim.inject({ area: at.area, pos: { x: spot.x + 0.5, y: area.view === "side" ? spot.y : spot.y + 0.5 } });
  const same = spot.x === Math.floor(at.x) && spot.y === Math.floor(at.y);
  const stands = here(sim);
  if (Math.hypot(stands.x - spot.x, stands.y - spot.y) > 2) return `the player is in a vehicle in this state, which stays at tile ${Math.floor(stands.x)},${Math.floor(stands.y)}`;
  return same ? `the player was put at tile ${spot.x},${spot.y} in ${at.area}` : `the player was put at tile ${spot.x},${spot.y} in ${at.area}, the nearest place to ${at.x},${at.y} where one can stand`;
}

class Watch {
  readonly guide: GuidePoint[] = [];
  private readonly hurt = new Map<string, number>();
  private fails = 0;
  private readonly t0: number;
  private readonly deaths0: number;
  private readonly damage0: number;
  private readonly start: Spot;

  constructor(private readonly sim: Sim, private readonly ask: StageAsk) {
    this.t0 = sim.state.tick;
    this.deaths0 = sim.state.stats.deaths;
    this.damage0 = sim.state.stats.damageTaken;
    this.start = here(sim);
  }

  readonly events = (events: readonly SimEvent[]): void => {
    for (const e of events) this.event(e);
  };
  readonly event = (e: SimEvent): void => {
    if (e.t === "mission" && e.quest === this.ask.quest && e.state === "failed") this.fails++;
    if (e.t !== "player_hurt") return;
    const ref = this.sim.state.entities.find((x) => x.id === e.src)?.ref ?? "the ground or something else";
    this.hurt.set(ref, (this.hurt.get(ref) ?? 0) + e.dmg);
  };

  readonly done = (): boolean => {
    if (stageNow(this.sim, this.ask.quest) > this.ask.stage) return true;
    const g = this.sim.state.guide;
    const last = this.guide[this.guide.length - 1];
    if (g?.target && this.sim.state.mode === "playing") {
      const p = { area: g.target.area, x: Math.floor(g.target.x), y: Math.floor(g.target.y) };
      if (!last || last.instruction !== g.instruction || last.area !== p.area) this.guide.push({ t: round1((this.sim.state.tick - this.t0) / 60), instruction: g.instruction, ...p });
      else (last.x = p.x), (last.y = p.y);
    }
    return false;
  };

  result(finished: boolean, stuck: string): Attempt {
    const st = this.sim.state;
    return {
      finished, stuck: finished ? "" : stuck, seconds: round1((st.tick - this.t0) / 60), start: this.start, end: here(this.sim), fails: this.fails,
      knockdowns: st.stats.deaths - this.deaths0, healthLost: (st.stats.damageTaken - this.damage0) / Math.max(1, st.player.maxHp),
      hurtBy: [...this.hurt].sort((a, b) => b[1] - a[1]), guide: this.guide,
    };
  }
}

function attempt(g: Played, ask: StageAsk, from: Extract<Reached, { save: string }>, hints: PlanHints, seconds: number, guided: boolean): { result: Attempt; moved: string } {
  const sim = newSim(g, true);
  sim.load(from.save);
  sim.drainEvents();
  const moved = ask.at ? moveTo(sim, g.world, ask.at) : "the player stands where the stage began";
  if (ask.god) sim.inject({ godMode: true });
  if (from.set) sim.inject({ quests: from.set });
  if (!g.spec.open) {
    const objective = g.spec.quests.find((q) => q.id === ask.quest)!.stages[ask.stage]!.objective;
    const held = sim.state.boss ? {} : heldBossAt(g.spec, g.world, objective, { area: sim.state.areaId });
    if (held.bossPhase) sim.inject(held);
  }
  sim.drainEvents();
  const watch = new Watch(sim, ask);
  if (g.spec.open) {
    const bot = openBot(sim, g, ask.quest);
    if (guided) bot.director = guideDirector;
    bot.listeners.push(watch.event);
    const r = bot.run(watch.done, seconds);
    const stuck = r.stuck ? `${r.stuck.objective}: ${r.stuck.note}` : r.error ?? r.outcome;
    return { moved, result: watch.result(watch.done(), stuck) };
  }
  const bot = new Bot(sim, g.spec, { seed: g.seed, hints, maxBossAttempts: TRIES_AT_A_BOSS, fearless: !!ask.god, ...(ask.god ? { maxDodges: 0 } : {}), onEvents: watch.events });
  for (const b of from.known?.bossesDown ?? []) bot.bossesDown.add(b);
  for (const c of from.known?.consumed ?? []) bot.consumed.add(c);
  const r = guided ? followGuide(sim, g.spec, bot, watch.done, seconds) : bot.runUntil(watch.done, seconds);
  const reason = r.reason === "time" ? "time ran out" : r.reason;
  return { moved, result: watch.result(r.ok, `${reason}, while on "${bot.task.why}"${bot.navNote ? ` (${bot.navNote})` : ""}`) };
}

export function playStage(g: Played, ask: StageAsk): StageOutcome {
  const quest = g.spec.quests.find((q) => q.id === ask.quest);
  if (!quest) throw new Error(`the game has no quest ${ask.quest}; it has ${g.spec.quests.map((q) => q.id).join(", ")}`);
  const stage = quest.stages[ask.stage];
  if (!stage) throw new Error(`${ask.quest} has stages 0 to ${quest.stages.length - 1}`);
  const hints: PlanHints = g.spec.open ? { flags: new Set(), steps: [] } : hintsFor(g.spec);
  const side = !g.spec.open && !quest.main;
  const reached = g.spec.open ? reachOpen(g, ask) : side ? reachSide(g, ask, hints) : reachRegional(g, ask, hints);
  if ("why" in reached) return { ok: false, why: reached.why };
  const seconds = ask.seconds ?? Math.max(DEFAULT_SECONDS, stageCap(g.spec, stage.objective));
  const played = side ? { ...g, spec: asOnlyGoal(g.spec, ask.quest) } : g;
  const known = side ? hintsFor(played.spec) : hints;
  const bot = attempt(played, ask, reached, known, seconds, false);
  const follows = g.spec.open ? GUIDE_IS_ENOUGH.has(stage.objective.type) : !side;
  const guided = follows ? attempt(played, ask, reached, known, seconds, true).result : null;
  return { ok: true, run: { reached: reached.note, moved: bot.moved, seconds, bot: bot.result, guided } };
}

export function playWhole(g: Played): WholeRun {
  if (g.spec.open) {
    const r = openPlaytests(g.spec, () => g.world, { seeds: [g.seed], budgetMs: 60_000, extras: false, withBalance: g.balance, ladder: false, escape: false });
    const lines = r.runs.map((m) => `${m.quest}: ${m.outcome === "done" || m.outcome === "won" ? "finished" : m.outcome} in ${m.seconds} seconds${m.stuck ? `, stuck at tile ${Math.floor(m.stuck.x)},${Math.floor(m.stuck.y)} in ${m.stuck.area}: ${m.stuck.objective} (${m.stuck.note})` : ""}`);
    if (r.skipped.length) lines.push(`not played for lack of time: ${r.skipped.join(", ")}`);
    return { finished: r.skipped.length === 0 && r.runs.every((m) => m.outcome === "done" || m.outcome === "won"), lines };
  }
  const { run } = playthrough(g.spec, g.world, { seed: g.seed, hints: hintsFor(g.spec), balance: g.balance });
  const r = run.result;
  const lines = [`the game was ${r.outcome === "won" ? "won" : `not won (${r.outcome})`} after ${r.seconds} seconds of play with ${r.deaths} knock-downs; quests finished: ${r.questsDone.join(", ") || "none"}`];
  if (r.stuck) lines.push(`stuck at tile ${Math.floor(r.stuck.x)},${Math.floor(r.stuck.y)} in ${r.stuck.area}: ${r.stuck.objective} (${r.stuck.note})`);
  if (r.error) lines.push(`the bot or the simulation threw: ${r.error.split("\n")[0]}`);
  return { finished: r.outcome === "won", lines };
}
