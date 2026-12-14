import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { compile, type Authoring } from "../../compile";
import { decompile } from "../../decompile";

const fromFixture = (spec: GameSpec): Authoring => {
  const d = JSON.parse(JSON.stringify(decompile(spec))) as ReturnType<typeof decompile>;
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
};
type RawMission = { id: string; title: string; desc: string; stages: { type: string; ref: string; text: string; n: number }[] };

describe("a hunt for the collectible counts the collectible (issue #128)", () => {
  it("Fog and Rye's shape: a discover of hidden things in a mission about the collectible counts only it, and the item text names no total", () => {
    const a = fromFixture(OPEN_FIXTURES.open_saltmarrow!);
    const m = a.open!.missions!.missions.find((x) => x.id === "a_turf")! as RawMission;
    Object.assign(m, { title: "Dice Hunt", desc: "Find 3 hidden Lucky Dice around Harbor Row. Pays cash." });
    Object.assign(m.stages[0]!, { type: "discover", ref: "secret", n: 3, text: "Find 3 hidden stashes in Harbor Row" });
    const die = (a.tables as { items: { id: string; desc: string }[] }).items.find((i) => i.id === "lucky_die")!;
    die.desc = "One Lucky Die. Find all 10 for the big cash reward.";
    const { spec } = compile(a);
    const st = spec.quests.find((q) => q.id === "a_turf")!.stages[0]!;
    expect(st.objective).toMatchObject({ type: "discover", ref: "collectible", n: 3 });
    expect(st.text).toBe("Find 3 Lucky Dice");
    expect(spec.items.find((i) => i.id === "lucky_die")!.desc).toBe("One Lucky Die. Find them all for the big cash reward.");
  });

  it("a hunt for hidden stashes that names no collectible is left alone", () => {
    const { repairs } = compile(fromFixture(OPEN_FIXTURES.open_saltmarrow!));
    expect(repairs.filter((r) => /hunts .*; the stage counts that collectible|named a total/.test(r))).toEqual([]);
  });
});
