import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { compile } from "./compile";

const cost = vi.hoisted(() => ({ states: [] as (number | undefined)[], checks: 0 }));
vi.mock("@gen/verify", async (original) => {
  const real = await original<typeof import("@gen/verify")>();
  return {
    ...real,
    createStaticCheck: (o: Parameters<typeof real.createStaticCheck>[0]) => {
      cost.states.push(o?.maxStates);
      const check = real.createStaticCheck(o);
      return (...a: Parameters<typeof check>) => { cost.checks++; return check(...a); };
    },
  };
});

it("one source per gift costs two bounded checks when every gift can go at once, on a game with many orders of play", () => {
  const g = JSON.parse(readFileSync(new URL("../../../evals/src/suites/elements/games/stored_fox_courier.json", import.meta.url), "utf8"));
  const { repairs } = compile({ seed: 7, axes: g.axes, ...g.sections, encounters: g.dryEncounters });
  expect(repairs.some((r) => r.includes("pays it"))).toBe(true);
  expect(cost.checks).toBeLessThanOrEqual(2);
  expect(cost.states.every((n) => n !== undefined && n <= 4_000)).toBe(true);
});

it("one hand-out per quest item starts from the check the gifts ended with, so both passes cost three checks", () => {
  cost.checks = 0;
  const g = JSON.parse(readFileSync(new URL("../../smoke-results/round-f/a_parkour_game_across_the_rooftops_of_a_sunny_se.json", import.meta.url), "utf8"));
  const { repairs } = compile({ seed: g.spec.meta.seed, axes: g.axes, ...g.sections });
  expect(repairs.some((r) => r.includes("pays it"))).toBe(true);
  expect(repairs.some((r) => r.includes("handed out"))).toBe(true);
  expect(cost.checks).toBeLessThanOrEqual(3);
});
