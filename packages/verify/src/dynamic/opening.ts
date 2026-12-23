import type { GameSpec, Issue } from "@gen/spec";
import type { PlaytestRun } from "./bot";
import { issue } from "./shared";

export const OPENING_SECONDS = 180;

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
