import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { doubledGifts } from "./gifts";

const cost = vi.hoisted(() => ({ states: 0 }));
vi.mock("./solver/search", async (original) => {
  const real = await original<typeof import("./solver/search")>();
  return { ...real, search: (...a: Parameters<typeof real.search>) => { const r = real.search(...a); cost.states += r.nodes.length; return r; } };
});
beforeEach(() => { cost.states = 0; });

const courier = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../pipeline/smoke-results/regional-check/a_story_adventure_about_a_fox_courier_delivering.json", import.meta.url), "utf8")).spec);

it("a gift found before it is paid stops the search there", () => {
  const gifts = doubledGifts(courier());
  expect(gifts.map((g) => g.early)).toEqual([true]);
  expect(cost.states).toBeLessThanOrEqual(1_000);
});

it("the gifts of a game share one budget of states", () => {
  const s = courier();
  const [g] = doubledGifts(s, { early: false });
  const item = s.items.find((i) => i.id === g!.item)!;
  for (let k = 0; k < 8; k++) {
    s.items.push({ ...item, id: `spare_${k}`, name: `Spare ${k}`, kind: "quest" });
    s.quests[g!.quest]!.stages[g!.stage]!.then.push({ do: "give_item", ref: `spare_${k}`, n: 1, at: "", text: "" });
    s.objects.push({ ...s.objects[0]!, id: `chest_${k}`, name: "", type: "chest", item: `spare_${k}`, text: "", flag: "", gate: { kind: "flag", ref: "never_set", n: 1 } });
  }
  expect(doubledGifts(s).length).toBeGreaterThanOrEqual(8);
  expect(cost.states).toBeLessThanOrEqual(16_000);
});
