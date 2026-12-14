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
