import { describe, expect, it } from "vitest";
import { ACTIONS, CONDITIONS, clockOf, type GameSpec } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { FIXTURES } from "@gen/spec/fixtures";
import { narrativeSchema, skeletonSchema } from "../authoring/schemas";
import { livingIds, livingVocab, shapeWork } from "./living";

const plain = FIXTURES.side_emberwake!;
const living = {
  ...plain,
  scars: [{ id: "burnt", region: plain.start, kind: "burned", text: "" }],
  npcs: plain.npcs.map((n) => ({ ...n, memory: { minds: [], tells: [], leaves: false, gift: "", lines: [] } })),
} as unknown as GameSpec;

describe("words for people who remember and places that change", () => {
  it("are offered only to a game that has them", () => {
    expect(livingIds(plain)).toEqual([]);
    expect(livingVocab(livingIds(plain))).toBe("");
    const on = livingIds(living).filter((id) => ACTIONS[id as keyof typeof ACTIONS]?.enabled !== false);
    const rules = (ids: string[]) => JSON.stringify(skeletonSchema("side", false, ids).json.properties!.rules);
    const talk = (ids: string[]) => JSON.stringify(narrativeSchema(false, ids).json);
    expect(rules([])).toBe(JSON.stringify(skeletonSchema("side").json.properties!.rules));
    for (const id of ["scar", "regard"] as const) {
      if (ACTIONS[id].enabled === false) continue;
      expect(rules([])).not.toContain(`"${id}"`);
      expect(rules(on)).toContain(`"${id}"`);
      expect(talk(on)).toContain(`"${id}"`);
      expect(livingVocab(on)).toContain(ACTIONS[id].desc);
    }
    expect(livingVocab(on).includes(CONDITIONS.scarred.desc)).toBe((CONDITIONS.scarred as { enabled?: boolean }).enabled !== false);
  });

  it("a game whose endings count how it was played is offered the count and told which flags are counted", () => {
    const clock = shapeFixtures.clock_top();
    expect(livingIds(clock)).toContain("tally");
    expect(JSON.stringify(narrativeSchema(false, livingIds(clock)).json)).toContain('"tally"');
    expect(JSON.stringify(narrativeSchema(false, []).json)).not.toContain('"tally"');
    const told = shapeWork(clock);
    for (const m of clockOf(clock)!.moments) if (m.saved) expect(told).toContain(`set_flag ${m.saved}`);
    expect(told).toContain("helped_<npc id>");
    expect(shapeWork(plain)).toBe("");
  });
});
