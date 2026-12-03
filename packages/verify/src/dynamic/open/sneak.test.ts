import { describe, expect, it } from "vitest";
import { STORY, parseSpec, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { sneakNow } from "./sneak";
import { quiet } from "./director";

const city = parseSpec(OPEN_FIXTURES.open_saltmarrow);

/** Just the parts of the state sneaking reads: the player at 0,0 with these abilities and this stealth view. */
function state(quest: string, stage: number, stealth: Record<string, unknown>, o: { abilities?: string[]; vehicle?: boolean } = {}): SimState {
  return {
    mode: "playing",
    player: { entity: 1, abilities: o.abilities ?? ["sneak"] },
    entities: [{ id: 1, x: 0, y: 0 }],
    quests: [{ id: quest, state: "active", stage }],
    open: { stealth, ...(o.vehicle ? { vehicle: { entity: 2 } } : {}) },
  } as unknown as SimState;
}

const watcher = (x: number) => ({ entity: 9, x, y: 0, dir: Math.PI, range: STORY.sight, cone: STORY.sightCone, notice: 0 });

describe("the bot's sneaking", () => {
  it("holds Sneak in a stage that fails when seen, while a watcher is near", () => {
    // The Bribe File, stage 2: take the file without the Harbor Watch seeing you.
    expect(sneakNow(city, state("m3c_file", 1, { watchers: [watcher(8)] }), "m3c_file")).toBe(true);
    expect(sneakNow(city, state("m3c_file", 1, { watchers: [watcher(40)] }), "m3c_file")).toBe(false);
    expect(sneakNow(city, state("m3c_file", 1, { watchers: [] }), "m3c_file")).toBe(false);
  });

  it("not without the ability, at the wheel, or in a stage without the fail", () => {
    expect(sneakNow(city, state("m3c_file", 1, { watchers: [watcher(8)] }, { abilities: [] }), "m3c_file")).toBe(false);
    expect(sneakNow(city, state("m3c_file", 1, { watchers: [watcher(8)] }, { vehicle: true }), "m3c_file")).toBe(false);
    expect(sneakNow(city, state("m3c_file", 0, { watchers: [watcher(8)] }), "m3c_file")).toBe(false);
  });

  it("in a tail, only when the gap closes on the near edge", () => {
    expect(sneakNow(city, state("m3b_bagman", 0, { target: 5, dist: STORY.tail.near + 1, near: STORY.tail.near }), "m3b_bagman")).toBe(true);
    expect(sneakNow(city, state("m3b_bagman", 0, { target: 5, dist: 10, near: STORY.tail.near }), "m3b_bagman")).toBe(false);
  });
});

describe("quiet missions", () => {
  it("a tail, an escort or a stage the law must not see is taken only without a wanted level", () => {
    expect(quiet(city, "m3b_bagman")).toBe(true);
    expect(quiet(city, "m3c_file")).toBe(true);
    expect(quiet(city, "m1_wheels")).toBe(false);
    expect(quiet(city, "m2_hot_cargo")).toBe(false);
  });
});
