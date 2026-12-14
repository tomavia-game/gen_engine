/** A quest item written as a secret beat is placed: worldgen fills secrets with bonus pickups (smoke detective's Pawn Ticket). */
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { compile } from "./compile";
import { decompile } from "./decompile";

describe("a needed item written as a secret", () => {
  it("becomes a treasure in the same region, and the built world places it", () => {
    const s = structuredClone(FIXTURES.top_lanternfox!) as GameSpec;
    s.items.push({ ...s.items[0]!, id: "pawn_ticket", name: "Pawn Ticket", kind: "quest" });
    const region = s.regions[1]!;
    region.beats.splice(1, 0, { beat: "secret", ref: "pawn_ticket" });
    const main = s.quests.find((q) => q.main)!;
    main.stages.splice(1, 0, { text: "Find the Pawn Ticket", objective: { type: "collect", ref: "pawn_ticket", to: "", n: 1 }, then: [] });
    const d = decompile(s);
    const { spec, repairs } = compile({ seed: s.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
    const r = spec.regions.find((x) => x.id === region.id)!;
    expect(r.beats).toContainEqual({ beat: "treasure", ref: "pawn_ticket" });
    expect(r.beats.some((b) => b.beat === "secret" && b.ref === "pawn_ticket")).toBe(false);
    expect(repairs.some((m) => /secret pawn_ticket is needed/.test(m))).toBe(true);
    const w = buildWorld(spec, spec.meta.seed);
    const placed = Object.values(w.areas).flatMap((a) => a.spawns).filter((sp) => sp.ref === "pawn_ticket" || (sp.props as { item?: string } | undefined)?.item === "pawn_ticket");
    expect(placed.length).toBeGreaterThan(0);
  });
});
