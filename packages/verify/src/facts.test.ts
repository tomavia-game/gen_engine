import { describe, expect, it } from "vitest";
import { DT, FACTS, NO_INPUT, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { evaluateChecklist } from "./checklist";
import { factLines, isFactRule } from "./facts";

const hint = (text: string) => [{ do: "hint", text }];

function taught(): GameSpec {
  const s = structuredClone(FIXTURES.top_lanternfox!) as GameSpec;
  const rules = s.regions.map((r, i) => r.id === s.start
    ? { id: `fact_${r.id}`, on: "at_time", n: FACTS.startSecond, if: [{ test: "in_region", ref: r.id, op: "is" }], do: hint(`Foxes have good ears, part ${i}.`) }
    : { id: `fact_${r.id}`, on: "enter_region", ref: r.id, do: hint(`Foxes have good ears, part ${i}.`) });
  const checklist = [...s.brief.checklist, { id: "c_facts", text: "A fact about foxes is shown in each place.", check: "fact_per_region", ref: "foxes" }];
  return parseSpec({ ...s, brief: { ...s.brief, checklist }, rules: [...s.rules, ...rules] });
}
const result = (s: GameSpec) => evaluateChecklist(s).find((r) => r.id === "c_facts")!;

describe("fact_per_region", () => {
  it("passes when every region has its fact and names the ones without", () => {
    const s = taught();
    expect(result(s)).toMatchObject({ pass: true });
    const last = s.regions[s.regions.length - 1]!;
    s.rules = s.rules.filter((r) => r.id !== `fact_${last.id}`);
    expect(result(s)).toMatchObject({ pass: false, note: `no fact is shown in ${last.name}` });
  });

  it("no rule counts as a fact in a game that promised none", () => {
    const s = taught();
    s.brief.checklist = s.brief.checklist.filter((c) => c.check !== "fact_per_region");
    expect(factLines(s).size).toBe(0);
    expect(s.rules.some((r) => isFactRule(s, r))).toBe(false);
  });

  it("the simulation shows the start's fact once, after the briefing, and another place's on entry", () => {
    const s = taught();
    const world = buildWorld(s, s.meta.seed);
    const sim = createSim({ spec: s, world, seed: 1, autostart: true });
    const seen: [string, number][] = [];
    const run = (seconds: number, from: number) => {
      for (let i = 0; i < seconds / DT; i++) {
        sim.step(NO_INPUT);
        for (const e of sim.drainEvents()) if (e.t === "hint" && e.text.startsWith("Foxes have")) seen.push([e.text, from + i * DT]);
      }
    };
    run(FACTS.startSecond + 10, 0);
    expect(seen.map((x) => x[0])).toEqual([factLines(s).get(s.start)]);
    expect(seen[0]![1]).toBeGreaterThan(FACTS.startSecond - 1);
    const other = s.regions.find((r) => r.id !== s.start)!;
    sim.inject({ area: Object.values(world.areas).find((a) => a.regionId === other.id)!.id });
    run(2, 100);
    expect(seen.map((x) => x[0])).toEqual([factLines(s).get(s.start), factLines(s).get(other.id)]);
  });
});
