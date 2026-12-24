import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseSpec, type GameBundle, type GameSpec, type VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { choiceNodes, finalChoices } from "@gen/verify";
import { playFinalOption } from "@gen/verify/choice-play";
import { runVerify } from "./adapters/verify";
import { afterTheDuel, ending } from "./compile/bosschoice.testkit";
import { broughtForward, reverify, type ReverifyResult } from "./rebalance";
import { settleStored } from "./revise/settle";
import { blocking } from "./stages/fixes";
import { bossChoiceFix, CHOICE_NOT_SHOWN, fateFix, settleStoredRegional } from "./stages/repair";

const ROOT = path.join(__dirname, "../../..");
const MUSEUM = "docs/study/2026-12-23/bundles/museum-night.json";
const RONIN = "docs/study/2026-12-23/bundles/ronin-bridge.json";
const RAMEN = "docs/study/2026-12-23/bundles/ramen-run.json";
const bundleOf = (file: string) => JSON.parse(readFileSync(path.join(ROOT, file), "utf8")) as GameBundle;

function storedGames(): Map<string, { spec: GameSpec; names: string[] }> {
  const games = new Map<string, { spec: GameSpec; names: string[] }>();
  const files = globSync(["docs/study/*/bundles/*.json", "docs/study/*/data/*/bundle.json", "packages/pipeline/smoke-results/**/*.json"], { cwd: ROOT }).sort();
  for (const file of files) {
    const j = JSON.parse(readFileSync(path.join(ROOT, file), "utf8")) as { spec?: GameSpec; bundle?: { spec?: GameSpec } };
    const spec = j.spec ?? j.bundle?.spec;
    if (!spec?.meta) continue;
    const key = JSON.stringify(spec);
    const known = games.get(key);
    if (known) known.names.push(file);
    else games.set(key, { spec, names: [file] });
  }
  return games;
}

const allFindings = (spec: GameSpec): VerifyReport => ({
  ok: false, playtests: [], balance: {}, ms: 0,
  issues: [{ code: "choice.option_no_end", severity: "error", path: "", message: "" }],
  checklist: spec.brief.checklist.map((c) => ({ id: c.id, pass: false, note: "" })),
});

async function proved(file: string): Promise<{ before: GameBundle; out: ReverifyResult; spec: GameSpec }> {
  const before = bundleOf(file);
  const bytes = JSON.stringify(before);
  const fetched = vi.fn(() => { throw new Error("a re-verification makes no network call"); });
  vi.stubGlobal("fetch", fetched);
  const out = await reverify(before, {});
  expect(out.ok, out.notes.join(" | ")).toBe(true);
  expect(fetched).not.toHaveBeenCalled();
  expect(JSON.stringify(before)).toBe(bytes);
  expect(out.repairsNotKept).toBeUndefined();
  expect(out.conditions).toBeUndefined();
  const spec = out.bundle!.spec;
  expect(spec.meta).toEqual(before.spec.meta);
  expect(out.bundle!.assets).toBe(before.assets);
  for (const k of new Set([...Object.keys(before.balance ?? {}), ...Object.keys(out.bundle!.balance ?? {})])) {
    expect(out.bundle!.balance?.[k] ?? 1, k).toBeLessThanOrEqual(before.balance?.[k] ?? 1);
  }
  expect(blocking((await runVerify(structuredClone(spec), { staticOnly: true })).report)).toEqual([]);
  return { before, out, spec };
}

afterEach(() => vi.unstubAllGlobals());

describe("a republish check mends the endings of a stored regional game", () => {
  it("museum-night (The Lantern Girl): passes, and Keep and Give each win with their own text (#306)", async () => {
    const { out, spec } = await proved(MUSEUM);
    const choice = finalChoices(spec)[0]!;
    expect(playFinalOption(spec, choice, 0)).toMatchObject({ mode: "won", ending: "You chose to keep The Lantern Girl for your family." });
    expect(playFinalOption(spec, choice, 1)).toMatchObject({ mode: "won", ending: "You chose to give The Lantern Girl to Curator Ines." });
    expect(out.repaired).toEqual([
      'Choosing "Keep The Lantern Girl for my family" now ends the game with its own closing line.',
      'The quest "Steal back The Lantern Girl" has a changed step: Talk to Curator Ines in the Glass Roof and choose.',
    ]);
  }, 600_000);

  it("ronin-bridge (Red Maple Pass): passes, and the choice after Kuroda falls wins with its own text either way (#315)", async () => {
    const { before, out, spec } = await proved(RONIN);
    const endings = [0, 1].map((index) => {
      const run = afterTheDuel(spec);
      expect(run.g.state.dialogue?.id).toBe("kuroda_fate");
      run.step({ type: "dialogue_choice", index });
      run.close();
      expect(run.g.state.mode).toBe("won");
      return ending(run.seen);
    });
    expect(endings).toEqual(["You spared Kuroda. He will guard Kaede Village again.", "Kuroda falls. The village is free, but it will grieve for its old guard."]);
    expect(out.repaired).toEqual([
      'The player is now asked to choose: "Spare Kuroda and send him to guard Kaede Village" or "Defeat Kuroda for good".',
      'The quest "Free the Three Bridges" now has 6 steps, one of them new: Choose what happens to Kuroda.',
      "Tomoe changed prices.",
    ]);
    const prices = (g: GameSpec) => g.npcs.find((n) => n.name === "Tomoe")!.shop!.map((x) => x.price);
    prices(spec).forEach((n, i) => expect(n).toBeLessThanOrEqual(prices(before.spec)[i]!));
  }, 600_000);

  it("ramen-run (Lantern Broth): passes, and Taro asks for the recipe before the critic, with an ending for each (#315)", async () => {
    const { out, spec } = await proved(RAMEN);
    expect(choiceNodes(spec)).toEqual({ offered: ["grandpa_taro_talk.choose"], unopened: [] });
    expect(spec.quests[0]!.stages.map((s) => s.objective.type)).toEqual(["talk", "deliver", "collect", "collect", "collect", "choice", "reach", "talk"]);
    expect(spec.rules.filter((r) => r.on === "quest_done").map((r) => [r.if[0]!.ref, r.do[0]!.text])).toEqual([
      ["chose_old_recipe", "You chose to cook Taro's old recipe."],
      ["chose_new_recipe", "You chose to cook your own new recipe."],
    ]);
    expect(out.repaired).toEqual([
      'The player is now asked to choose: "Cook Taro\'s old recipe" or "Cook your own new recipe".',
      'The quest "Cook for Madame Saffron" now has 8 steps, one of them new: Talk to Grandpa Taro in the Kettle Harbour and choose.',
      "Mabel changed prices.",
    ]);
  }, 600_000);

  it("leaves every other stored regional game byte for byte as it was, and is settled after one pass", async () => {
    const changed: string[] = [];
    let regional = 0;
    for (const { spec, names } of storedGames().values()) {
      if (spec.open) continue;
      regional++;
      const { base, forward } = await broughtForward(spec);
      expect(JSON.stringify(base), names[0]).toBe(JSON.stringify(spec));
      const parsed = parseSpec(structuredClone(spec));
      const edited = await settleStored(parsed);
      if (JSON.stringify(forward) === JSON.stringify(spec)) {
        expect(edited.spec, names[0]).toBe(parsed);
        continue;
      }
      expect(edited.spec, names[0]).toEqual(forward);
      changed.push(...names);
      expect((await broughtForward(forward)).forward, names[0]).toBe(forward);
    }
    expect(regional).toBeGreaterThan(50);
    expect(changed.filter((n) => !n.includes("/data/")).sort()).toEqual([MUSEUM, RAMEN, RONIN]);
  }, 600_000);

  it("never touches an open world, whatever its report says", () => {
    const open = [...[...storedGames().values()].map((g) => g.spec), ...Object.values(FIXTURES)].filter((s) => s.open);
    expect(open.length).toBeGreaterThan(20);
    for (const spec of open) expect(settleStoredRegional(spec, allFindings(spec)).spec).toBe(spec);
  });

  it("runs a mend only for the finding that owns it", () => {
    const none = (s: GameSpec): VerifyReport => ({ ...allFindings(s), issues: [], checklist: s.brief.checklist.map((c) => ({ id: c.id, pass: true, note: "" })) });
    for (const file of [MUSEUM, RAMEN, RONIN]) {
      const spec = parseSpec(bundleOf(file).spec);
      expect(settleStoredRegional(spec, none(spec)).spec, file).toBe(spec);
      expect(settleStoredRegional(spec, allFindings(spec)).spec, file).not.toBe(spec);
    }
    const unpromised = parseSpec(bundleOf(RONIN).spec);
    unpromised.brief.checklist = unpromised.brief.checklist.filter((c) => c.check !== CHOICE_NOT_SHOWN);
    expect(settleStoredRegional(unpromised, allFindings(unpromised)).spec).toBe(unpromised);
  });

  it("never mends a question with a right answer, or one whose kind is unclear", () => {
    const hotel = parseSpec(bundleOf("docs/study/2026-12-14/bundles/hotel-heron.json").spec);
    expect(finalChoices(hotel)[0]!.kind).toBe("test");
    expect(fateFix.apply(hotel).spec).toBe(hotel);
    const unclear = parseSpec(bundleOf(MUSEUM).spec);
    for (const d of unclear.dialogues) for (const n of d.nodes) for (const c of n.choices) c.do = c.do.filter((a) => a.ref !== "painting_choice_made");
    expect(finalChoices(unclear)[0]!.kind).toBe("unclear");
    expect(fateFix.apply(unclear).spec).toBe(unclear);
  });

  it("joins no flag in a game where no boss's choice is opened", () => {
    const s = parseSpec(bundleOf(RONIN).spec);
    s.dialogues.find((d) => d.id === "kuroda_fate")!.id = "kuroda_parley";
    expect(choiceNodes(s).offered).toEqual([]);
    expect(bossChoiceFix.apply(s)).toEqual({ spec: s, changes: [] });
  });
});
