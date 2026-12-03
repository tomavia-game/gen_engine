/**
 * The bot plays side jobs and buys property on a generated city: a side mission asking
 * for two cab fares, one asking for two courier deliveries, and one asking the player to
 * buy a loft (short of money: earn it with a job first).
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { cityAdditions } from "@gen/sim/open/city/test-helpers";
import { missionPlan } from "../../open/plan";
import { playMission } from "./playtest";

function citySpec(): GameSpec {
  const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
  cityAdditions(s);
  const side = (id: string, title: string, text: string, objective: Record<string, unknown>, at: string) => ({
    id, title, desc: `${text}.`, main: false, auto: false,
    stages: [{ text, objective }],
    mission: { kind: "side", giver: "", at, reward: 1 },
  });
  s.quests.push(
    side("c_cab", "Cab Shift", "Drive two fares", { type: "job", ref: "cab_fares", n: 2 }, "cab_rank") as never,
    side("c_parcels", "Parcel Shift", "Deliver two parcels", { type: "job", ref: "parcels", n: 2 }, "courier_depot") as never,
    side("c_loft", "A Place Of Your Own", "Buy the Quay Loft", { type: "buy", ref: "quay_loft" }, "quay_loft") as never,
  );
  return parseSpec(s);
}

describe("side jobs and property played by the bot", () => {
  const spec = citySpec();
  const plan = missionPlan(spec);
  const places: Record<string, string> = { c_cab: "cab_rank", c_parcels: "courier_depot", c_loft: "quay_loft" };
  for (const quest of ["c_cab", "c_parcels", "c_loft"]) {
    it(`${quest}: done`, () => {
      // Side missions off the winning path are not in the plan: start each from the first story mission's start.
      const first = plan.missions[0]!;
      const m = { ...first, quest, kind: "side" as const, giver: "", at: places[quest]!, district: "old_quarter" };
      const { run } = playMission(spec, buildWorld(spec, 1), 1, m);
      expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
    }, 180_000);
  }

  it("loses four stars by hiding in a building, not in the police station", () => {
    // Only this side mission at its place (the others would be offered there too).
    const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    cityAdditions(s);
    s.quests.push({
      id: "c_heat", title: "Heat", desc: "Lose the Harbor Watch.", main: false, auto: false,
      stages: [{ text: "Lose the Harbor Watch", objective: { type: "escape", n: 1 }, begin: [{ do: "add_wanted", n: 4 }] }],
      mission: { kind: "side", giver: "", at: "cab_rank", reward: 1 },
    } as never);
    const spec2 = parseSpec(s);
    const first = missionPlan(spec2).missions[0]!;
    const m = { ...first, quest: "c_heat", kind: "side" as const, giver: "", at: "cab_rank", district: "old_quarter" };
    const { run } = playMission(spec2, buildWorld(spec2, 1), 1, m);
    expect(run.outcome, JSON.stringify(run.stuck) + run.log.slice(-30).join("\n")).toBe("done");
    expect(run.log.some((l) => l.includes("hide in int_"))).toBe(true);
    expect(run.log.some((l) => /hide in int_watch_station/.test(l))).toBe(false);
  }, 180_000);
});
