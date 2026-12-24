/** The wave package of the 2026-12-14 study on Straw Sentinel (pumpkin-watch): #68, #108, #109, #69. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runStatic } from "./static";

export function pumpkinWatch(): GameSpec {
  const file = path.join(__dirname, "../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}
const codes = (s: GameSpec, code: string) => runStatic(s).issues.filter((i) => i.code === code).map((i) => i.path);

describe("quest.boss_before_waves (#68)", () => {
  it("is quiet when the arena's boss beat follows the waves (the boss is held back)", () => {
    expect(codes(pumpkinWatch(), "quest.boss_before_waves")).toEqual([]);
  });
  it("warns when the boss beat comes before the waves", () => {
    const s = pumpkinWatch();
    const r = s.regions[0]!;
    r.beats = [...r.beats.filter((b) => b.beat === "boss"), ...r.beats.filter((b) => b.beat !== "boss")];
    expect(codes(s, "quest.boss_before_waves")).toEqual(["quests[0].stages[3].objective"]);
  });
});

describe("survive stage lines name their own n (#108)", () => {
  it("corrects 'Survive 9 waves' on a stage of 1 to the stage's n, in code", () => {
    const s = pumpkinWatch();
    expect(s.quests[0]!.stages[2]!.text).toBe("Survive 9 waves in the Pumpkin Field");
    const ctx = runStatic(s);
    expect(ctx.spec.quests[0]!.stages[2]!.text).toBe("Survive 1 wave in the Pumpkin Field");
    expect(ctx.spec.quests[0]!.stages[1]!.text).toBe("Survive 5 waves in the Pumpkin Field");
    const issue = ctx.issues.find((i) => i.code === "text.wave_count" && i.path === "quests[0].stages[2].text");
    expect(issue?.fixed).toBe(true);
  });
});

describe("item.wave_and_chest (#109)", () => {
  it("warns for each wave reward that is also a treasure beat", () => {
    expect(codes(pumpkinWatch(), "item.wave_and_chest")).toEqual(["regions[0].beats[4]", "regions[0].beats[5]", "regions[0].beats[8]"]);
  });
  it("is quiet once the treasure beats are gone", () => {
    const s = pumpkinWatch();
    s.regions[0]!.beats = s.regions[0]!.beats.filter((b) => b.beat !== "treasure");
    expect(codes(s, "item.wave_and_chest")).toEqual([]);
  });
});

describe("item.wave_and_chest for a reward a wave puts down (#330)", () => {
  const heartGuard = (): GameSpec => {
    const file = path.join(__dirname, "../../../docs/study/2026-12-23/bundles/white-cell.json");
    return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
  };
  it("reports Heart Guard's Enzyme Ring, given by spawn_item at wave 5 and lying in a chest", () => {
    const s = heartGuard();
    const at = s.regions[0]!.beats.findIndex((b) => b.beat === "treasure" && b.ref === "enzyme_ring");
    expect(codes(s, "item.wave_and_chest")).toEqual([`regions[0].beats[${at}]`]);
  });
  it("counts the chest a wave reveals as the wave's reward, and never a heal a wave drops", () => {
    const s = heartGuard();
    s.rules.find((r) => r.id === "ring_reward")!.do = [{ do: "reveal", ref: "ring_chest", n: 0, at: "", text: "" }];
    expect(codes(s, "item.wave_and_chest")).toHaveLength(1);
    s.rules.find((r) => r.id === "ring_reward")!.do = [{ do: "spawn_item", ref: "oxygen_bubble", n: 1, at: "", text: "" }];
    s.regions[0]!.beats.push({ beat: "treasure", ref: "oxygen_bubble" });
    expect(codes(s, "item.wave_and_chest")).toEqual([]);
  });
});

describe("quest.unguarded (#69)", () => {
  it("warns on Straw Sentinel: guard the Lantern Pumpkins, three pylons, no defend stage", () => {
    expect(codes(pumpkinWatch(), "quest.unguarded")).toEqual(["objects[0]"]);
  });
  it("is quiet once a defend stage names a pylon", () => {
    const s = pumpkinWatch();
    s.quests[0]!.stages.splice(2, 0, { text: "Defend the West Lantern Pumpkin", objective: { type: "defend", ref: "lantern_pumpkin_west", to: "", n: 30 }, then: [] });
    expect(codes(s, "quest.unguarded")).toEqual([]);
  });
});
