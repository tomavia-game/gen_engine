import type { EvalItem, MetricDef, Stat, SuiteId } from "./record";
import { METRICS as imageGen, PLAN as imageGenPlan } from "./suites/image-gen/metrics";
import { METRICS as vector } from "./suites/vector/metrics";
import { METRICS as match } from "./suites/match/metrics";
import { METRICS as elements } from "./suites/elements/metrics";
import { METRICS as games, SHIPPED_ONLY as gamesShippedOnly } from "./suites/games/metrics";
import { RUBRIC } from "./judge/rubric";
import { summariseWith, type SummaryPlan } from "./summary";
import { COMMON_SCOPE, commonId } from "./common";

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
/** Who scores the rubric columns (judge/rubric.ts, scripts/judge.ts). */
export const BLIND_JUDGES = "two blind judges per item (Claude Fable sub-agents that see the brief and unnamed outputs)";

export const judgedMetrics = (suite: SuiteId): MetricDef[] => {
  const plan = SUITE_PLANS[suite];
  const main = mainScope(plan);
  const blocks: { scope?: string; prefix: string }[] = plan?.scopes ? Object.entries(plan.scopes).map(([scope, r]) => ({ scope, prefix: r.prefix })) : [{ prefix: "" }];
  return blocks.flatMap((b) =>
    (RUBRIC[suite] ?? []).map((c): MetricDef => ({
      id: `${b.prefix}judged.${c.id}`, label: c.label, about: `Scored 1 to 5 by blind judges who see the brief and unnamed outputs. ${c.scale}`,
      unit: "score", better: "higher", kind: "judged", judgedBy: BLIND_JUDGES,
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

/**
 * Whole games, ranked runs of 2026-12-14: the three games that did not ship were stopped with an engine fault in
 * the chain (a check on a generated door and a ladder that could not mend it; the regional stream's write-up is in
 * docs/feedback/streams/l-regional.md, and the items carry `flags.cause: "engine"`), so "did it ship" is shown and
 * not ranked for these line-ups. Remove a line-up from the list when it is measured again on code with the fix.
 */
const SHIPPED_NOT_RANKED = {
  notRankedFor: ["lineup-claude", "lineup-openai"],
  notRankedWhy: "the games that did not ship were stopped by an engine fault, so shipping is not compared (see the limits)",
};
const gamesCaveat = (suite: SuiteId, defs: MetricDef[]): MetricDef[] =>
  suite === "games" ? defs.map((m) => (m.id === "ok" || m.id === "shipped" ? { ...m, ...SHIPPED_NOT_RANKED } : m)) : defs;

/** Per suite, the columns a failed result reports no value on ("shipped games only"). */
export const SHIPPED_ONLY: Partial<Record<SuiteId, readonly string[]>> = { games: gamesShippedOnly };

/** A suite's shipped-only columns as the suite defines them: what `common.ts` recomputes over the common games. */
export const shippedOnlyDefs = (suite: SuiteId): MetricDef[] => {
  const ids = new Set(SHIPPED_ONLY[suite] ?? []);
  return SUITE_METRICS[suite].filter((m) => ids.has(m.id));
};

/**
 * The shipped-only columns in two forms. The plain column (over every game the line-up shipped) stays in the table but
 * gives up its leaderboard category; its `common.<id>` copy, over the games every compared line-up shipped, takes the
 * category, so a leaderboard ranks line-ups on the same games. The index fills the `common.*` values (`withCommonStats`).
 */
const withCommonBlock = (suite: SuiteId, defs: MetricDef[]): MetricDef[] => {
  const ids = new Set(SHIPPED_ONLY[suite] ?? []);
  if (!ids.size) return defs;
  const plain = defs.map((m) => {
    if (!ids.has(m.id) || !m.category) return m;
    const { category: _moved, ...rest } = m;
    return rest;
  });
  const common = shippedOnlyDefs(suite).map((m): MetricDef => ({
    ...m,
    id: commonId(m.id),
    about: `${m.about} Here over the games every compared line-up shipped (named above the table), so every line-up is measured on the same games.`,
    scope: COMMON_SCOPE,
  }));
  return [...plain, ...common];
};

export const metricsOf = (suite: SuiteId): MetricDef[] => withCommonBlock(suite, gamesCaveat(suite, [...commonOf(suite), ...SUITE_METRICS[suite], ...judgedMetrics(suite)]));

/** A suite's summary of some items: its columns, its scopes and derived values. The runner, the judge merge and the scripts all use this. */
export const summariseSuite = (suite: SuiteId, items: EvalItem[]): Record<string, Stat> => summariseWith(metricsOf(suite), items, SUITE_PLANS[suite]);

/**
 * One result as its own block of the suite reports it: the block (scope) the item belongs to, and its values under
 * that block's column ids, the plan's derived values included. In a scoped suite a value with no column in the
 * item's block is left out: an edit carries the sheet checks' raw values, and they are not what an edit is judged on.
 * The site's sample cards and sample groups use this, so a card never shows a column its table does not have.
 */
export function itemView(suite: SuiteId, it: EvalItem): { scope?: string; metrics: Record<string, number> } {
  const plan = SUITE_PLANS[suite];
  const metrics: Record<string, number> = { ...it.metrics };
  for (const [k, f] of Object.entries(plan?.derived ?? {})) {
    const v = f(it);
    if (v !== undefined) metrics[k] = v;
  }
  const found = Object.entries(plan?.scopes ?? {}).find(([, rule]) => rule.items(it));
  if (!found) return { metrics };
  const [scope, rule] = found;
  const ids = new Set(metricsOf(suite).filter((m) => m.scope === scope).map((m) => m.id));
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(metrics)) if (ids.has(rule.prefix + k)) out[rule.prefix + k] = v;
  return { scope, metrics: out };
}
