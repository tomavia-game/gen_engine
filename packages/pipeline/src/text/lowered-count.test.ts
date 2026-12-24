import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { quotedCountHits } from "@gen/verify";
import { countLine, countLineHolds, retitled } from "../compile/counts";
import { creatorChanges } from "../stages/changes";
import { getText, limits } from "./keys";
import { refreshText } from "./stale";

const safari = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/savanna-lens.json", import.meta.url), "utf8")).spec);
const lines = (s: GameSpec) => [...limits(s).keys()].filter((p) => !p.startsWith("brief.")).map((p) => getText(s, p) ?? "");
const wrong = (s: GameSpec) => lines(s).filter((t) => /\b(?:6|8|six|eight)\b/i.test(t));

describe("a lowered count is lowered in every line that says it (#48)", () => {
  it("Golden Hour Safari: no line says 8 or 6 photos", () => {
    const s = safari();
    expect(wrong(s)).toHaveLength(5);
    refreshText(s, safari());
    expect(wrong(s)).toEqual([]);
    expect(s.quests.find((q) => q.id === "eight_for_the_album")!.title).toBe("Two for the Album");
    expect(s.text.intro.join(" ")).toMatch(/the 2 Wildlife Photos you need/);
    expect(quotedCountHits(s)).toEqual([]);
    const line = countLine("Eight for the Album", 6, 2, "Wildlife Photo");
    expect(countLineHolds(retitled(line, safari(), s), s)).toBe(true);
  });

  it("a count only the written game's stage held is found too, and a right one stays", () => {
    const authored = safari();
    refreshText(authored, safari());
    const spec = structuredClone(authored);
    for (const st of authored.quests.find((q) => q.id === "eight_for_the_album")!.stages) st.objective.n = 7;
    spec.npcs[0]!.barks = [{ if: [], text: "Seven photos would be a fine album." }];
    spec.peds![0]!.lines = ["Two photos a day is my rule."];
    refreshText(spec, authored);
    expect(spec.npcs[0]!.barks[0]!.text).toBe("Two photos would be a fine album.");
    expect(spec.peds![0]!.lines).toEqual(["Two photos a day is my rule."]);
  });
});

describe("a step that was only written again is not told as removed (#48)", () => {
  it("Golden Hour Safari: no line about the eagle photo", () => {
    const spec = safari();
    const authored = safari();
    const stages = authored.quests.find((q) => q.id === "crowned_eagle")!.stages;
    const talk = { ...structuredClone(stages[1]!), text: "Talk to Vance Holt at Eagle Ledge", objective: { type: "talk" as const, ref: "vance_holt", to: "", n: 1 } };
    const photo = { ...structuredClone(stages[1]!), text: "Take a photo of the Crowned Eagle at Eagle Ledge", objective: { type: "activate" as const, ref: "lion_blind", to: "", n: 1 } };
    const drive = { ...structuredClone(stages[1]!), text: "Drive the Old Jeep to the Red Cliffs", objective: { type: "drive" as const, ref: "car", to: "red_cliffs", n: 1 } };
    authored.quests.find((q) => q.id === "crowned_eagle")!.stages = [drive, photo, talk];
    const told = creatorChanges(authored, spec);
    expect(told.join("\n")).not.toMatch(/Take a photo of the Crowned Eagle/);
    expect(told).toContain('The step "Drive the Old Jeep to the Red Cliffs" in "Photograph the Crowned Eagle" was removed.');
    expect(told.join("\n")).not.toMatch(/Talk to Vance Holt at Eagle Ledge/);
  });

  it("a step with another target or another place is still told", () => {
    const spec = safari();
    const authored = safari();
    const q = authored.quests.find((x) => x.id === "the_rhino_cave")!;
    q.stages.push({ ...structuredClone(q.stages[1]!), text: "Talk to Zuri in the Red Cliffs", objective: { type: "talk", ref: "zuri", to: "", n: 1 } });
    expect(creatorChanges(authored, spec)).toContain('The step "Talk to Zuri in the Red Cliffs" in "Find the Rhino Map" was removed.');
  });
});
