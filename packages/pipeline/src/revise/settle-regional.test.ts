import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameBundle, type GameSpec } from "@gen/spec";
import { choiceNodes, finalChoices } from "@gen/verify";
import { playFinalOption } from "@gen/verify/choice-play";
import { decompile } from "../compile/decompile";
import { afterTheDuel, ending } from "../compile/bosschoice.testkit";
import { build, type RepairResult } from "../stages/repair";
import type { confirmBalance } from "./confirm";
import { diffById } from "./confine";
import { cutGates, runRevisionDetailed } from "./run";
import { ENDING_MENDED, settleStored } from "./settle";
import { ART_PATH, reviseSetup, triageOut, type EditAnswer } from "./testkit";

const bundle = (f: string) => JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-23/bundles", `${f}.json`), "utf8")) as GameBundle;
const museum = bundle("museum-night");
const KEEP = "You chose to keep The Lantern Girl for your family.";
const GIVE = "You chose to give The Lantern Girl to Curator Ines.";
const KEEP_ENDS = 'Choosing "Keep The Lantern Girl for my family" now ends the game with its own closing line.';
const STEP = 'The quest "Steal back The Lantern Girl" has a changed step: Talk to Curator Ines in the Glass Roof and choose.';

async function rename(b: GameBundle, from: string, to: string, confirm?: typeof confirmBalance) {
  const s = reviseSetup(b.spec, `Rename ${from} to ${to}`, triageOut({ areas: ["text"], rename: true, renameOnly: true, renames: [{ from, to }] }), {}, { balance: b.balance ?? {} });
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, ...(confirm ? { confirm } : {}) });
  expect(r.debug.path).toBe("direct");
  expect(s.models.calls.filter((c) => c !== "revise_triage")).toEqual([]);
  expect(r.output.outcome, r.output.reason).toBe("published");
  const stored = parseSpec(structuredClone(b.spec));
  const after = r.output.bundle!.spec;
  expect(r.output.bundle!.balance).toEqual(b.balance ?? {});
  expect([after.meta.gen, after.meta.sim, after.meta.seed]).toEqual([stored.meta.gen, stored.meta.sim, stored.meta.seed]);
  expect(cutGates(stored, after)).toEqual([]);
  return { ...r, stored, after, moved: diffById(stored, after).filter((d) => !ART_PATH.test(d.path)) };
}

const endings = (spec: GameSpec) => [0, 1].map((o) => playFinalOption(spec, finalChoices(spec)[0]!, o));

const placeOwl = (archetype: string, more: Record<string, unknown>[] = []): Record<string, EditAnswer> => ({
  revise_skeleton_fighters: () => ({ enemies: [{ id: "clockwork_owl", name: "Clockwork Owl", archetype, lookTags: "brass owl", toughness: 2, speed: 3, power: 2, aggression: 3, element: "none", flying: false, minion: "", drops: [] }, ...more] }),
  revise_encounters: (cur) => {
    const region = (cur.regions as { region: string; enemies: { enemy: string; weight: number }[] }[]).find((x) => x.region === "grand_galleries")!;
    return { regions: [{ ...region, enemies: [...region.enemies, { enemy: "clockwork_owl", weight: 2 }] }] };
  },
});
const passes = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]) => {
  const spec = build(run, sections).spec;
  return {
    spec, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: spec.quests.map((q) => q.id), regionsVisited: spec.regions.map((q) => q.id), bossFights: {} }], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: spec.regions.length },
  } as unknown as RepairResult;
};
const addOwl = async (edits: Record<string, EditAnswer>) => {
  const s = reviseSetup(museum.spec, "Add a clockwork owl enemy", triageOut({ areas: ["enemies"], adds: true }), edits, { balance: museum.balance });
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: passes });
  expect(r.debug.path).toBe("sections");
  return r;
};

describe("an edit of a stored regional game whose ending is broken", () => {
  it("museum-night: a rename publishes a game that Keep and Give both end, played by the bot, and the creator is told", async () => {
    expect(playFinalOption(parseSpec(museum.spec), finalChoices(parseSpec(museum.spec))[0]!, 0).mode).not.toBe("won");
    const r = await rename(museum, "Hollis", "Barnaby");
    expect(r.after.npcs.find((n) => n.id === "hollis")!.name).toBe("Barnaby");
    expect(endings(r.after)).toMatchObject([{ mode: "won", ending: KEEP }, { mode: "won", ending: GIVE }]);
    expect(r.output.changes.slice(0, 3)).toEqual([ENDING_MENDED, KEEP_ENDS, STEP]);
    expect(r.output.changes.slice(3).join(" ")).toContain("Barnaby");
    expect(r.debug.balance.confirm!.join(" ")).toContain("playthrough won");
    const mended = new Set((await settleStored(r.stored)).paths);
    expect(r.moved.filter((d) => !mended.has(d.path) && !(typeof d.before === "string" && d.before.includes("Hollis"))).map((d) => d.path)).toEqual([]);
  }, 600_000);

  it("ronin-bridge: the choice after the duel is offered and wins either way, with the published numbers", async () => {
    const r = await rename(bundle("ronin-bridge"), "Jiro", "Haru");
    expect([0, 1].map((index) => {
      const run = afterTheDuel(r.after);
      run.step({ type: "dialogue_choice", index });
      run.close();
      return ending(run.seen);
    })).toEqual(["You spared Kuroda. He will guard Kaede Village again.", "Kuroda falls. The village is free, but it will grieve for its old guard."]);
    expect(r.output.changes.slice(0, 2)).toEqual([ENDING_MENDED, 'The player is now asked to choose: "Spare Kuroda and send him to guard Kaede Village" or "Defeat Kuroda for good".']);
  }, 600_000);

  it("ramen-run: the recipe is asked for before the critic", async () => {
    const r = await rename(bundle("ramen-run"), "Mabel", "Dora");
    expect(choiceNodes(r.after)).toEqual({ offered: ["grandpa_taro_talk.choose"], unopened: [] });
    expect(r.output.changes.slice(0, 2)).toEqual([ENDING_MENDED, 'The player is now asked to choose: "Cook Taro\'s old recipe" or "Cook your own new recipe".']);
  }, 600_000);

  it("the lines use the new name of a thing the same edit renamed", async () => {
    const r = await rename(museum, "The Lantern Girl", "The Moon Girl", async () => ({ won: true, note: "stub" }));
    expect(r.output.changes).toContain(KEEP_ENDS.replace("The Lantern Girl", "The Moon Girl"));
    expect(r.output.changes).toContain(STEP.replace("The Lantern Girl", "The Moon Girl"));
  }, 240_000);

  it("a mended game the bot cannot finish: the edit is made on the game as stored, and no line speaks of a repair", async () => {
    const r = await rename(museum, "Hollis", "Barnaby", async () => ({ won: false, note: "stub" }));
    expect(r.moved.every((d) => typeof d.before === "string" && d.before.includes("Hollis"))).toBe(true);
    expect(r.output.changes).not.toContain(ENDING_MENDED);
    expect(r.debug.notes.join(" ")).toContain("edited as stored");
  }, 240_000);

  it("a difficulty edit is verified on the mended game and no number ends above the published one", async () => {
    const guard = museum.spec.enemies.find((e) => e.id === "night_guard")!;
    const s = reviseSetup(museum.spec, "Make the guards easier", triageOut({ areas: ["balance"], balance: [{ target: "enemy", ref: guard.id, direction: "easier", amount: "a_little" }] }), {}, { balance: museum.balance });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    expect(r.output.outcome, r.output.reason).toBe("published");
    expect(r.output.changes).toContain(ENDING_MENDED);
    expect(endings(r.output.bundle!.spec)).toMatchObject([{ mode: "won", ending: KEEP }, { mode: "won", ending: GIVE }]);
    const now = r.output.bundle!.balance ?? {};
    for (const k of new Set([...Object.keys(now), ...Object.keys(museum.balance)])) expect(now[k] ?? 1, k).toBeLessThanOrEqual(museum.balance[k] ?? 1);
  }, 600_000);

  it("the section path starts from the mended game too", async () => {
    const r = await addOwl(placeOwl("guard"));
    expect(r.output.outcome, `${r.output.reason} ${JSON.stringify(r.debug.outside)}`).toBe("published");
    expect(r.output.changes.slice(0, 3)).toEqual([ENDING_MENDED, KEEP_ENDS, STEP]);
    expect(r.output.changes.join(" ")).toContain("Added an enemy: the Clockwork Owl.");
    expect(r.output.bundle!.spec.regions.find((x) => x.id === "grand_galleries")!.enemies.map((e) => e.enemy)).toEqual(["night_guard", "clockwork_owl"]);
    expect(endings(r.output.bundle!.spec)).toMatchObject([{ mode: "won", ending: KEEP }, { mode: "won", ending: GIVE }]);
    for (const [k, v] of Object.entries(r.output.bundle!.balance ?? {})) expect(v, k).toBeLessThanOrEqual(museum.balance[k] ?? 1);
  }, 240_000);

  it("a creature that fights is not added to a game that promises no fighting, and the creator reads why", async () => {
    const r = await addOwl(placeOwl("charger"));
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.reason).toBe("We did not add the Clockwork Owl: your game promises no fighting, and it could hurt the player. Nothing was changed.");
    expect(r.output.suggestions).toEqual(["Ask for someone to talk to instead."]);
    expect(r.output.uncounted).toBe(true);
  }, 240_000);

  it("what else the edit changed is published, and the creature left out is named as not done", async () => {
    const guard = decompile(parseSpec(museum.spec)).skeleton.enemies.find((e) => e.id === "night_guard")!;
    const r = await addOwl(placeOwl("charger", [{ ...guard, toughness: 1, speed: 1 }]));
    expect(r.output.outcome, `${r.output.reason} ${JSON.stringify(r.debug.outside)}`).toBe("published");
    expect(r.output.changes).toContain("Not done: add the Clockwork Owl: your game promises no fighting, and it could hurt the player.");
    expect(r.output.changes.join(" ")).not.toContain("Added an enemy");
    expect(r.output.bundle!.spec.enemies.some((e) => e.name === "Clockwork Owl")).toBe(false);
  }, 240_000);
});

describe("an edit of a sound stored regional game", () => {
  it("changes the name asked for and nothing else", async () => {
    const sound = JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/hotel-heron.json"), "utf8")) as GameBundle;
    const name = sound.spec.npcs[0]!.name;
    const r = await rename(sound, name, "Barnaby");
    expect((await settleStored(r.stored)).spec).toBe(r.stored);
    expect(r.moved.length).toBeGreaterThan(0);
    expect(r.moved.filter((d) => !(typeof d.before === "string" && d.before.includes(name)))).toEqual([]);
    expect(r.output.changes).not.toContain(ENDING_MENDED);
    expect(r.debug.notes.join(" ")).not.toContain("settled");
  }, 600_000);
});
