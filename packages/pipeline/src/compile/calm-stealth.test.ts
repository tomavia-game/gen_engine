/** A stealth puzzle without fighting keeps its guards (the lead's ruling on #127); everything else that hurts goes. */
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { compile } from "./compile";
import { decompile } from "./decompile";

describe("no fighting in a stealth puzzle", () => {
  it("compile keeps the guards, adds the brief's guard line, removes the rest", () => {
    const s = structuredClone(FIXTURES.top_lanternfox!) as GameSpec;
    const guard = s.enemies[0]!;
    guard.archetype = "guard";
    s.brief.checklist.push({ id: "c_peace", text: "No fighting.", check: "uses_weapon_kind", ref: "none", n: 0 });
    const d = decompile(s);
    const { spec, repairs } = compile({ seed: s.meta.seed, axes: { ...d.axes, genre: "stealth_puzzle" }, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
    const placed = new Set(spec.regions.flatMap((r) => r.enemies.map((e) => e.enemy)));
    if (spec.brief.checklist.some((c) => c.check === "uses_weapon_kind" && c.ref === "none")) {
      expect(spec.brief.checklist.some((c) => c.check === "uses_archetype" && c.ref === "guard")).toBe(true);
      expect(placed.has(guard.id)).toBe(true);
      expect([...placed].every((id) => spec.enemies.find((e) => e.id === id)?.archetype === "guard")).toBe(true);
      expect(repairs.some((r) => r === "Guards can still hurt you if they catch you: sneaking past them is the game.")).toBe(true);
      expect(staticCheck(spec).issues.filter((i) => i.code === "peace.enemy_hurts")).toEqual([]);
    } else throw new Error("the compiled brief lost its no-fighting line");
  });
});
