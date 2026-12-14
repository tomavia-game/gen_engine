/**
 * The options of every full verification a job runs (a build's ladder, a revision's proof): the human stage's clock,
 * the host's off switch and the calibration from play data. One place, so a revision is verified as a build is
 * (code review 5, e13 and h11).
 */
import type { VerifyOptions } from "@gen/spec";
import { playCalibration, withCalibration } from "../calibration";
import { budgetOf, WALL_SLACK_MS } from "../util/budget";
import type { Run } from "./context";

/** The human stage always gets at least this much clock: less cannot measure one fight, and what it cuts is only reported. */
export const HUMAN_CLOCK_FLOOR_MS = 8_000;

/**
 * The human stage's clock for a full verification started now, counted from the start of that verification.
 *
 * Until the deadline: what is left of it and half the ladder's grace (the other half is for the rungs after). Past the
 * deadline: what is left of half the grace. Never less than HUMAN_CLOCK_FLOOR_MS. The ladder starts no full run past
 * the end of its grace, so the human stage ends by deadline + grace + HUMAN_CLOCK_FLOOR_MS at the latest: inside the
 * WALL_SLACK_MS that run.ts keeps before the wall after the grace and the review's floor (code review 5, h9 and (d)).
 * Before, the time left was clamped at zero past the deadline, so a late run still got half the grace in full.
 */
export function humanClockMs(run: Pick<Run, "deadline" | "open">): number {
  const half = budgetOf(run).ladderGraceMs / 2;
  const toHalfGrace = run.deadline.totalMs + half - run.deadline.elapsed();
  return Math.max(HUMAN_CLOCK_FLOOR_MS, toHalfGrace);
}

// The floor's overrun must fit the slack run.ts keeps (checked here so a change to either is seen).
if (HUMAN_CLOCK_FLOOR_MS >= WALL_SLACK_MS) throw new Error("HUMAN_CLOCK_FLOOR_MS must stay below WALL_SLACK_MS");

/** Full-verification options for this run: the human clock, the host's PIPELINE_HUMAN switch, the play calibration. */
export async function fullVerifyOptions(run: Pick<Run, "deadline" | "open" | "host">, options: VerifyOptions = {}): Promise<VerifyOptions> {
  const cal = await playCalibration(run.host);
  const human = options.staticOnly || options.human?.off ? options.human : { ...options.human, ...(run.host.env.PIPELINE_HUMAN === "0" ? { off: true } : {}), clockMs: humanClockMs(run) };
  return withCalibration(human ? { ...options, human } : options, cal);
}
