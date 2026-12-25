import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { finaleEarly, staticCheck } from "@gen/verify";
import { openFix } from "../stages/fixes";
import { openRegionsFix } from "../stages/locks";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { gateFinale } from "./finale";
import { pruneDangling } from "./prune";

const stored = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/pharaoh-tiles.json", import.meta.url), "utf8")).spec);
const settled = (): GameSpec => {
  const s = stored();
  gateFinale(s, () => {});
  return parseSpec(s);
};
const disc = (s: GameSpec) => s.objects.find((o) => o.id === "sun_disc")!;
const main = (s: GameSpec) => s.quests.find((q) => q.id === "find_scarabs")!;
const setters = (s: GameSpec) => main(s).stages.flatMap((st, i) => (st.then.some((a) => a.do === "set_flag" && a.ref === "finale_sun_disc") ? [i] : []));

describe("the object the game ends on waits for its step (#303)", () => {
  it("the stored game's disc is found usable early; settled, it waits for the scarabs and says so", () => {
    expect(finaleEarly(stored())?.objects.map((o) => o.id)).toEqual(["sun_disc"]);
    const s = settled();
    expect(finaleEarly(s)).toBeNull();
    expect(disc(s).gate).toEqual({ kind: "flag", ref: "finale_sun_disc", n: 1 });
    expect(setters(s)).toEqual([4]);
    expect(s.rules.find((r) => r.id === "finale_sun_disc_waits")).toMatchObject({
      on: "enter_landmark", ref: "golden_sun_disc", if: [{ test: "flag", ref: "finale_sun_disc", op: "not" }],
      do: [{ do: "toast", text: "The Golden Sun Disc does not work yet. Find the Golden Scarabs first." }],
    });
    const errors = (x: GameSpec) => staticCheck(x).issues.filter((i) => i.severity === "error").map((i) => i.code);
    expect(errors(s)).toEqual(errors(stored()));
  });

  it("the gate outlives the rungs that open every way, and follows its stage when steps are cut", () => {
    for (const fix of [openFix, openRegionsFix(["hall_of_the_sun"])]) {
      const s = settled();
      s.regions[0]!.connections[0]!.gate = { kind: "ability", ref: "dash", n: 1 } as never;
      s.regions.find((r) => r.id === "hall_of_the_sun")!.connections[0]!.gate = { kind: "ability", ref: "dash", n: 1 } as never;
      const out = fix.apply(s);
      expect(out.changes.length).toBeGreaterThan(0);
      expect(disc(out.spec).gate).toEqual({ kind: "flag", ref: "finale_sun_disc", n: 1 });
      expect(setters(out.spec)).toEqual([4]);
    }
    expect(openFix.apply(openFix.apply(settled()).spec).changes).toEqual([]);
    const cut = settled();
    main(cut).stages.splice(4, 1);
    pruneDangling(cut, () => {});
    expect(setters(cut)).toEqual([3]);
    expect(disc(cut).gate?.ref).toBe("finale_sun_disc");
    const bare = settled();
    main(bare).stages.splice(0, 5);
    pruneDangling(bare, () => {});
    expect(disc(bare).gate).toBeUndefined();
    expect(bare.rules.some((r) => r.id === "finale_sun_disc_waits")).toBe(false);
  });

  it("a new game is compiled with it; a stored one is rebuilt and pruned as it was", () => {
    const d = decompile(stored());
    const a = { seed: 1, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables };
    expect(disc(compile(a).spec).gate?.ref).toBe("finale_sun_disc");
    expect(disc(compile({ ...a, sim: d.sim }).spec).gate).toBeUndefined();
    const s = stored();
    pruneDangling(s, () => {});
    expect(disc(s).gate).toBeUndefined();
  });

  it("an object an earlier step or a way needs is left alone", () => {
    const earlier = stored();
    main(earlier).stages[1]!.objective = { ...main(earlier).stages[1]!.objective, type: "deliver", ref: "oil_lamp", to: "sun_disc" };
    const way = stored();
    way.regions[0]!.connections[0]!.gate = { kind: "flag", ref: "sun_disc_lit", n: 1 } as never;
    for (const s of [earlier, way]) {
      gateFinale(s, () => {});
      expect(disc(s).gate).toBeUndefined();
    }
  });
});
