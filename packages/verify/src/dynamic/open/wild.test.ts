/** The bot's V1 skills played for real: hunt for the food an animal is tamed with, then feed it until tame. */
import { describe, expect, it } from "vitest";
import { Quest, parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { addWild } from "@gen/sim/open/wild/test-helpers";
import { missionPlan } from "../../open/plan";
import { playMission } from "./playtest";

const tameSpec = (food: boolean): GameSpec => {
  const s = parseSpec(OPEN_FIXTURES.open_sundered_vale);
  addWild(s);
  s.quests.push(Quest.parse({
    id: "q_fox", title: "A Fox Pup", desc: "Tame a fox pup in Greenhollow.",
    stages: [{ text: "Tame a Fox Pup", objective: { type: "tame", ref: "fox", n: 1 } }],
    mission: { kind: "side", giver: "bramble" },
  }));
  if (food) s.player.items.push({ item: "raw_venison", n: 3 });
  return s;
};

const play = (spec: GameSpec) => {
  // A side mission is off the winning path the plan holds (and offered only after the first story
  // mission): start from the first story mission's start with the tame mission already taken.
  const first = missionPlan(spec).missions[0]!;
  const injection = { ...first.injection, quests: { ...first.injection.quests, q_fox: 0 } };
  const m = { ...first, quest: "q_fox", kind: "side" as const, giver: "bramble", at: "", injection };
  return playMission(spec, buildWorld(spec, 1), 1, m, { cap: 240 }).run;
};

describe("the bot tames", () => {
  it("feeds a fox pup the food it holds until it is tame", () => {
    const run = play(tameSpec(true));
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
  }, 180_000);

  it("hunts a deer for the meat first when it holds none", () => {
    const run = play(tameSpec(false));
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
  }, 240_000);
});
