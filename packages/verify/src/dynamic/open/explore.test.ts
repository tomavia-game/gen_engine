/**
 * The bot's exploration skill (explore.ts) on a real generated city: a discover stage
 * of hidden things, played from the mission's planned start by following the guide,
 * climbing, crossing roofs, searching and picking things up.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { createSim } from "@gen/sim";
import { playMission, startInjection } from "./playtest";

function exploringCity(n: number, ref = "secret"): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
  const look = raw.items[0]!.look;
  raw.items.push({ id: "x1_gull", name: "Brass Gull", kind: "collectible", look, desc: "A small brass bird. Find them all.", ref: "", n: 0 });
  raw.open!.explore = { interiors: 3, roofs: 4, secrets: 3, collectible: "x1_gull", loot: [] };
  for (const a of ["climb", "vault"] as const) if (!raw.player.abilities.includes(a)) raw.player.abilities.push(a);
  const m1 = raw.quests.find((q) => q.id === "m1_wheels")!;
  m1.stages = [{ ...m1.stages[0]!, text: "Find hidden things", objective: { type: "discover", ref, n, to: "" } as never, begin: [], fail: [] }];
  return parseSpec(raw);
}

describe("exploration bot skill", () => {
  it("finds hidden things around the city for a discover stage", () => {
    const spec = exploringCity(4);
    const m = missionPlan(spec).missions.find((x) => x.quest === "m1_wheels")!;
    expect(m).toBeDefined();
    const { run, sim } = playMission(spec, buildWorld(spec, 1), 1, m);
    expect(run.outcome, JSON.stringify(run.stuck) + "\n" + run.log.slice(-30).join("\n")).toBe("done");
    expect(sim.state.stats.secretsFound).toBeGreaterThanOrEqual(4);
  }, 180_000);

  it("climbs to a find on a roof when only roof finds are left", () => {
    const spec = exploringCity(1);
    const world = buildWorld(spec, 1);
    // Keep only what is hidden on roofs.
    const o = world.areas.open!.open!;
    o.secrets = (o.secrets ?? []).filter((s) => s.level > 0);
    expect(o.secrets.length).toBeGreaterThan(0);
    const m = missionPlan(spec).missions.find((x) => x.quest === "m1_wheels")!;
    const { run, sim } = playMission(spec, world, 1, m);
    expect(run.outcome, JSON.stringify(run.stuck) + "\n" + run.log.slice(-30).join("\n")).toBe("done");
    expect(sim.state.stats.secretsFound).toBe(1);
  }, 180_000);

  it("walks out of a building it finds itself in when the stage's foes are outside", () => {
    const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
    const m1 = raw.quests.find((q) => q.id === "m1_wheels")!;
    m1.stages = [{ ...m1.stages[0]!, text: "Defeat a Nightjar Thug", objective: { type: "defeat", ref: "nightjar_thug", n: 1 } as never, begin: [], fail: [] }];
    const spec = parseSpec(raw);
    const world = buildWorld(spec, 1);
    const inside = Object.keys(world.areas).find((id) => /^int_b\d+$/.test(id))!;
    const m = missionPlan(spec).missions.find((x) => x.quest === "m1_wheels")!;
    const sim = createSim({ spec, world, seed: 1, autostart: true });
    sim.inject({ ...startInjection(spec, m), area: inside, pos: world.areas[inside]!.anchors["from:open"]!, quests: { m1_wheels: 0 } });
    const { run } = playMission(spec, world, 1, m, {}, sim);
    expect(run.outcome, JSON.stringify(run.stuck) + "\n" + run.log.slice(-30).join("\n")).toBe("done");
    expect(run.log.some((l) => l.includes(`area ${inside} -> open`))).toBe(true);
  }, 180_000);
});
