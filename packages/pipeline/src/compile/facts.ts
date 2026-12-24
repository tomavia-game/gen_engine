import { FACTS, type GameSpec } from "@gen/spec";
import { FACT_CHECK, FACT_RULE, factRegion, isFactRule } from "@gen/verify";
import { dropUnplainFacts, factIssue } from "../text/facts";

type Rule = GameSpec["rules"][number];

export interface FactOut { region: string; fact: string }

const ID_MAX = 48;

function trigger(spec: GameSpec, region: string): Pick<Rule, "on" | "ref" | "n" | "if"> {
  return region === spec.start
    ? { on: "at_time", ref: "", n: FACTS.startSecond, if: [{ test: "in_region", ref: region, op: "is", n: 0 }] }
    : { on: "enter_region", ref: region, n: 0, if: [] };
}

export function placeFacts(spec: GameSpec, facts: readonly { region: string; fact: string }[], fix: (msg: string) => void): void {
  const item = spec.brief.checklist.find((c) => c.check === FACT_CHECK);
  if (!item) return;
  const left = (region: string, why: string) => fix(`fact for region ${region} left out: ${why}`);
  const kept: string[] = [];
  for (const r of spec.regions) {
    const fact = (facts.find((f) => f.region === r.id)?.fact ?? "").replace(/\s+/g, " ").trim();
    const why = factIssue(spec, fact, item.ref, kept);
    if (why) {
      left(r.id, why);
      continue;
    }
    kept.push(fact);
    let id = `${FACT_RULE}${r.id}`.slice(0, ID_MAX);
    for (let k = 2; spec.rules.some((x) => x.id === id); k++) id = `${`${FACT_RULE}${r.id}`.slice(0, ID_MAX - 3)}_${k}`;
    spec.rules.push({ id, ...trigger(spec, r.id), do: [{ do: "hint", ref: "", n: 0, at: "", text: fact }], once: true });
  }
  dropUnplainFacts(spec, left);
}

export function settleFacts(spec: GameSpec, log: (msg: string) => void): void {
  spec.rules = spec.rules.filter((r) => {
    if (!isFactRule(spec, r)) return true;
    const region = factRegion(r);
    if (!spec.regions.some((x) => x.id === region)) {
      log(`rule ${r.id}: its place was cut; removed`);
      return false;
    }
    Object.assign(r, trigger(spec, region));
    return true;
  });
}
