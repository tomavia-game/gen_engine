/**
 * Permadeath against the bot's own run (issue #10): one fall ends a permadeath game, so a
 * mid-skill run that fell, or lost most of its health in one region or boss fight, means a
 * first-time player will likely lose the whole run. Compile allows permadeath only when the
 * creator chose it; this is the warning that the choice is harsh for this game.
 */
import type { GameSpec, Issue } from "@gen/spec";
import type { PlaytestRun } from "./bot";
import { issue } from "./shared";

/** Health lost in one region or boss fight (share of maximum) that counts as a near fall. */
export const NEAR_FALL = 0.75;

export function permadeathIssues(spec: GameSpec, run: PlaytestRun): Issue[] {
  if (spec.lose.death !== "permadeath") return [];
  const r = run.result;
  if (r.deaths > 0 || r.outcome === "lost") {
    return [issue("playtest.permadeath_harsh", "lose.death", `Permadeath is on, and the mid-skill bot fell (seed ${r.seed}), which ends the whole run.`,
      `Use death: "respawn", or make the early fights easier.`)];
  }
  for (const [id, reg] of Object.entries(run.regions)) {
    const share = reg.damage / Math.max(1, reg.maxHp);
    if (share >= NEAR_FALL) {
      return [issue("playtest.permadeath_harsh", "lose.death", `Permadeath is on, and the mid-skill bot lost ${Math.round(share * 100)}% of its health in ${id} (seed ${r.seed}); a first-time player would likely lose the whole run there.`,
        `Use death: "respawn", or lower ${id}'s difficulty.`)];
    }
  }
  for (const [boss, f] of Object.entries(r.bossFights)) {
    if (f.hpLostPct >= NEAR_FALL * 100) {
      return [issue("playtest.permadeath_harsh", "lose.death", `Permadeath is on, and the mid-skill bot lost ${Math.round(f.hpLostPct)}% of its health fighting ${boss} (seed ${r.seed}).`,
        `Use death: "respawn", or make ${boss} easier.`)];
    }
  }
  return [];
}
