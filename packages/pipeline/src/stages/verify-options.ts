import type { VerifyOptions } from "@gen/spec";
import { playCalibration, withCalibration } from "../calibration";
import { budgetOf, WALL_SLACK_MS } from "../util/budget";
import type { Run } from "./context";

export const HUMAN_CLOCK_FLOOR_MS = 8_000;

export function humanClockMs(run: Pick<Run, "deadline" | "open">): number {
  const half = budgetOf(run).ladderGraceMs / 2;
  const toHalfGrace = run.deadline.totalMs + half - run.deadline.elapsed();
  return Math.max(HUMAN_CLOCK_FLOOR_MS, toHalfGrace);
}

if (HUMAN_CLOCK_FLOOR_MS >= WALL_SLACK_MS) throw new Error("HUMAN_CLOCK_FLOOR_MS must stay below WALL_SLACK_MS");

export async function fullVerifyOptions(run: Pick<Run, "deadline" | "open" | "host">, options: VerifyOptions = {}): Promise<VerifyOptions> {
  const cal = await playCalibration(run.host);
  const human = options.staticOnly || options.human?.off ? options.human : { ...options.human, ...(run.host.env.PIPELINE_HUMAN === "0" ? { off: true } : {}), clockMs: humanClockMs(run) };
  return withCalibration(human ? { ...options, human } : options, cal);
}
