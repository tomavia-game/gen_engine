/** Survive stages fitted to the waves (#12) and permadeath only by the creator's choice (#10). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec, type Quest, type Region } from "@gen/spec";
import { compile, type Authoring } from "./compile";
import { decompile } from "./decompile";
import { fitSurviveStages } from "./waves";
import { defaultAxes } from "../authoring/axes";

const fromFixture = (spec: GameSpec): Authoring => {
  const d = decompile(spec);
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables };
};

const survive = (n: number) => ({ text: "Survive", objective: { type: "survive" as const, ref: "", to: "", n }, then: [] });
const quest = (ns: number[]): Quest => ({ id: "hold", title: "Hold", desc: "", main: true, auto: true, rewards: [], next: "", stages: ns.map(survive) });
const region = (count: number): Region => ({ ...structuredClone(FIXTURES.top_lanternfox!.regions[1]!), waves: { count, seconds: 45 } });

describe("fitSurviveStages", () => {
  const fit = (ns: number[], counts: number[]) => {
    const q = quest(ns);
    const fixes: string[] = [];
    fitSurviveStages(counts.map(region), [q], (m) => fixes.push(m));
    return { ns: q.stages.map((s) => s.objective.n), fixes };
  };

  it("reads rising targets past the wave total as wave numbers to reach", () => {
    expect(fit([3, 5, 9], [9]).ns).toEqual([3, 2, 4]);
  });

  it("caps each stage at the waves left, at least one", () => {
    expect(fit([5, 5, 9], [9]).ns).toEqual([5, 4, 1]);
  });

  it("leaves stages that fit alone", () => {
    const r = fit([3, 6], [9]);
    expect(r.ns).toEqual([3, 6]);
    expect(r.fixes).toEqual([]);
  });

  it("turns wave counts back into seconds when the game has no waves", () => {
    expect(fit([3], []).ns).toEqual([60]);
  });
});

describe("compile: survive in a wave game", () => {
  it("keeps a survive stage's small wave count instead of raising it to five seconds", () => {
    const a = fromFixture(FIXTURES.top_lanternfox!);
    const reg = a.encounters!.regions!.find((r) => r.region === "marsh_road")!;
    reg.waveCount = 9;
    reg.waveSeconds = 45;
    a.skeleton!.quests!.push({ id: "hold_road", title: "Hold the road", desc: "", main: false, auto: true, rewards: [], next: "",
      stages: [{ text: "Survive 3 waves on the Marsh Road", objective: { type: "survive", ref: "", to: "", n: 3 }, then: [] }] } as never);
    const { spec } = compile(a);
    expect(spec.regions.find((r) => r.id === "marsh_road")!.waves?.count).toBe(9);
    expect(spec.quests.find((q) => q.id === "hold_road")!.stages[0]!.objective.n).toBe(3);
  });
});

describe("compile: permadeath only when the creator chose it", () => {
  const withDeath = (axes: Authoring["axes"]): Authoring => {
    const a = fromFixture(FIXTURES.top_lanternfox!);
    a.skeleton!.lose = { death: "permadeath", timeLimit: 0 };
    a.axes = axes;
    return a;
  };

  it("an arena game whose skeleton asks for permadeath, without the creator's choice, respawns", () => {
    const { spec, repairs } = compile(withDeath(defaultAxes("top", { genre: "survivor_arena" })));
    expect(spec.lose.death).toBe("respawn");
    expect(repairs.some((r) => /permadeath/.test(r))).toBe(true);
  });

  it("keeps permadeath when the creator picked short runs", () => {
    const axes = defaultAxes("top", { genre: "roguelite_chambers", structure: "runs" });
    expect(compile(withDeath(axes)).spec.lose.death).toBe("permadeath");
  });

  it("a published permadeath game keeps it through decompile and compile", () => {
    const s = structuredClone(FIXTURES.top_lanternfox!);
    s.lose.death = "permadeath";
    expect(compile(fromFixture(s)).spec.lose.death).toBe("permadeath");
  });
});

describe("survive stages add up to the waves (#108)", () => {
  it("gives the main quest's last survive stage the waves left over (pumpkin-watch: 9 waves, stages 5 and 1)", () => {
    const q = quest([5, 1]);
    const fixes: string[] = [];
    fitSurviveStages([region(9)], [q], (m) => fixes.push(m));
    expect(q.stages.map((s) => s.objective.n)).toEqual([5, 4]);
    expect(fixes.at(-1)).toContain("the last now asks for 4");
  });
  it("with waves in two regions, fills the last stage only up to its own region's waves (review d8)", () => {
    const bench = { ...region(4), id: "seedling_bench", name: "Seedling Bench" };
    const cellar = { ...region(3), id: "root_cellar", name: "Root Cellar" };
    const q = quest([2, 1]);
    q.stages[0]!.text = "Survive 2 waves at the Seedling Bench";
    q.stages[1]!.text = "Survive 1 wave at the Seedling Bench";
    fitSurviveStages([bench, cellar], [q], () => {});
    // 4 waves at the bench: 2 then 2, never 5 that the bench cannot run.
    expect(q.stages.map((s) => s.objective.n)).toEqual([2, 2]);
  });
  it("a stage played in the castle never asks for more than the castle's waves (village 9, castle 2)", () => {
    const village = { ...region(9), id: "village", name: "Village" };
    const castle = { ...region(2), id: "castle", name: "Castle" };
    const q = quest([9]);
    q.stages[0]!.text = "Survive 9 waves in the Castle";
    const fixes: string[] = [];
    fitSurviveStages([village, castle], [q], (m) => fixes.push(m));
    // The castle runs 2 waves; the sim meets the stage once every reached wave has run, so 2 is what it asks.
    expect(q.stages[0]!.objective.n).toBe(2);
    expect(fixes.some((f) => /castle has 2 left/.test(f))).toBe(true);
  });

  it("a last stage with no region named counts in the first wave region no earlier stage used", () => {
    const bench = { ...region(4), id: "seedling_bench", name: "Seedling Bench" };
    const cellar = { ...region(3), id: "root_cellar", name: "Root Cellar" };
    const q = quest([4, 1]);
    q.stages[0]!.text = "Survive 4 waves at the Seedling Bench";
    fitSurviveStages([bench, cellar], [q], () => {});
    expect(q.stages.map((s) => s.objective.n)).toEqual([4, 3]);
  });
  it("leaves a side quest's survive stages short of the total", () => {
    const q = { ...quest([2]), main: false };
    fitSurviveStages([region(9)], [q], () => {});
    expect(q.stages[0]!.objective.n).toBe(2);
  });
});

describe("wave rewards (#109) and the wave package on Straw Sentinel", () => {
  const pumpkin = (): GameSpec => {
    const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
    return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
  };
  it("drops treasure beats of items a wave_cleared rule gives, and fills the survive stages to the 9 waves", () => {
    const before = pumpkin();
    expect(before.regions[0]!.beats.filter((b) => b.beat === "treasure").map((b) => b.ref)).toEqual(["sickle_whirl", "crow_charm", "ember_husk"]);
    const { spec } = compile(fromFixture(before));
    expect(spec.regions[0]!.beats.filter((b) => b.beat === "treasure").map((b) => b.ref)).toEqual([]);
    expect(spec.quests[0]!.stages.filter((s) => s.objective.type === "survive").map((s) => s.objective.n)).toEqual([5, 4]);
  });
  it("leaves each of Heart Guard's rewards in one place when a wave gives it by spawn_item (#330)", () => {
    const file = path.join(__dirname, "../../smoke-results/round-f/i_am_a_white_blood_cell_defending_a_human_heart.json");
    const { sections, axes } = JSON.parse(readFileSync(file, "utf8"));
    const { spec } = compile({ seed: 1234, axes, ...sections });
    const chests = (id: string) => [...spec.regions.flatMap((r) => r.beats.filter((b) => b.beat === "treasure" && b.ref === id).map(() => "beat")), ...spec.objects.filter((o) => o.item === id).map((o) => o.id)];
    expect(chests("enzyme_ring")).toEqual([]);
    expect(spec.rules.flatMap((r) => r.do.filter((a) => a.ref === "enzyme_ring").map((a) => [r.on, r.n, a.do]))).toEqual([["wave_cleared", 5, "spawn_item"]]);
    expect(chests("signal_scent")).toEqual(["beat"]);
  });
});
