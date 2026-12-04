/**
 * The repair ladder and gameplay elements: with elements on, the first cut keeps a proven
 * library behaviour and drops a hand-written one; the "plain" step drops what was kept.
 * Without the keep rule, trim cuts every behaviour, as it always did.
 */
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { BEHAVIOR_ELEMENTS } from "@gen/design";
import { compile, type Authoring } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { isLibraryBehavior } from "../compile/elements";
import { plainFix, trimFix, trimFixKeeping } from "../stages/fixes";

/** The top fixture with a library element on its first enemy and a hand-written behaviour on its second. */
function game(): GameSpec {
  const spec = FIXTURES.top_lanternfox!;
  const d = decompile(spec);
  const el = BEHAVIOR_ELEMENTS.find((e) => e.views.includes("top") && !e.needs.length)!;
  const [first, second] = d.skeleton.enemies!;
  first!.archetype = el.archetypes[0]!;
  d.encounters.behaviors = [
    { id: el.id, enemy: first!.id, states: [] },
    {
      id: "hand_written", enemy: second!.id,
      states: [
        { id: "wait", enter: [{ do: "stop", n: 0, ref: "", text: "" }], tick: [], every: 1, transitions: [{ to: "go", when: "player_near", n: 4, ref: "" }] },
        { id: "go", enter: [{ do: "move_toward_player", n: 1, ref: "", text: "" }], tick: [], every: 1, transitions: [{ to: "wait", when: "player_far", n: 8, ref: "" }] },
      ],
    },
  ];
  const a: Authoring = { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, elements: true };
  return compile(a).spec;
}

describe("the ladder keeps proven library behaviours through its first cut", () => {
  it("recognises a compiled library behaviour and not a hand-written one", () => {
    const s = game();
    expect(s.behaviors.map((b) => [b.id, isLibraryBehavior(b)])).toEqual([[s.behaviors[0]!.id, true], ["hand_written", false]]);
    expect(isLibraryBehavior({ id: s.behaviors[0]!.id, states: s.behaviors[0]!.states.slice(1) })).toBe(false);
  });

  it("trim with the keep rule cuts only the hand-written behaviour", () => {
    const s = game();
    const lib = s.behaviors[0]!.id;
    const out = trimFixKeeping(isLibraryBehavior).apply(s);
    expect(out.spec.behaviors.map((b) => b.id)).toEqual([lib]);
    expect(out.spec.enemies.filter((e) => e.behavior).map((e) => e.behavior)).toEqual([lib]);
    expect(out.changes).toContain("custom behaviours cut");
  });

  it("plain trim cuts every behaviour, and the plain step cuts what trim kept", () => {
    const s = game();
    const all = trimFix.apply(s).spec;
    expect(all.behaviors).toEqual([]);
    expect(all.enemies.some((e) => e.behavior)).toBe(false);
    const kept = trimFixKeeping(isLibraryBehavior).apply(s).spec;
    const plain = plainFix.apply(kept);
    expect(plain.spec.behaviors).toEqual([]);
    expect(plain.spec.enemies.some((e) => e.behavior)).toBe(false);
    expect(plain.changes).toEqual(["library behaviours cut"]);
    expect(plainFix.apply(plain.spec).changes).toEqual([]);
  });
});
