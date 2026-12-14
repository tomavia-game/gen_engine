/** The bot's V1 skills played for real: hunt for the food an animal is tamed with, then feed it until tame; fish with a rod. */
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

const play = (spec: GameSpec, quest = "q_fox") => {
  // A side mission is off the winning path the plan holds (and offered only after the first story
  // mission): start from the first story mission's start with the side mission already taken.
  const first = missionPlan(spec).missions[0]!;
  const injection = { ...first.injection, quests: { ...first.injection.quests, [quest]: 0 } };
  const m = { ...first, quest, kind: "side" as const, giver: "bramble", at: "", injection };
  return playMission(spec, buildWorld(spec, 1), 1, m, { cap: 240 }).run;
};

const fishSpec = (rod: boolean): GameSpec => {
  const s = parseSpec(OPEN_FIXTURES.open_sundered_vale);
  s.quests.push(Quest.parse({
    id: "q_trout", title: "Two Trout", desc: "Catch two trout in the vale.",
    stages: [{ text: "Catch 2 Raw Trout", objective: { type: "collect", ref: "raw_trout", n: 2 } }],
    mission: { kind: "side", giver: "bramble" },
  }));
  if (rod) s.player.items.push({ item: "fishing_rod", n: 1 });
  return s;
};

describe("the bot tames", () => {
  it("feeds a fox pup the food it holds until it is tame", () => {
    const run = play(tameSpec(true));
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
  }, 180_000);

  // A stored survival game (frozen island, seed 24991, "The Wild Husky"): holding one fish of the two a husky takes,
  // the bot fed whichever husky was nearest, went for one more fish, and fed another husky: 300 s, none tame.
  it("holding fewer feeds than the taming takes, gets the rest first and then feeds one animal", () => {
    const spec = tameSpec(false);
    spec.player.items.push({ item: "raw_venison", n: 1 });
    const run = play(spec);
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
    const feed = run.log.findIndex((l) => /goal feed/.test(l));
    const get = run.log.findIndex((l) => /get raw_venison|get Raw Venison/i.test(l));
    if (get >= 0) expect(get, run.log.join("\n")).toBeLessThan(feed);
  }, 240_000);

  it("hunts a deer for the meat first when it holds none", () => {
    const run = play(tameSpec(false));
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
  }, 240_000);
});

describe("the bot fishes", () => {
  it("walks to the water's edge, casts and reels in on the bite until it holds what the stage asks", () => {
    const run = play(fishSpec(true), "q_trout");
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
  }, 180_000);

  it("makes the rod first when it holds none", () => {
    const run = play(fishSpec(false), "q_trout");
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
  }, 240_000);
});
