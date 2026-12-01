/**
 * The world stage: real item counts in built worlds, in progression order.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type Issue } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { CODES } from "../codes";
import { createVerify, defaultStages, staticStage, checklistStage } from "../pipeline";
import { staticCheck } from "../static";
import { describeIssues, fixture, make } from "../testkit";
import { countWorld } from "./count";
import { checkWorldCounts, worldStage } from "./world";
import { playthrough } from "./playtest";
import { planHints } from "./shared";
import { runStatic } from "../static";

const examples = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "pipeline", "examples");
const sample = (name: string): GameSpec => parseSpec(JSON.parse(readFileSync(join(examples, name, "bundle.json"), "utf8")).spec);

/** Static fixes first (as verify does), then the world check on a fresh world. */
function worldCheck(spec: GameSpec, fix = true) {
  const s = staticCheck(spec).spec;
  const world = buildWorld(s, s.meta.seed);
  const r = checkWorldCounts(s, world, { fix });
  return { spec: s, world, ...r };
}
const codes = (issues: Issue[], code: string) => issues.filter((i) => i.code === code);
const seen = new Set<string>();
const note = (issues: Issue[]) => { for (const i of issues) seen.add(i.code); return issues; };

describe("world stage: sample games", () => {
  it("the post office's 12-stamp door, with only 5 stamps to be had before it, is an error naming the counts", () => {
    const spec = sample("cozy_mole_post_office");
    // The static layer cannot see this: stamps are scattered by the generator, so it defers.
    expect(staticCheck(spec).issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);

    const r = worldCheck(spec);
    note(r.issues);
    const short = codes(r.issues, "world.count_short");
    expect(short, describeIssues(r.issues)).toHaveLength(1);
    expect(short[0]).toMatchObject({ path: "objects[7].gate.n", severity: "error" });
    // The cellar's stamps and Fennick's five lie behind the door; the rootway's secret stamp sits behind
    // breakable rubble this peaceful player cannot break.
    expect(short[0]!.message).toMatch(/door hollow_door in dewdrop_meadow needs 12 × stamps; the built world places 10 \(rootway_tunnels 3, dewdrop_meadow 3, drowned_cellars 3, old_root_hollow 1\) and the spec gives 5 more in play, but only 5 can be held \(rootway_tunnels 2, dewdrop_meadow 3\)/);
    expect(short[0]!.hint).toMatch(/Add 7 treasure beats with ref "stamps" .* or lower the count to 5/);
    expect(codes(r.issues, "world.count_lowered")).toEqual([]); // 5 of 12 is too far to lower without changing the design
    expect(r.counts.entered.has("drowned_cellars")).toBe(false);
    // The generator's own check and a price above all finite money are surfaced too.
    expect(codes(r.issues, "world.check").length).toBeGreaterThan(0);
    expect(codes(r.issues, "world.shop_unaffordable")[0]).toMatchObject({ path: "npcs[1].shop[2].price" });
  });

  it("the post office counts agree with play: at the count the stage names, the bot finishes the game", () => {
    const spec = staticCheck(sample("cozy_mole_post_office")).spec;
    spec.objects[7]!.gate!.n = 5;
    const world = buildWorld(spec, spec.meta.seed);
    const r = checkWorldCounts(spec, world, { fix: false });
    expect(codes(r.issues, "world.count_short"), describeIssues(r.issues)).toEqual([]);
    const { run } = playthrough(spec, world, { seed: spec.meta.seed, hints: planHints({ static: runStatic(spec) }) });
    expect(run.result.outcome, JSON.stringify(run.result.stuck)).toBe("won");
  });

  it("the clockwork city's door needing both mainsprings, one of them behind it, is lowered to one", () => {
    const r = worldCheck(sample("metroidvania_clockwork_city"));
    note(r.issues);
    expect(codes(r.issues, "world.count_lowered").map((i) => i.path)).toEqual(["objects[8].gate.n"]);
    expect(codes(r.issues, "world.count_short")).toEqual([]);
  });

  it("the boss rush has no count requirements and passes untouched", () => {
    const r = worldCheck(sample("boss_rush_four_seasons"));
    expect(r.issues.filter((i) => i.code.startsWith("world.count"))).toEqual([]);
  });

  for (const name of ["side_emberwake", "top_lanternfox"]) {
    it(`fixture ${name} has no world issues`, () => {
      const r = worldCheck(FIXTURES[name]!);
      expect(r.issues, describeIssues(r.issues)).toEqual([]);
      expect(r.counts.entered.size).toBe(3);
    });
  }
});

describe("world stage: count mutations", () => {
  it("too few copies for a gate: a small shortfall is lowered, a large one is an error (and static agrees)", () => {
    const mk = (n: number) => {
      const s = fixture("side_emberwake");
      s.items[1]!.kind = "quest"; // the beacon key becomes a counted quest item: exactly one copy (its treasure)
      s.regions[1]!.connections[0]!.gate = { kind: "items", ref: "beacon_key", n };
      s.objects[0]!.gate = { kind: "items", ref: "beacon_key", n };
      return s;
    };
    const small = worldCheck(mk(2));
    note(small.issues);
    expect(codes(small.issues, "world.count_lowered").map((i) => i.path).sort()).toEqual(["objects[0].gate.n"]);
    expect(codes(small.issues, "world.count_short")).toEqual([]);

    const big = worldCheck(mk(3));
    note(big.issues);
    const short = codes(big.issues, "world.count_short");
    expect(short.length).toBeGreaterThan(0);
    expect(short[0]!.message).toMatch(/needs 3 × beacon_key; the built world places 1 \(frozen_stair 1\), but only 1 can be held/);
    expect(short[0]!.hint).toMatch(/treasure beats with ref "beacon_key"/);
    // The static layer knows this one without a world: quest items are never scattered.
    expect(staticCheck(mk(3)).issues.some((i) => i.code === "item.count_short")).toBe(true);
  });

  it("too few copies for a collect objective", () => {
    const s = fixture("side_emberwake");
    s.quests[0]!.stages[1]!.objective.n = 4;
    const r = worldCheck(s);
    note(r.issues);
    expect(codes(r.issues, "world.count_short")[0]).toMatchObject({ path: "quests[0].stages[1].objective.n", severity: "error" });
    expect(codes(r.issues, "world.count_short")[0]!.message).toMatch(/needs 4 × beacon_key/);
  });

  it("too few copies for a delivery: lowered when most exist, an error otherwise", () => {
    const mk = (n: number) => { const s = fixture("top_lanternfox"); s.quests[0]!.stages[1]!.objective.n = n; return s; };
    const two = worldCheck(mk(2));
    expect(codes(two.issues, "world.count_lowered")[0]).toMatchObject({ path: "quests[0].stages[1].objective.n", fixed: true });
    expect(two.spec.quests[0]!.stages[1]!.objective.n).toBe(1);
    const three = worldCheck(mk(3));
    expect(codes(three.issues, "world.count_short")[0]).toMatchObject({ path: "quests[0].stages[1].objective.n" });
    expect(codes(three.issues, "world.count_short")[0]!.message).toMatch(/needs 3 × letter_fen delivered/);
  });

  it("a repeatable drop satisfies any count", () => {
    const s = fixture("top_lanternfox");
    s.quests.push(make.quest({ id: "hoard", title: "Hoard", auto: true, stages: [{ text: "Gather glim", objective: { type: "collect", ref: "glim", n: 500 } }] }));
    s.objects[0]!.gate = { kind: "items", ref: "glim", n: 300 };
    s.regions[1]!.connections[1]!.gate = { kind: "items", ref: "glim", n: 300 };
    const r = worldCheck(s);
    expect(r.issues.filter((i) => i.code.startsWith("world.count")), describeIssues(r.issues)).toEqual([]);
    expect(r.counts.renewable.has("glim")).toBe(true);
    expect(staticCheck(s).issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("covers every world code", () => {
    const missing = Object.keys(CODES).filter((k) => k.startsWith("world.") && !seen.has(k));
    expect(missing).toEqual([]);
  });
});

describe("world stage in verify", () => {
  it("runs before playtests, reports the post office's door, and re-runs static checks on a fixed spec", async () => {
    const v = createVerify({ stages: [staticStage(), checklistStage, worldStage] });
    const cozy = await v(sample("cozy_mole_post_office"));
    expect(cozy.report.ok).toBe(false);
    expect(cozy.report.issues.some((i) => i.code === "world.count_short" && i.path === "objects[7].gate.n")).toBe(true);
    const city = await v(sample("metroidvania_clockwork_city"));
    expect(city.spec.objects[8]!.gate!.n).toBe(1);
    expect(city.report.issues.some((i) => i.code === "world.count_lowered" && i.fixed)).toBe(true);
    expect(city.report.issues.filter((i) => i.severity === "error" && !i.fixed), describeIssues(city.report.issues)).toEqual([]);
    expect(defaultStages().map((s) => s.name).slice(0, 4)).toEqual(["static", "checklist", "world", "playtest"]);
  });

  it("static count warnings on scattered items are settled by the world", async () => {
    const s = fixture("side_emberwake");
    s.quests[1]!.stages[0]!.objective.n = 3; // ember shards: scattered and dropped
    const v = createVerify({ stages: [staticStage(), checklistStage, worldStage] });
    const { report } = await v(s);
    expect(report.issues.filter((i) => i.code === "quest.item_unobtainable" && i.severity !== "info")).toEqual([]);
  });
});
