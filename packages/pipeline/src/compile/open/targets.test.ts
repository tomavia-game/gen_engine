import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";

/**
 * Issue #46 through seams that predate its fix (`compile`, `decompile`, the city fixture), so
 * this file alone runs on the round's base commit f6758bc6 and fails there: `ensureTargets` put
 * targets nobody wrote in the first district after the start and made copies of one member of
 * a lettered family ("3 Relay Mast As"). docs/study/ROOT-CAUSES.md, #46.
 */
const city = (): Authoring => {
  const d = decompile(OPEN_FIXTURES.open_saltmarrow!);
  return { seed: OPEN_FIXTURES.open_saltmarrow!.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
};

describe("compile's added mission targets (#46, base seam)", () => {
  it("a destroy stage naming one of a lettered family counts the family, and added targets stand where the mission is", () => {
    const a = city();
    const relays = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    relays.stages[0]!.ref = "relay_box_a";
    let spec = compile(a).spec;
    expect(spec.quests.find((q) => q.id === "m5_relays")!.stages[0]!.objective).toMatchObject({ type: "destroy", ref: "relay_box", n: 3 });
    expect(spec.objects.filter((o) => o.id.startsWith("relay_box")).map((o) => o.id)).toEqual(["relay_box_a", "relay_box_b", "relay_box_c"]);

    // Targets nobody wrote: the stage before reaches Palm Heights and the destroy stage names no place.
    const b = city();
    b.skeleton!.objects = b.skeleton!.objects!.filter((o) => !o.id.startsWith("relay_box"));
    const m5 = b.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    m5.stages.unshift({ ...m5.stages[1]!, type: "reach", ref: "palm_heights", to: "", n: 1, text: "Reach Palm Heights", begin: [] } as never);
    m5.stages[1] = { ...m5.stages[1]!, ref: "krall_stash", text: "Burn the three stashes", timer: 0 } as never;
    spec = compile(b).spec;
    const made = spec.objects.filter((o) => o.id.startsWith("krall_stash"));
    expect(made).toHaveLength(3);
    expect(new Set(made.map((o) => o.region))).toEqual(new Set(["palm_heights"]));
  });
});
