/**
 * The bot plays the M1 story objectives on the generated city: a tail on foot, a tail
 * behind a car, and a stage that fails when a faction sees the player. Each uses a copy
 * of the city fixture whose witness mission is rewritten into that stage.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { playMission } from "./playtest";

/** The city with m4_witness turned into the given stages. */
function city(stages: Record<string, unknown>[], abilities: string[] = []): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as unknown as { quests: { id: string; stages: unknown[]; rewards: unknown[] }[]; player: { abilities: string[] } };
  const m4 = raw.quests.find((q) => q.id === "m4_witness")!;
  m4.stages = stages;
  raw.player.abilities.push(...abilities);
  return parseSpec(raw);
}

function play(spec: GameSpec, seed = 1) {
  const m = missionPlan(spec).missions.find((x) => x.quest === "m4_witness")!;
  expect(m).toBeTruthy();
  return playMission(spec, buildWorld(spec, seed), seed, m);
}

describe("the bot tails and sneaks", () => {
  it("follows the witness on foot to the gazebo at a distance", () => {
    const spec = city([{ text: "Follow Ines", objective: { type: "tail", ref: "ines_larkspur", to: "palm_gazebo" } }]);
    const { run } = play(spec);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
    expect(run.retries).toBe(0);
  }, 120_000);

  it("follows the witness's car across town", () => {
    const spec = city([{
      text: "Follow Ines's car", objective: { type: "tail", ref: "ines_larkspur", to: "gull_hall" },
      begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "larkspur_house" }],
    }]);
    const { run } = play(spec);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
  }, 120_000);

  // The fixture's own car tail (m5b): a far start, through traffic, to the harbour (reached on seed 5 only
  // by a path off the car roads). The bot keeps its distance behind the car and brakes rather than overtaking.
  for (const seed of [2, 5]) {
    it(`follows Vesper Kade's car from the Velvet Room to Pier Four, seed ${seed}`, () => {
      const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
      const m = missionPlan(spec).missions.find((x) => x.quest === "m5b_ledger")!;
      const { run } = playMission(spec, buildWorld(spec, seed), seed, m);
      expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
      expect(run.log.some((l) => l.includes("advanced") && l.includes("Nightjar Shooters"))).toBe(true);
    }, 180_000);
  }

  it("passes a stage that fails when the Syndicate sees the player", () => {
    const spec = city([
      { text: "Meet Ines at Larkspur House", objective: { type: "talk", ref: "ines_larkspur" } },
      { text: "Go to Gull Hall unseen", objective: { type: "reach", ref: "gull_hall" }, fail: [{ kind: "spotted", ref: "nightjar" }] },
    ], ["sneak"]);
    const { run } = play(spec);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
  }, 120_000);
});
