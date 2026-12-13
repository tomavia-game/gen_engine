/**
 * The escape probe (issue #14): a game with a wanted level must let a player shake the law off. From the first
 * story mission's planned start, the bot is given `stars` stars and plays nothing but the escape skill
 * (drive.ts: away from the search circle and the pursuers, a garage, or a building to wait in) until the level
 * is gone. A probe the bot loses (dead or out of time) is a chase the player cannot get out of: pursuers that
 * spawn too close, a district with no way out, a level that never drops.
 */
import type { BuiltWorld, GameSpec, Issue, Sim } from "@gen/spec";
import { createSim } from "@gen/sim";
import type { MissionPlan, MissionStart } from "../../open/plan";
import { issue } from "../shared";
import { OpenBot } from "./bot";
import { startInjection, startPlacement } from "./start";
import type { OpenRunResult } from "./types";

/** Simulated seconds an escape may take: about three times five stars lost by waiting indoors (about 95 s on the city). */
export const ESCAPE_CAP = 300;

export interface EscapeRun extends OpenRunResult {
  /** Stars the probe started with. */
  stars: number;
  seed: number;
  /** Where it started: the first story mission's start. */
  from: string;
  /** Played with EscapeOptions.outrun. */
  outrun: boolean;
}

/** Does this game have a wanted level the player can raise to `stars`? */
export function hasWantedLevel(spec: GameSpec, stars: number): boolean {
  const w = spec.open?.wanted;
  if (!w?.faction || !spec.factions?.some((f) => f.id === w.faction)) return false;
  return w.max >= stars;
}

export interface EscapeOptions {
  /** Simulated-second cap (default ESCAPE_CAP). */
  cap?: number;
  /** Outrun the law only: no garage, no building to wait in. */
  outrun?: boolean;
  balance?: Record<string, number>;
  /** Called after every simulated step of the run (a test's watcher). */
  watch?: (sim: Sim) => void;
}

/** Lose `stars` stars from the start of `start` (its injection, beside its giver), with the bot's escape skill only. */
export function escapeRun(spec: GameSpec, world: BuiltWorld, seed: number, start: MissionStart, stars: number, o: EscapeOptions = {}): EscapeRun {
  const sim = createSim({ spec, world, seed, autostart: true, ...(o.balance && Object.keys(o.balance).length ? { balance: o.balance } : {}) });
  const place = startPlacement(spec, world, start);
  const inj = startInjection(spec, start);
  if (place) {
    inj.area = place.area;
    inj.pos = place.pos;
  }
  sim.inject(inj);
  sim.inject({ wanted: stars });
  sim.drainEvents();
  if (o.watch) {
    // After every simulated step, whoever takes it (the bot's skills step several times in one decision).
    const step = sim.step.bind(sim);
    const watch = o.watch;
    sim.step = (input) => {
      step(input);
      watch(sim);
    };
  }
  // An escape makes no progress a mission would see until a star drops (up to WANTED.escape of a level): the cap ends it.
  const cap = o.cap ?? ESCAPE_CAP;
  const bot = new OpenBot(sim, spec, { seed, softlockSeconds: cap });
  const label = `escape from ${stars} stars${o.outrun ? " by outrunning the law" : ""}`;
  bot.director = () => ({ goal: { kind: "escape", why: label, ...(o.outrun ? { outrun: true } : {}) }, label });
  bot.accept = () => false;
  const level = () => sim.state.open?.wanted?.level ?? 0;
  const deaths0 = sim.state.stats.deaths;
  const res = bot.run(() => {
    // Falling clears the stars too; that is being caught, not an escape.
    return level() === 0 || sim.state.stats.deaths > deaths0;
  }, cap);
  if (res.outcome === "done" && sim.state.stats.deaths > deaths0) {
    const p = sim.state.entities.find((e) => e.kind === "player");
    const stuck = { area: sim.state.areaId, x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), district: "", objective: label, note: `the law caught up: the player fell at ${level()} stars` };
    return { ...res, outcome: "lost", stuck, stars, seed, from: start.quest, outrun: !!o.outrun };
  }
  return { ...res, stars, seed, from: start.quest, outrun: !!o.outrun };
}

/** The probes a verify run makes: three stars, and five where the game goes that high, from the first story mission's start. */
export function escapeProbes(spec: GameSpec, world: BuiltWorld, seed: number, plan: MissionPlan, balance?: Record<string, number>): EscapeRun[] {
  const start = plan.missions.find((m) => m.kind === "story");
  if (!start || !hasWantedLevel(spec, 3)) return [];
  return [3, 5].filter((n) => hasWantedLevel(spec, n)).map((n) => escapeRun(spec, world, seed, start, n, { balance }));
}

/** A probe the bot lost: a chase a player may not get out of. A warning: the story does not depend on it. */
export function escapeIssues(runs: EscapeRun[]): Issue[] {
  return runs.filter((r) => r.outcome !== "done").map((r) => {
    const where = r.stuck ? `${r.stuck.area} at x ${r.stuck.x}, y ${r.stuck.y}` : "an unknown place";
    return issue("playtest.open_escape_failed", "open.wanted",
      `With ${r.stars} stars from the start of ${r.from} (seed ${r.seed}) the bot could not lose the law within ${Math.round(r.seconds)}s (${r.outcome}, at ${where}): ${r.stuck?.note ?? ""}.`,
      "Give the player a way out of a chase: a garage or an open building near the start, gentler heat (open.wanted.heat), or fewer stars (open.wanted.max).", "warn");
  });
}
