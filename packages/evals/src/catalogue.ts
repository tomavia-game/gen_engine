import type { MetricDef, SuiteId } from "./record";
import { METRICS as imageGen } from "./suites/image-gen/metrics";
import { METRICS as vector } from "./suites/vector/metrics";
import { METRICS as match } from "./suites/match/metrics";
import { METRICS as elements } from "./suites/elements/metrics";
import { METRICS as games } from "./suites/games/metrics";
import { RUBRIC } from "./judge/rubric";

/** Columns every suite has, written by the runner. */
export const COMMON_METRICS: MetricDef[] = [
  { id: "ok", label: "Finished", about: "Share of items the model finished with a usable result.", unit: "share", better: "higher", kind: "measured" },
  { id: "seconds", label: "Seconds", about: "Wall-clock seconds per item, from the first request to the last measurement.", unit: "seconds", better: "lower", kind: "measured" },
  { id: "usd", label: "Dollars", about: "Metered model spend per item at list prices.", unit: "usd", better: "lower", kind: "measured" },
];

export const SUITE_METRICS: Record<SuiteId, MetricDef[]> = { "image-gen": imageGen, vector, match, elements, games };

/** One judged column per criterion of a suite's rubric: the mean of the blind judges' 1 to 5 scores. */
export const judgedMetrics = (suite: SuiteId): MetricDef[] =>
  (RUBRIC[suite] ?? []).map((c) => ({
    id: `judged.${c.id}`, label: c.label, about: `Scored 1 to 5 by blind judges who see the brief and unnamed outputs. ${c.scale}`,
    unit: "score" as const, better: "higher" as const, kind: "judged" as const, category: "judged" as const,
  }));

export const metricsOf = (suite: SuiteId): MetricDef[] => [...COMMON_METRICS, ...SUITE_METRICS[suite], ...judgedMetrics(suite)];
