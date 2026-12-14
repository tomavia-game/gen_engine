import type { EvalItem, MetricDef, Stat, SuiteId } from "./record";
import { METRICS as imageGen, PLAN as imageGenPlan } from "./suites/image-gen/metrics";
import { METRICS as vector } from "./suites/vector/metrics";
import { METRICS as match } from "./suites/match/metrics";
import { METRICS as elements } from "./suites/elements/metrics";
import { METRICS as games } from "./suites/games/metrics";
import { RUBRIC } from "./judge/rubric";
import { summariseWith, type SummaryPlan } from "./summary";

/** Columns every suite has, written by the runner. */
export const COMMON_METRICS: MetricDef[] = [
  { id: "ok", label: "Finished", about: "Share of items the model finished with a usable result.", unit: "share", better: "higher", kind: "measured" },
  { id: "seconds", label: "Seconds", about: "Wall-clock seconds per item, from the first request to the last measurement.", unit: "seconds", better: "lower", kind: "measured" },
  { id: "usd", label: "Dollars", about: "Metered model spend per item at list prices.", unit: "usd", better: "lower", kind: "measured" },
];

export const SUITE_METRICS: Record<SuiteId, MetricDef[]> = { "image-gen": imageGen, vector, match, elements, games };

/** How a suite's summary is made beyond the defaults (scopes, per-item values derived when summarising). */
export const SUITE_PLANS: Partial<Record<SuiteId, SummaryPlan>> = { "image-gen": imageGenPlan };

/** The scope whose columns keep their plain ids (prefix ""), which the common and judged columns belong to. */
const mainScope = (plan?: SummaryPlan) => Object.entries(plan?.scopes ?? {}).find(([, r]) => r.prefix === "")?.[0];

/**
 * One judged column per criterion of a suite's rubric: the mean of the blind judges' 1 to 5 scores. In a scoped
 * suite, the plain `judged.<criterion>` belongs to the main scope and every other scope gets `<prefix>judged.<criterion>`
 * over its own items; only the main scope's columns are the suite's entry on the judged leaderboard.
 */
export const judgedMetrics = (suite: SuiteId): MetricDef[] => {
  const plan = SUITE_PLANS[suite];
  const main = mainScope(plan);
  const blocks: { scope?: string; prefix: string }[] = plan?.scopes ? Object.entries(plan.scopes).map(([scope, r]) => ({ scope, prefix: r.prefix })) : [{ prefix: "" }];
  return blocks.flatMap((b) =>
    (RUBRIC[suite] ?? []).map((c): MetricDef => ({
      id: `${b.prefix}judged.${c.id}`, label: c.label, about: `Scored 1 to 5 by blind judges who see the brief and unnamed outputs. ${c.scale}`,
      unit: "score", better: "higher", kind: "judged",
      ...(b.scope === main ? { category: "judged" as const } : {}),
      ...(b.scope ? { scope: b.scope } : {}),
    })),
  );
};

/** The common columns, scoped to the main block in a scoped suite. */
const commonOf = (suite: SuiteId): MetricDef[] => {
  const main = mainScope(SUITE_PLANS[suite]);
  return main ? COMMON_METRICS.map((m) => ({ ...m, scope: main })) : COMMON_METRICS;
};

export const metricsOf = (suite: SuiteId): MetricDef[] => [...commonOf(suite), ...SUITE_METRICS[suite], ...judgedMetrics(suite)];

/** A suite's summary of some items: its columns, its scopes and derived values. The runner, the judge merge and the scripts all use this. */
export const summariseSuite = (suite: SuiteId, items: EvalItem[]): Record<string, Stat> => summariseWith(metricsOf(suite), items, SUITE_PLANS[suite]);
