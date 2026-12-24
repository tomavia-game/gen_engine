import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { questsBefore } from "./held";
import { shutPlaces } from "./newplaces";

const cost = vi.hoisted(() => ({ searches: 0, states: 0 }));
vi.mock("../solver/search", async (original) => {
  const real = await original<typeof import("../solver/search")>();
  return { ...real, search: (...a: Parameters<typeof real.search>) => { const r = real.search(...a); cost.searches++; cost.states += r.nodes.length; return r; } };
});
beforeEach(() => { cost.searches = 0; cost.states = 0; });

const stored = (file: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`../../../../docs/study/${file}.json`, import.meta.url), "utf8")).spec);
const discovering = (s: GameSpec, every: number): number => {
  const missions = s.quests.filter((q) => q.mission && q.stages.length > 1).filter((_, k) => k % every === 0);
  for (const q of missions) q.stages[1]!.objective = { type: "discover", ref: "", to: "", n: 4 };
  return missions.length;
};

it("a discover stage whose places are all open costs a few states, not a full search", () => {
  expect(shutPlaces(stored("2026-12-14/bundles/sky-shepherd"))).toEqual([]);
  expect(cost.searches).toBe(1);
  expect(cost.states).toBeLessThanOrEqual(200);
});

it("many discover stages of a game share their searches", () => {
  const s = stored("2026-12-14/bundles/sky-shepherd");
  const stages = discovering(s, 1);
  expect(shutPlaces(s)).toEqual([]);
  expect(stages).toBeGreaterThanOrEqual(8);
  expect(cost.searches).toBeLessThan(stages);
});

it("finding what opened the newest district halves the missions before the stage instead of trying each", () => {
  const s = stored("2026-12-14-b/bundles/ice-shelf");
  const q = s.quests.find((x) => x.id === "forge_a_new_coil")!;
  q.stages[0]!.objective = { type: "discover", ref: "", to: "", n: 9 };
  const before = questsBefore(s, q.id).size;
  expect(shutPlaces(s)).toMatchObject([{ quest: q.id, shut: ["mast_ridge"] }]);
  expect(cost.searches).toBeLessThan(before);
});
