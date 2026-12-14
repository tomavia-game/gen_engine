import type { MetricDef, SuiteId } from "./record";
import { METRICS as imageGen } from "./suites/image-gen/metrics";
import { METRICS as vector } from "./suites/vector/metrics";
import { METRICS as match } from "./suites/match/metrics";
import { METRICS as elements } from "./suites/elements/metrics";
import { METRICS as games } from "./suites/games/metrics";

/** Columns every suite has, written by the runner. */
export const COMMON_METRICS: MetricDef[] = [
  { id: "ok", label: "Finished", about: "Share of items the model finished with a usable result.", unit: "share", better: "higher", kind: "measured" },
  { id: "seconds", label: "Seconds", about: "Wall-clock seconds per item, from the first request to the last measurement.", unit: "seconds", better: "lower", kind: "measured" },
  { id: "usd", label: "Dollars", about: "Metered model spend per item at list prices.", unit: "usd", better: "lower", kind: "measured" },
];

export const SUITE_METRICS: Record<SuiteId, MetricDef[]> = { "image-gen": imageGen, vector, match, elements, games };

export const metricsOf = (suite: SuiteId): MetricDef[] => [...COMMON_METRICS, ...SUITE_METRICS[suite]];
