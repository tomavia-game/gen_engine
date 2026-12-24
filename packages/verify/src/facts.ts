import type { ChecklistItem, GameSpec } from "@gen/spec";

type Rule = GameSpec["rules"][number];

export const FACT_CHECK = "fact_per_region" satisfies ChecklistItem["check"];
export const FACT_RULE = "fact_";

export const promisesFacts = (spec: Pick<GameSpec, "brief">): boolean => spec.brief.checklist.some((c) => c.check === FACT_CHECK);

export function factRegion(rule: Rule): string {
  if (!rule.id.startsWith(FACT_RULE)) return "";
  if (rule.on === "enter_region") return rule.ref;
  return rule.on === "at_time" ? rule.if.find((c) => c.test === "in_region")?.ref ?? "" : "";
}

export const isFactRule = (spec: Pick<GameSpec, "brief">, rule: Rule): boolean => promisesFacts(spec) && !!factRegion(rule);

export function factLines(spec: GameSpec): Map<string, string> {
  const out = new Map<string, string>();
  if (!promisesFacts(spec)) return out;
  for (const r of spec.rules) {
    const region = factRegion(r);
    const text = r.do.find((a) => a.do === "hint")?.text.trim() ?? "";
    if (region && text && !out.has(region)) out.set(region, text);
  }
  return out;
}

export function regionsWithoutFact(spec: GameSpec): GameSpec["regions"] {
  const have = factLines(spec);
  return spec.regions.filter((r) => !have.has(r.id));
}
