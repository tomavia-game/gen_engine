import type { EvalItem, MetricDef, Stat, SuiteId } from "./record";
import { METRICS as imageGen, PLAN as imageGenPlan } from "./suites/image-gen/metrics";
import { METRICS as vector } from "./suites/vector/metrics";
import { METRICS as match } from "./suites/match/metrics";
import { METRICS as elements } from "./suites/elements/metrics";
import { METRICS as games, SHIPPED_ONLY as gamesShippedOnly } from "./suites/games/metrics";
import { RUBRIC } from "./judge/rubric";
import { summariseWith, type SummaryPlan } from "./summary";
import { COMMON_SCOPE, commonId } from "./common";

export const COMMON_METRICS: MetricDef[] = [
  { id: "ok", label: "Finished", about: "Share of items the model finished with a usable result.", unit: "share", better: "higher", kind: "measured" },
  { id: "seconds", label: "Seconds", about: "Wall-clock seconds per item, from the first request to the last measurement.", unit: "seconds", better: "lower", kind: "measured" },
  { id: "usd", label: "Dollars", about: "Metered model spend per item at list prices.", unit: "usd", better: "lower", kind: "measured" },
];

export const SUITE_METRICS: Record<SuiteId, MetricDef[]> = { "image-gen": imageGen, vector, match, elements, games };

export const SUITE_PLANS: Partial<Record<SuiteId, SummaryPlan>> = { "image-gen": imageGenPlan };

const mainScope = (plan?: SummaryPlan) => Object.entries(plan?.scopes ?? {}).find(([, r]) => r.prefix === "")?.[0];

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

const commonOf = (suite: SuiteId): MetricDef[] => {
  const main = mainScope(SUITE_PLANS[suite]);
  return main ? COMMON_METRICS.map((m) => ({ ...m, scope: main })) : COMMON_METRICS;
};

const SHIPPED_NOT_RANKED = {
  notRankedFor: ["lineup-claude", "lineup-openai"],
  notRankedWhy: "the games that did not ship were stopped by an engine fault, so shipping is not compared (see the limits)",
};
const gamesCaveat = (suite: SuiteId, defs: MetricDef[]): MetricDef[] =>
  suite === "games" ? defs.map((m) => (m.id === "ok" || m.id === "shipped" ? { ...m, ...SHIPPED_NOT_RANKED } : m)) : defs;

export const SHIPPED_ONLY: Partial<Record<SuiteId, readonly string[]>> = { games: gamesShippedOnly };

export const shippedOnlyDefs = (suite: SuiteId): MetricDef[] => {
  const ids = new Set(SHIPPED_ONLY[suite] ?? []);
  return SUITE_METRICS[suite].filter((m) => ids.has(m.id));
};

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

export const summariseSuite = (suite: SuiteId, items: EvalItem[]): Record<string, Stat> => summariseWith(metricsOf(suite), items, SUITE_PLANS[suite]);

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
