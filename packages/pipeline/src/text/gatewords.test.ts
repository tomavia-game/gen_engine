import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { mechanicPromiseHits } from "@gen/verify";
import { repairMechanicPromises } from "./mechanics";

const stored = (file: string): GameSpec => {
  const j = JSON.parse(readFileSync(new URL(`../../../../${file}`, import.meta.url), "utf8")) as { spec?: unknown; bundle?: { spec: unknown } };
  return parseSpec(j.spec ?? j.bundle!.spec);
};
const mended = (file: string) => { const s = stored(file); repairMechanicPromises(s, () => ""); return s; };

describe("the text pass and what a gate asks for (#86)", () => {
  it("Lantern Broth: the sign and Mabel name only what the gate takes", () => {
    const s = mended("docs/study/2026-12-23/bundles/ramen-run.json");
    expect(s.objects[1]!.text).toBe("East: Clover Farm for eggs. South: Gull Pier for kelp. Lantern Square needs 5 Lantern Charms.");
    expect(s.dialogues[1]!.nodes[0]!.text).toMatch(/The Iron Stove costs 30 Coins\.$/);
    expect(mechanicPromiseHits(s).filter((h) => h.kind === "gate")).toEqual([]);
  });

  it("a key whose only line is false gets a text that is true", () => {
    const s = mended("packages/pipeline/smoke-results/savant-a/a_side_scrolling_platformer_about_a_fox_who_coll.json");
    expect(s.items.find((i) => i.id === "dusk_key")!.desc).toBe("The Dusk Key is something to carry.");
  });
});
