/**
 * Bot play of a regional game (no spec.open): the verify playtest bot plays the whole game
 * from the start, once per skill and seed. This is `playthrough()` from
 * packages/verify/src/dynamic/playtest.ts with the sim built here, so the study's tap
 * (deaths, saves, the wall cap) sits on it.
 */
import { createSim } from "../../../packages/sim/src/index.ts";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
import type { BuiltWorld, GameSpec, PlaytestResult } from "../../../packages/spec/src/index.ts";
import { runStatic } from "../../../packages/verify/src/static.ts";
import { planHints, playCap, placePath } from "../../../packages/verify/src/dynamic/shared.ts";
import { Bot } from "../../../packages/verify/src/dynamic/bot.ts";
import type { RegionStats, TracePoint } from "../../../packages/verify/src/dynamic/types.ts";
import { arm, disarm, isCap, lastLines, tapSim, type Death, type SavedState } from "./tap.ts";
import { round1 } from "./md.ts";

export type Skill = "low" | "mid" | "high";

export interface RegionalRun {
  seed: number;
  skill: Skill;
  /** The play page's own seed (the world people play). */
  liveSeed: boolean;
  outcome: PlaytestResult["outcome"] | "cap";
  seconds: number;
  wallMs: number;
  deaths: number;
  kills: number;
  damageTaken: number;
  questsDone: string[];
  questsTotal: number;
  regionsVisited: string[];
  regions: (RegionStats & { id: string; name: string; damagePct: number })[];
  bosses: { id: string; name: string; won: boolean; seconds: number; hpLostPct: number; attempts: number }[];
  stuck?: PlaytestResult["stuck"] & { where: string };
  error?: string;
  deathsAt: (Death & { where: string })[];
  /** Last decision-log lines when the run did not win. */
  log?: string[];
  /** Trace file (relative to the run dir) and its point count. */
  trace?: { file: string; points: number };
  /** Saved states (live seed, mid skill only). */
  saves?: SavedState[];
  /** Simulated-second cap of the run. */
  cap: number;
}

export interface RegionalOptions {
  seeds: number[];
  skills: Skill[];
  wallMs: number;
  balance: Record<string, number>;
  bossAttempts: number;
  liveSeed: number;
}

export function playRegional(spec: GameSpec, o: RegionalOptions, each: (run: RegionalRun, trace: TracePoint[]) => void): void {
  const st = runStatic(spec, {});
  const hints = planHints({ static: st });
  const worlds = new Map<number, BuiltWorld>();
  for (const seed of o.seeds) {
    const world = worlds.get(seed) ?? buildWorld(spec, seed);
    worlds.set(seed, world);
    for (const skill of o.skills) {
      const live = seed === o.liveSeed;
      const sim = createSim({ spec, world, seed, balance: o.balance });
      const tap = tapSim(sim, spec, world);
      const keepSaves = live && skill === "mid";
      if (keepSaves) {
        // A save as each area is first entered and as each boss appears: places the browser step can start from.
        tap.onDrain = (ev) => {
          if (sim.state.mode === "playing") tap.snap("start", "the start of play, past the title and intro");
          for (const e of ev) {
            if (e.t === "area") tap.snap(`area-${e.to}`, `entered ${e.to}`);
            else if (e.t === "boss" && e.state === "intro") tap.snap(`boss-${e.ref}`, `${e.ref} appears`);
          }
        };
      }
      const cap = playCap(spec);
      const bot = new Bot(sim, spec, { seed, skill, maxSeconds: cap, hints, trace: true, maxBossAttempts: o.bossAttempts });
      const t0 = performance.now();
      arm(o.wallMs);
      const run = bot.run();
      disarm();
      const wallMs = Math.round(performance.now() - t0);
      const r = run.result;
      const capped = r.outcome === "error" && isCap(r.error);
      const outcome = capped ? "cap" : r.outcome;
      const regions = Object.entries(run.regions).map(([id, g]) => ({ id, name: spec.regions.find((x) => x.id === id)?.name ?? id, ...g, seconds: round1(g.seconds), damage: Math.round(g.damage), damagePct: Math.round((100 * g.damage) / Math.max(1, g.maxHp)) }));
      const bosses = Object.entries(r.bossFights).map(([id, f]) => ({ id, name: spec.bosses.find((b) => b.id === id)?.name ?? id, ...f }));
      const out: RegionalRun = {
        seed, skill, liveSeed: live, outcome, seconds: r.seconds, wallMs, deaths: r.deaths, kills: r.kills, damageTaken: r.damageTaken,
        questsDone: r.questsDone, questsTotal: spec.quests.length, regionsVisited: r.regionsVisited, regions, bosses,
        deathsAt: tap.deaths.map((d) => ({ ...d, where: placePath(spec, world, d.area, d.x, d.y).where })),
        cap,
      };
      if (r.stuck) out.stuck = { ...r.stuck, where: placePath(spec, world, r.stuck.area, r.stuck.x, r.stuck.y).where };
      if (r.error) out.error = capped ? `stopped by the study's wall-clock cap after ${Math.round(wallMs / 1000)}s` : r.error;
      if (outcome !== "won") out.log = lastLines(40);
      if (keepSaves) out.saves = tap.saves();
      each(out, run.trace);
    }
  }
}
