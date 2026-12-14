/**
 * Two things real-model round 2 showed (docs/feedback/streams/e-revise.md): a line of text the
 * rebuild worded differently in an untouched part must not stop a good revision, and renaming a
 * mission is a rename, not a change to the missions.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { confineCheck } from "./confine";
import { restoreStrayText } from "./run";
import { normalise } from "./triage";

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));

describe("stray text after a rebuild", () => {
  it("puts a reworded line of an untouched boss back and leaves the request's own change", () => {
    const before = FIXTURES.side_emberwake!;
    const after = clone(before);
    const boss = after.bosses[0]!;
    boss.intro = `${boss.intro} Different words.`;
    after.quests[0]!.title = "A New Title";
    expect(confineCheck(before, after, ["missions"]).ok).toBe(false);
    expect(restoreStrayText(before, after, ["missions"])).toBe(1);
    expect(after.bosses[0]!.intro).toBe(before.bosses[0]!.intro);
    expect(after.quests[0]!.title).toBe("A New Title");
    expect(confineCheck(before, after, ["missions"]).ok).toBe(true);
  });

  it("does not put back a change that is not text", () => {
    const before = FIXTURES.side_emberwake!;
    const after = clone(before);
    after.bosses[0]!.toughness = before.bosses[0]!.toughness === 5 ? 4 : 5;
    restoreStrayText(before, after, ["missions"]);
    expect(confineCheck(before, after, ["missions"]).ok).toBe(false);
  });
});

describe("renaming a mission", () => {
  const spec = FIXTURES.open_saltmarrow!;
  const mission = spec.quests.find((q) => q.mission)!;
  const boss = spec.bosses[0]!;
  const request = `Make ${boss.name} harder and rename the first story mission to First Blood Money.`;
  const out = {
    areas: ["text", "balance", "missions"], supported: true, reason: "", suggestions: [], rename: true, renameOnly: false, adds: false,
    renames: [{ from: mission.title, to: "First Blood Money" }], concerns: [boss.id, mission.id],
    balance: [{ target: "boss", ref: boss.id, direction: "harder", steps: "a_little" }],
  };

  it("is read as text and balance, so the stored spec is edited and the game is not rebuilt", () => {
    const t = normalise(out as never, spec, request);
    expect(t.areas.sort()).toEqual(["balance", "text"]);
  });

  it("stays a mission change when the request also changes the mission's steps", () => {
    const t = normalise(out as never, spec, `${request} Also add a step to it.`);
    expect(t.areas).toContain("missions");
  });
});
