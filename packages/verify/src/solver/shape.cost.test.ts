import { expect, it } from "vitest";
import { CaseShape, ClockShape, GameSpec, applyShape } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { buildModel } from "./model";
import { search } from "./search";

const states = (spec: GameSpec) => {
  const found = search(buildModel(spec));
  expect(found.complete).toBe(true);
  expect(found.winning.length).toBeGreaterThan(0);
  return found.nodes.length;
};

it("no shape makes the search for an order of play explode", () => {
  for (const make of Object.values(shapeFixtures)) expect(states(make())).toBeLessThan(2_000);
});

it("the largest clock and the largest case stay small as well", () => {
  const clock = shapeFixtures.clock_top();
  const first = (clock.shape as ClockShape).moments;
  const eight = ClockShape.parse({ ...clock.shape, moments: [...first, ...[1, 2, 3, 4].map((i) => ({ id: `extra_${i}`, at: 2 * i, name: `Extra ${i}`, text: "It happened.", saved: `extra_flag_${i}` }))] });
  const levers = [1, 2, 3, 4].map((i) => ({ ...clock.objects.find((o) => o.flag === "boom_shut")!, id: `extra_lever_${i}`, flag: `extra_flag_${i}` }));
  expect(states(applyShape({ ...clock, shape: eight, objects: [...clock.objects, ...levers] }))).toBeLessThan(20_000);

  const mystery = shapeFixtures.case_top();
  const c = mystery.shape as CaseShape;
  const ten = CaseShape.parse({ ...c, clues: Array.from({ length: 10 }, (_, i) => ({ ...c.clues[i % c.clues.length]!, id: `clue_${i}`, after: "" })) });
  expect(states(applyShape({ ...mystery, shape: ten }))).toBeLessThan(2_000);
});
