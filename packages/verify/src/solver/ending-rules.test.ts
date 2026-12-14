/**
 * Detective games whose accusation ends the game in a rule (real-model runs on stream L's branch,
 * 2026-12-14; the specs as their first full verification saw them). The bot won both, the solver
 * said the win quest was unreachable, and the ladder cut both games to the spine:
 * - detective-altar: the accusation altar sets a flag; a flag_set rule wins. The solver ran the
 *   rule's win before the choice stage that flag completes, so every win was "by an action before
 *   the condition held". The sim updates quests before rules.
 * - detective-table: walking up to the Long Table fires rules that win or lose. The solver's
 *   closure walked up eagerly the moment the table was reachable, before any talk, so its only
 *   state was an early win by action. A landmark whose rules end the game is a branch now.
 */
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
