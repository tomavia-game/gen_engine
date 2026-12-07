/**
 * The "playtest" stage: one full playthrough per seed by the mid-skill bot on
 * a freshly generated world, reported as PlaytestResult rows plus issues a
 * repair model can act on (where the bot got stuck, on what, and why).
 */
import type { BuiltWorld, GameSpec, Issue } from "@gen/spec";
import { createSim } from "@gen/sim";
import type { VerifyStage } from "../pipeline";
import { Bot, type PlaytestRun } from "./bot";
import type { PlanHints } from "./brain";
import { dyn, issue, timed, placePath, playCap, worldFor } from "./shared";
import { openPlaytestStage } from "./open/stage";
import { carelessPushes } from "./careless";

export interface PlayOptions {
  seed: number;
  skill?: "low" | "mid" | "high";
  maxSeconds?: number;
  balance?: Record<string, number>;
  hints: PlanHints;
  trace?: boolean;
  /** Failed attempts at a boss before giving up (default 2: auto-balance measures fights itself). */
  maxBossAttempts?: number;
}

export function playthrough(spec: GameSpec, world: BuiltWorld, o: PlayOptions): { bot: Bot; run: PlaytestRun } {
  const sim = createSim({ spec, world, seed: o.seed, balance: o.balance });
  const bot = new Bot(sim, spec, { seed: o.seed, skill: o.skill ?? "mid", maxSeconds: playCap(spec, o.maxSeconds), hints: o.hints, trace: o.trace, maxBossAttempts: o.maxBossAttempts ?? 2 });
  return { bot, run: bot.run() };
}

/** Issues for one playtest: softlocks with their place and objective, unreachable ledges, missing spawns. */
export function runIssues(spec: GameSpec, world: BuiltWorld, run: PlaytestRun, opts: { balanceLater: boolean; label?: string }): Issue[] {
  const r = run.result;
  const out: Issue[] = [];
  const tag = opts.label ? `${opts.label} ` : "";
  if (r.outcome === "won") return out;
  const st = r.stuck;
  const place = st ? placePath(spec, world, st.area, st.x, st.y) : { path: "", where: "" };
  const note = st?.note ?? "";
  const obj = st?.objective ?? "";
  switch (r.outcome) {
    case "error":
      out.push(issue("playtest.bot_error", "", `${tag}Playtest (seed ${r.seed}) crashed: ${(r.error ?? "").split("\n")[0]}.`, "This is an engine bug, not a spec problem; report it."));
      break;
    case "timeout":
      out.push(issue("playtest.timeout", place.path, `${tag}Playtest (seed ${r.seed}) ran out of time after ${r.seconds}s of play, at ${place.where}, while working on: ${obj}.`,
        `Shorten the route to ${obj.split(":").pop()?.trim() || "the goal"} or make it clearer; a mid-skill player should finish well inside ${Math.round(r.seconds / 60)} minutes.`));
      break;
    case "lost":
      out.push(issue("playtest.lost", place.path, `${tag}The mid-skill bot lost (seed ${r.seed}) at ${place.where}: ${note}.`,
        opts.balanceLater ? "Auto-balance will try to bring this fight into range." : "Lower the boss's toughness or attack power, or give the player a heal before the fight.",
        opts.balanceLater ? "warn" : "error"));
      break;
    case "softlock": {
      if (/has no spawn|no reachable source|Nothing in the built world|Nothing the bot can reach|Nothing grants|no plan for objective|not active/.test(note)) {
        out.push(issue("playtest.objective_stuck", place.path || objectivePath(spec, obj), `${tag}Playtest (seed ${r.seed}) is stuck on "${obj}" in ${place.where}: ${note}`,
          `Make sure what "${obj}" needs is placed in a region the player reaches (an NPC's region and landmark, a treasure beat for the item, an object with that flag).`));
      } else if (/no jump route|none landed|no walkable path|cannot reach/.test(note)) {
        out.push(issue("playtest.unreachable", place.path, `${tag}Playtest (seed ${r.seed}): from ${place.where} the bot cannot reach the next goal of "${obj}": ${note}.`,
          `In that region, lower the ledge or narrow the gap on the way (or move the ability that crosses it earlier); required jumps must stay within the jump envelope.`));
      } else {
        out.push(issue("playtest.softlock", place.path, `${tag}Playtest (seed ${r.seed}) made no progress at ${place.where} while working on "${obj}": ${note}.`,
          `Check that the way on from ${place.where} opens: a door's requirement, a sealed room's enemies, or a puzzle the player can solve.`));
      }
      break;
    }
  }
  return out;
}

function objectivePath(spec: GameSpec, objective: string): string {
  const m = /^(\w+) stage (\d+)/.exec(objective);
  if (!m) return "";
  const qi = spec.quests.findIndex((q) => q.id === m[1]);
  return qi >= 0 ? `quests[${qi}].stages[${Number(m[2]) - 1}].objective` : "";
}

/** Region health costs from the main run: deaths outside boss fights, or nothing at all. */
export function regionIssues(spec: GameSpec, run: PlaytestRun): Issue[] {
  const out: Issue[] = [];
  for (const [id, r] of Object.entries(run.regions)) {
    const ri = spec.regions.findIndex((x) => x.id === id);
    const reg = spec.regions[ri];
    if (!reg || reg.boss) continue;
    const share = r.damage / Math.max(1, r.maxHp);
    if (r.deaths > 0 || share > 2) {
      out.push(issue("playtest.region_hard", `regions[${ri}]`, `${id} cost the mid-skill bot ${r.deaths} deaths and ${Math.round(share * 100)}% of its health in ${Math.round(r.seconds)}s.`,
        `Lower ${id}'s difficulty or thin its enemy mix; auto-balance scales the enemy damage there.`));
    } else if (reg.enemies.length && share < 0.03 && r.seconds > 20) {
      out.push(issue("playtest.region_trivial", `regions[${ri}]`, `${id} cost the mid-skill bot almost nothing (${Math.round(share * 100)}% health in ${Math.round(r.seconds)}s).`,
        `Raise ${id}'s difficulty or add a gauntlet or ambush beat if it should threaten the player.`));
    }
  }
  return out;
}

export const playtestStage: VerifyStage = {
  name: "playtest",
  kind: "dynamic",
  run(ctx) {
    timed(ctx, "playtest", () => {
    // Open worlds: per-mission runs and the survival ladder (docs/OPENWORLD.md, V2).
    if (ctx.spec.open) return openPlaytestStage(ctx);
    const d = dyn(ctx);
    const spec = ctx.spec;
    const seeds = ctx.options.seeds?.length ? ctx.options.seeds : [spec.meta.seed];
    for (const seed of seeds) {
      const world = worldFor(ctx, seed);
      const { bot, run } = playthrough(spec, world, { seed, maxSeconds: ctx.options.maxSeconds, hints: d.hints });
      d.runs.push(run);
      d.main ??= { bot, run, seed };
      ctx.report.playtests.push(run.result);
      ctx.report.issues.push(...runIssues(spec, world, run, { balanceLater: !ctx.options.noBalance }));
    }
    if (d.main?.run.result.outcome === "won") ctx.report.issues.push(...regionIssues(spec, d.main.run));
    // Push-block puzzles must survive a careless player, not only the bot's planned pushes.
    ctx.report.issues.push(...carelessPushes(spec, worldFor(ctx, seeds[0]!), seeds[0]!).issues);
    });
  },
};
