/**
 * A newcomer's opening (the tracker of the 2026-12-07 study, "a careless, low-skill bot run"): the low-skill
 * profile (slow reactions, fumbles, careless dodging; skill.ts) plays the first minutes of a regional game. A fall
 * outside a boss region there is a step in difficulty a first-time player meets before they have learned anything:
 * a wave-1 shooter that outranges the starting weapon (#11), a region far above the one before (#19); with
 * permadeath it ends the whole run (#10). Bosses are left out: auto-balance tunes them for the mid-skill bot, and a
 * low-skill player losing a boss fight once is the game, not a cliff.
 */
import type { GameSpec, Issue } from "@gen/spec";
import type { PlaytestRun } from "./bot";
import { issue } from "./shared";

/** Simulated seconds of the opening: about the first three minutes. */
export const OPENING_SECONDS = 180;

/** The first region outside a boss fight where the low-skill bot fell during the opening, as a warning. */
export function openingIssues(spec: GameSpec, run: PlaytestRun): Issue[] {
  for (const [id, r] of Object.entries(run.regions)) {
    const ri = spec.regions.findIndex((x) => x.id === id);
    const reg = spec.regions[ri];
    if (!reg || reg.boss || r.deaths <= 0) continue;
    const perma = spec.lose.death === "permadeath";
    return [issue("playtest.opening_hard", `regions[${ri}]`,
      `In its first ${Math.round(run.result.seconds)}s the low-skill bot fell ${r.deaths} time${r.deaths === 1 ? "" : "s"} in ${id} (seed ${run.result.seed})${perma ? ", which with permadeath ends the whole run" : ""}: a first-time player meets a fight there they cannot yet take.`,
      `Lower ${id}'s difficulty or thin its enemy mix, keep its shooters within reach of the starting weapon, or move it later on the path.`)];
  }
  return [];
}
