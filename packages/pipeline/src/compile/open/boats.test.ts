/**
 * A city world on a land map whose rides are boats (issue #268, lagoon-cup of round D: every vehicle a boat, the
 * missions' races and timed sails could not be proved, the game failed after ten full runs of the ladder). The
 * reduced fixture is the city reference game with the player's rides (the starting scooter, the racer the harbor
 * sprint lends) turned into boats: compile moves the rides a mission needs to land, and keeps the boats.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan, staticCheck } from "@gen/verify";
import { playMission, runOrder } from "@gen/verify/dynamic/open/playtest";
import { BOAT_LINE, boatsCarryPlayer, settleBoatRides } from "./boats";
import { CREATOR_LINES } from "../../stages/repair";

const city = (): GameSpec => parseSpec(OPEN_FIXTURES.open_saltmarrow!);

/**
 * The city with its player rides afloat: the scooter it starts on and the racer the sprint lends are boats, and
 * the first story mission begins with the harbor sprint's race (as lagoon-cup's story missions did).
 */
function boatCity(): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
  for (const v of raw.vehicles ?? []) if (v.id === "scooter" || v.id === "street_racer") v.kind = "boat";
  const sprint = raw.quests.find((q) => q.id === "a_harbor_sprint")!.stages[0]!;
  raw.quests.find((q) => q.id === "m1_wheels")!.stages.unshift(structuredClone(sprint));
  return parseSpec(raw);
}

const settle = (s: GameSpec) => {
  const fixes: string[] = [];
  settleBoatRides(s, (m) => fixes.push(m));
  return fixes;
};
const given = (s: GameSpec) => s.quests.flatMap((q) => q.stages.flatMap((st) => [...(st.begin ?? []), ...st.then])).filter((a) => a.do === "give_vehicle").map((a) => a.ref);

describe("boat rides on a land map (#268)", () => {
  it("the start ride and every ride a stage hands over move to a land vehicle; the boats stay", () => {
    const s = boatCity();
    expect(boatsCarryPlayer(s)).toBe(true);
    const fixes = settle(s);
    const kind = (id: string) => s.vehicles!.find((v) => v.id === id)!.kind;
    expect(kind(s.open!.startVehicle)).not.toBe("boat");
    expect(given(s).every((id) => kind(id) !== "boat")).toBe(true);
    // Not the law's car and not the rival's runner the story chases: an ordinary car of the town.
    expect(s.open!.startVehicle).toBe("sedan");
    expect(s.vehicles!.filter((v) => v.kind === "boat").map((v) => v.id).sort()).toEqual(["harbor_skiff", "scooter", "street_racer"]);
    expect(fixes.some((f) => /no waterway between them/.test(f))).toBe(true);
    // The creator asked for boats and gets missions on a land ride: one plain sentence says so (no ids, the ride by
    // its name), and the build shows the creator every line that opens this way (stages/repair.ts).
    expect(fixes.filter((f) => f.startsWith(BOAT_LINE))).toEqual([`${BOAT_LINE}: this engine cannot yet race or time a boat between districts, so the missions use the Sedan instead. The boats stay in the harbours.`]);
    expect(CREATOR_LINES).toContain(BOAT_LINE);
    expect(fixes.some((f) => /m1_wheels, a_harbor_sprint hand over Sedan instead of a boat/.test(f))).toBe(true);
    expect(staticCheck(parseSpec(s)).issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("leaves a world alone whose player rides are on land, an islands map, and a world with a crossing that asks for a boat", () => {
    const s = city();
    expect(boatsCarryPlayer(s)).toBe(false);
    expect(settle(s)).toEqual([]);
    expect(s).toEqual(city());
    const isl = boatCity();
    isl.open!.layout = "islands";
    expect(settle(isl)).toEqual([]);
    const gate = boatCity();
    gate.regions.find((r) => r.id === "old_quarter")!.connections[0]!.gate = { kind: "vehicle", ref: "boat", n: 1 };
    expect(boatsCarryPlayer(gate)).toBe(false);
  });

  it("the bot wins the race once it is run on land, and not in the boat", () => {
    const fixed = boatCity();
    settle(fixed);
    const start = runOrder(missionPlan(parseSpec(fixed))).find((m) => m.quest === "m1_wheels")!;
    expect(start).toBeTruthy();
    const play = (g: GameSpec) => playMission(g, buildWorld(g, 1), 1, start).run;
    const old = play(boatCity());
    // In the boat world the bot leaves the boat (it cannot follow rings laid on streets), takes a car from the
    // street, and runs out of the clock measured for the boat racer's speed: lagoon-cup's "time ran out".
    expect(old.outcome).not.toBe("done");
    expect(play(parseSpec(fixed)).outcome).toBe("done");
  }, 120_000);
});
