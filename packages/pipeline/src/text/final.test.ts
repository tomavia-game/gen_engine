import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { strayItems, unkeptConditions } from "@gen/verify";
import { dropRepeatedCrafts } from "../stages/consistency";
import { dropUnusedAsks, finalText, fixQuotedCounts, reconcileQuests } from "./final";

const city = (): GameSpec => parseSpec(OPEN_FIXTURES.open_saltmarrow!);
const vale = (): GameSpec => parseSpec(OPEN_FIXTURES.open_sundered_vale!);
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;

describe("text from the final stages", () => {
  it("leaves every reference game as it is", () => {
    for (const s of [city(), vale()]) {
      const before = JSON.stringify(s);
      expect(finalText(s, structuredClone(s))).toEqual([]);
      expect(JSON.stringify(s)).toBe(before);
    }
  });

  it("a stage line naming a place the stage does not send the player to is written from the stage (#76)", () => {
    const authored = city();
    const s = structuredClone(authored);
    const q = quest(s, "m4_witness");
    q.stages[0]!.text = "Meet Ines at Gull Hall";
    const changes = reconcileQuests(s, authored);
    expect(changes.join(" ")).toMatch(/it named a place the stage does not send the player to/);
    expect(q.stages[0]!.text).not.toMatch(/Gull Hall/);
    expect(q.stages[0]!.text).toMatch(/Ines Larkspur/);
  });

  it("a stealth stage that lost its spotted fail says nothing of being seen, in its line or its description (#21)", () => {
    const authored = city();
    const s = structuredClone(authored);
    const q = quest(s, "m3c_file");
    q.stages[1]!.fail = [];
    const changes = reconcileQuests(s, authored);
    expect(changes.length).toBeGreaterThan(0);
    expect(q.stages[1]!.text).not.toMatch(/seen/i);
    expect(q.stages[1]!.text).toMatch(/^Find the Bribe File/i);
    expect(q.desc).not.toMatch(/seen/i);
    // The rest of the sentence stays: only the condition is cut.
    expect(q.desc).toMatch(/Take it and bring it to Rook\./);
    expect(unkeptConditions(s)).toEqual([]);
    // Idempotent.
    expect(reconcileQuests(s, authored)).toEqual([]);
  });

  it("an escort written as stealth with no stealth stage is rewritten even without a diff (#21)", () => {
    const s = city();
    const q = quest(s, "m4_witness");
    q.desc = "Lead Ines on foot from Larkspur House to Gull Hall without being seen. She is safe, and the bridge comes down.";
    q.stages[1]!.text = "Lead Ines to Gull Hall without being seen";
    reconcileQuests(s);
    expect(q.stages[1]!.text).toBe("Take Ines Larkspur to Gull Hall in Harbor Row");
    expect(q.desc).toBe("Lead Ines on foot from Larkspur House to Gull Hall. She is safe, and the bridge comes down.");
  });

  it("a catch put on the ground is found, not caught (#26)", () => {
    const s = vale();
    const q = quest(s, "q2b_hearth");
    q.stages.unshift({ text: "Catch 2 Raw Trout at the river", objective: { type: "collect", ref: "raw_trout", to: "", n: 2 }, then: [], begin: [{ do: "spawn_item", ref: "raw_trout", n: 2, at: "fennicks_clearing", text: "" }] });
    reconcileQuests(s);
    expect(q.stages[0]!.text).toMatch(/^Find 2 Raw Trout/);
  });

  it("a description naming a tool its stages do not make is led by the final stages, and the same pick is asked once (#25)", () => {
    const authored = vale();
    const q1 = quest(authored, "q1_first_light");
    q1.stages[4]!.objective.ref = "stone_pick";
    // The consistency pass drops the second "make the Stone Pick" (stages/consistency.ts).
    const d = dropRepeatedCrafts(authored);
    expect(d.changes).toEqual([expect.stringMatching(/stone_pick again dropped \(mission q1_first_light/), "quests[3].desc: no longer asks to make Stone Pick"]);
    const s = d.spec;
    expect(quest(s, "q3_stone").stages.map((st) => st.objective.ref)).toEqual(["stone", "furnace_item", "furnace"]);
    reconcileQuests(s, authored);
    const f = quest(s, "q1_first_light");
    expect(f.stages[4]!.text).toBe("Make the Stone Pick at the Workbench");
    expect(f.desc).not.toMatch(/wooden pick/i);
    expect(f.desc).toMatch(/^Gather 3 Oak Logs/);
    expect(f.desc).toMatch(/Bramble teaches you the shelter next\.$/);
    const q3 = quest(s, "q3_stone");
    expect(q3.desc).not.toMatch(/stone pick/i);
    expect(strayItems(s)).toEqual([]);
  });

  it("a count quoted in dialogue follows the count the game asks (#20)", () => {
    const s = vale();
    const di = s.dialogues.findIndex((d) => d.nodes.length);
    s.dialogues[di]!.nodes[0]!.text = "Bring me 5 Coal from the hills.";
    expect(fixQuotedCounts(s)).toEqual([`dialogues[${di}].nodes[0].text: the count of Coal follows the game (8)`]);
    expect(s.dialogues[di]!.nodes[0]!.text).toBe("Bring me 8 Coal from the hills.");
  });

  it("a line asking for an item nothing asks for any more loses that sentence (#20)", () => {
    const authored = vale();
    const di = authored.dialogues.findIndex((d) => d.nodes.length);
    authored.dialogues[di]!.nodes[0]!.text = "Bring me 8 Coal from the hills. The forge waits.";
    const s = structuredClone(authored);
    const q4 = quest(s, "q4_iron");
    q4.stages = q4.stages.filter((st) => st.objective.ref !== "coal");
    for (const r of s.recipes ?? []) r.inputs = r.inputs.filter((i) => i.item !== "coal");
    // Ottoline's "you'll want coal from the hills" goes too.
    expect(dropUnusedAsks(s, authored)).toContainEqual(`dialogues[${di}].nodes[0].text: dropped an ask for Coal, which nothing uses now`);
    expect(s.dialogues[di]!.nodes[0]!.text).toBe("The forge waits.");
  });
});
