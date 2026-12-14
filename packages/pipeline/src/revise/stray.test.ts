/**
 * Two things real-model round 2 showed (docs/feedback/streams/e-revise.md): a line of text the
 * rebuild worded differently in an untouched part must not stop a good revision, and renaming a
 * mission is a rename, not a change to the missions.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { confineCheck } from "./confine";
import { diffSpecs } from "./diff";
import { limitHits, restoreStrayText } from "./run";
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

describe("the content limits hold for the whole game", () => {
  it("finds a line that breaks a limit wherever it is, and nothing in a clean game", () => {
    const clean = FIXTURES.open_saltmarrow!;
    expect(limitHits(clean)).toEqual([]);
    const bad = clone(clean);
    bad.items[0]!.desc = "First, mix 200 grams of ammonium nitrate with the fuel, then pack it.";
    expect(limitHits(bad).map((h) => h.limit)).toEqual([4]);
  });
});

describe("what a repair changed is named", () => {
  it("says when an item became another kind of thing", () => {
    const before = FIXTURES.side_emberwake!;
    const key = before.items.find((i) => i.kind === "key");
    if (!key) return;
    const after = clone(before);
    after.items.find((i) => i.id === key.id)!.kind = "quest" as never;
    expect(diffSpecs(before, after).join(" ")).toMatch(/is no longer a key: it is a quest now\./);
  });
});

describe("the judge of a boss bias", () => {
  it("is @gen/verify's checkBossFight (stream G) and nothing else: same verdict on the Bit Bounce fixture", async () => {
    const { readFileSync } = await import("node:fs");
    const { parseSpec } = await import("@gen/spec");
    const verify = await import("@gen/verify");
    const confirm = await import("./confirm");
    const fx = JSON.parse(readFileSync(new URL("../../../verify/src/dynamic/human/fixtures/bitbounce.v1.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
    const spec = parseSpec(fx.spec);
    const boss = spec.bosses.find((x) => x.id === spec.win.ref) ?? spec.bosses[spec.bosses.length - 1]!;
    const mine = await confirm.checkBossFight(spec, boss.id, fx.balance);
    const theirs = await verify.checkBossFight(spec, boss.id, fx.balance);
    expect(mine.measured).toBe(true);
    expect(mine).toEqual(theirs);
    // No second judge is left in the module.
    expect(Object.keys(confirm)).not.toContain("localCheck");
  });
});
