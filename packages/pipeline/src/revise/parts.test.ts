/** The pieces of a revision in isolation: balance operations, merging replies, targets, keyword reading. */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { REVISION_BALANCE } from "@gen/spec";
import { applyBalanceOps, biasBalance, biasFor, carriedBias, combineBias, softenBias } from "./balance";
import { guardMerge, mergeReply, mergeTargets, propagateRenames, targetsFor, TEXT_FIELDS } from "./edit";
import { keywordTriage } from "./triage";
import { sectionsOf } from "./run";

const ember = FIXTURES.side_emberwake!;
const fox = FIXTURES.top_lanternfox!;

describe("balance operations", () => {
  it("moves the difficulty setting, tiers and region difficulty, clamped", () => {
    const { spec, notes } = applyBalanceOps(ember, [
      { target: "game", ref: "", direction: "easier", steps: 1 },
      { target: "enemy", ref: "rime_boar", direction: "harder", steps: 2 },
      { target: "region", ref: "Pinewood", direction: "easier", steps: 1 },
      { target: "boss", ref: "", direction: "easier", steps: 2 },
      { target: "enemy", ref: "no_such", direction: "easier", steps: 1 },
    ]);
    expect(spec.meta.difficulty).toBe("relaxed");
    const boar = spec.enemies.find((e) => e.id === "rime_boar")!;
    expect([boar.toughness, boar.power]).toEqual([5, 5]);
    expect(spec.regions.find((r) => r.id === "pinewood")!.difficulty).toBe(ember.regions.find((r) => r.id === "pinewood")!.difficulty - REVISION_BALANCE.regionStep);
    expect(spec.bosses[0]!.toughness).toBe(Math.max(1, ember.bosses[0]!.toughness - 2));
    expect(notes.length).toBe(4);
    // The input is not changed.
    expect(ember.meta.difficulty).toBe("standard");
    // Already at the end: nothing moves.
    expect(applyBalanceOps(spec, [{ target: "game", ref: "", direction: "easier", steps: 2 }]).notes).toEqual([]);
  });

  it("biases boss multipliers, keeps the bias in the bundle and carries it into the next version", () => {
    const bias = biasFor(fox, [{ target: "boss", ref: "the_unread", direction: "harder", steps: 1 }]);
    expect(bias).toEqual({ the_unread: { hp: REVISION_BALANCE.harder.hp, damage: REVISION_BALANCE.harder.damage } });
    const bal = biasBalance({ "the_unread.hp": 2, "marsh_slime.damage": 0.8 }, bias);
    expect(bal["the_unread.hp"]).toBeCloseTo(2.4, 3);
    expect(bal["the_unread.damage"]).toBeCloseTo(1.25, 3);
    expect(bal["marsh_slime.damage"]).toBe(0.8);
    expect(carriedBias(bal, fox)).toEqual(bias);
    // Easier then harder cancels out; more than two steps is capped.
    expect(combineBias(bias, biasFor(fox, [{ target: "boss", ref: "the_unread", direction: "easier", steps: 1 }]))).toEqual({ the_unread: { hp: 0.96, damage: 0.938 } });
    const lots = combineBias(combineBias(bias, bias), bias);
    expect(lots.the_unread!.hp).toBeCloseTo(REVISION_BALANCE.harder.hp ** 2, 3);
    // A harder bias the bot cannot beat backs off one step at a time.
    expect(softenBias(bias)).toEqual({});
    // Bounds hold whatever auto-balance found.
    expect(biasBalance({ "the_unread.hp": 5.9 }, combineBias(bias, bias))["the_unread.hp"]).toBe(REVISION_BALANCE.hp[1]);
    // A game op biases every boss; a region op the region's boss.
    expect(Object.keys(biasFor(fox, [{ target: "game", ref: "", direction: "easier", steps: 1 }]))).toEqual(["the_unread"]);
    expect(Object.keys(biasFor(fox, [{ target: "region", ref: "mill_cellars", direction: "easier", steps: 1 }]))).toEqual(["the_unread"]);
  });
});

describe("merging a revision reply", () => {
  it("merges entries by id, keeps fields outside the reply and what the reply leaves out", () => {
    const cur = { missions: [{ id: "a", title: "A", act: 1 }, { id: "b", title: "B", act: 2 }], intro: ["one", "two"], goal: "Win." };
    const out = mergeReply(cur, { missions: [{ id: "b", title: "Bee" }, { id: "c", title: "C" }], intro: [], goal: "Win now." });
    expect(out.missions).toEqual([{ id: "a", title: "A", act: 1 }, { id: "b", title: "Bee", act: 2 }, { id: "c", title: "C" }]);
    expect(out.intro).toEqual(["one", "two"]);
    expect(out.goal).toBe("Win now.");
  });

  it("lets a text-only reply change words, never structure", () => {
    const allowed = new Set(TEXT_FIELDS);
    const old = { id: "q", title: "Old", stages: [{ text: "Go", objective: { type: "reach", ref: "x", n: 0 } }], next: "" };
    const next = { id: "q", title: "New", stages: [{ text: "Go now", objective: { type: "kill", ref: "y", n: 3 } }, { text: "Extra" }], next: "other" };
    expect(guardMerge(old, next, allowed)).toEqual({ ...old, title: "New" });
    const same = { ...next, stages: [{ text: "Go now", objective: { type: "kill", ref: "y", n: 3 } }] };
    expect(guardMerge(old, same, allowed)).toEqual({ ...old, title: "New", stages: [{ text: "Go now", objective: old.stages[0]!.objective }] });
    // New entries and empty text are ignored.
    expect(mergeReply({ npcs: [{ id: "a", name: "A" }] }, { npcs: [{ id: "a", name: "" }, { id: "b", name: "B" }] }, allowed)).toEqual({ npcs: [{ id: "a", name: "A" }] });
  });

  it("renames a thing everywhere its name appears, but never in ids", () => {
    const before = sectionsOf(ember);
    const after = structuredClone(before);
    after.skeleton.npcs[0]!.name = "Granny Wren";
    propagateRenames(before, after);
    const text = JSON.stringify(after);
    expect(text).not.toMatch(/Old Tamsin/);
    expect(after.skeleton.npcs[0]!.id).toBe("old_tamsin");
  });
});

describe("what a request touches", () => {
  it("maps areas to sections, guarding text-only requests", () => {
    const t = targetsFor(["text"], { open: undefined, rename: false });
    expect(t.find((x) => x.section === "tables")!.allow).toEqual(expect.arrayContaining(["goal", "intro", "desc"]));
    expect(t.find((x) => x.section === "skeleton")).toMatchObject({ keys: ["quests"], allow: expect.arrayContaining(["title"]) });
    const m = targetsFor(["text", "missions"], { open: undefined, rename: false });
    expect(m.find((x) => x.section === "skeleton" && x.keys.includes("quests"))!.allow).toBeUndefined();
    // A look edit and a text edit of the same entries may change both kinds of fields.
    const both = mergeTargets([{ section: "skeleton", keys: ["npcs"], allow: ["name"] }, { section: "skeleton", keys: ["npcs"], allow: ["lookTags"] }]);
    expect(both).toEqual([{ section: "skeleton", keys: ["npcs"], allow: ["lookTags", "name"] }]);
    expect(targetsFor(["balance"], { open: undefined, rename: false })).toEqual([]);
  });

  it("reads a request by keywords when the reading call fails", () => {
    expect(keywordTriage(fox, "Make The Unread much easier")).toMatchObject({ areas: ["balance"], balance: [{ target: "boss", ref: "the_unread", direction: "easier", steps: 2 }] });
    expect(keywordTriage(fox, "The game is too hard")).toMatchObject({ areas: ["balance"], balance: [{ target: "game", direction: "easier", steps: 1 }] });
    expect(keywordTriage(fox, "Rename Fen to Bram")).toMatchObject({ areas: ["text"], rename: true });
    expect(keywordTriage(fox, "Add a voice acted intro").supported).toBe(false);
    expect(keywordTriage(fox, "Add a new enemy to the marsh road").areas).toEqual(["enemies"]);
  });

  it.each([
    ["The final boss is too hard", { areas: ["balance"], balance: [{ target: "boss", direction: "easier", steps: 1 }] }],
    ["Make the whole game much harder", { areas: ["balance"], balance: [{ target: "game", direction: "harder", steps: 2 }] }],
    ["Make the marsh slime weaker", { areas: ["balance"], balance: [{ target: "enemy", ref: "marsh_slime", direction: "easier" }] }],
    ["Rename Fen to Bram", { areas: ["text"], rename: true, renames: [["Fen", "Bram"]], renameOnly: true }],
    ["Change the colours of the marsh to something darker", { areas: ["look"] }],
    ["Give the hero a red cloak and new music", { areas: ["look"] }],
    ["Add a new side quest to deliver bread", { areas: ["missions"], adds: true }],
    ["Make the second mission have fewer steps", { areas: ["missions"] }],
  ] as const)("keyword reading: %s", (request, want) => {
    expect(keywordTriage(fox, request)).toMatchObject(want as never);
  });

  it.each(["Add online leaderboards", "Make the crates use real physics", "Add a level editor", "Turn it into a card game"])("refuses plainly what the sections cannot express: %s", (request) => {
    const t = keywordTriage(fox, request);
    expect(t.supported).toBe(false);
    expect(t.reason).toMatch(/can't/);
    expect(t.suggestions.length).toBeGreaterThan(0);
  });
});
