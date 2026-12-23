import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { staticCheck } from "../static";
import { buildModel } from "./model";
import { search } from "./search";

const load = (name: string) => parseSpec(JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8")));

describe("a rule that ends the game is ordered as in the sim", () => {
  for (const [name, quest] of [["detective-altar", "find_the_pearls"], ["detective-table", "find_the_thief"]] as const) {
    it(`${name}: the win quest is reachable and the game is won by it`, () => {
      const spec = load(name);
      const r = search(buildModel(spec));
      expect(r.winning.some((i) => r.nodes[i]!.s.won === 1)).toBe(true);
      const len = spec.quests.find((q) => q.id === quest)!.stages.length;
      expect(r.nodes.some((n) => n.s.quests.get(quest) === len)).toBe(true);
      const errs = staticCheck(spec).issues.filter((i) => i.code === "win.unreachable" || i.code === "quest.stage_unreachable");
      expect(errs).toEqual([]);
    });
  }
});
