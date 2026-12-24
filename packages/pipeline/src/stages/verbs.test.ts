import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { askedVerbs, verbLines, verbsNotice, verbsPreference } from "./verbs";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const ROUNDS = `${ROOT}scripts/study/rounds/`;
const stored = readdirSync(ROUNDS, { recursive: true, encoding: "utf8" })
  .filter((f) => /^[a-z]\/\d\d-.*\.json$/.test(f))
  .map((f) => ({ slug: f.slice(5, -5), prompt: String((JSON.parse(readFileSync(ROUNDS + f, "utf8")) as { prompt?: string }).prompt ?? "") }))
  .filter((s) => s.prompt);
const promptOf = (slug: string) => stored.find((s) => s.slug === slug)!.prompt;
const game = (day: string, slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(`${ROOT}docs/study/${day}/bundles/${slug}.json`, "utf8")).spec);
const FIRE = promptOf("engine-nine");

describe("verbs the engine runs only in a simpler form (#321)", () => {
  it.each([
    ["Put out the burning houses in my village.", "fire"],
    ["I am a fireman in a small town.", "fire"],
    ["Pull the miners out of the shaft.", "rescue"],
    ["Free the trapped villagers.", "rescue"],
    ["Get to the exit before the bridge collapses.", "collapse"],
    ["Repair the broken lighthouse.", "repair"],
    ["Plant seeds and grow a garden.", "plant"],
    ["Go fishing with my grandfather.", "fish"],
    ["Win the summer boat race.", "race"],
    ["Tame wild horses on the plain.", "tame"],
  ])("%s", (prompt, id) => expect(askedVerbs(prompt)).toEqual([id]));

  it.each([
    "A wizard who throws fire at skeletons.",
    "Nobody puts out the fire; I never rescue people.",
    "Get out of the castle and save the kingdom.",
    "A race against time through a tomb.",
    "A fish swims through a reef.",
    "Explore a power plant at night.",
    "I fix my eyes on the horizon.",
    "Photograph lions on the savanna.",
  ])("nothing to say: %s", (prompt) => expect(askedVerbs(prompt)).toEqual([]));

  it("over the stored study prompts", () => {
    const hit = Object.fromEntries(stored.filter((s) => askedVerbs(s.prompt).length).map((s) => [s.slug, askedVerbs(s.prompt).join(" ")]));
    expect(hit).toEqual({
      "drowned-archive": "rescue", "engine-nine": "fire rescue collapse", "ice-shelf": "repair fish", "lagoon-cup": "race", "moon-rover": "repair",
      "oasis-keepers": "plant tame", "palm-castaway": "fish", "redline-canyon": "race", "sky-shepherd": "tame", "sunken-library": "rescue",
    });
  });
});

describe("what the sheet and the planner are told (#321)", () => {
  it("states each substitution before anything is spent", () => {
    expect(verbsNotice(FIRE, true)).toBe(
      "This engine makes some of what you ask for in a simpler form: a fire is a creature you fight or a thing you use once, and buildings do not burn; nobody is carried: someone you rescue walks or rides with you to a safe place; nothing falls down or sinks: that is a time limit.",
    );
    expect(verbsPreference(FIRE, true)).toContain("name only people who are in the cast");
    expect(verbsNotice("A fox in a forest.", true)).toBe("");
    expect(verbsPreference("A fox in a forest.")).toBe("");
  });
  it("says nothing of what an open world really has", () => {
    const p = "Tame a wolf, go fishing, plant crops and win the boat race.";
    expect(verbsNotice(p, true)).toBe("");
    expect(verbsNotice(p)).toContain("there is no fishing rod");
  });
});

describe("what the creator is told of the finished game (#321)", () => {
  it("names each verb no step holds, by the game and not by its words", () => {
    const s = game("2026-12-23", "engine-nine");
    const all = s.quests.map((q) => ({ ...q, stages: q.stages.map((x) => ({ ...x })) }));
    s.quests = all.map((q) => ({ ...q, stages: q.stages.filter((x) => x.objective.type !== "escort") }));
    expect(verbLines(FIRE, s)).toContain("You asked to rescue people. No step in this game has you find someone and save them.");
    s.quests = all.map((q) => ({ ...q, stages: q.stages.filter((x) => x.objective.type === "talk") }));
    expect(verbLines(FIRE, s)).toContain("You asked to put out fires. No step in this game has a fire to put out.");
  });
  it("finds the oasis game without planting or taming", () => {
    expect(verbLines(promptOf("oasis-keepers"), game("2026-12-16", "oasis-keepers"))).toHaveLength(2);
  });
  it("is silent for a prompt without such a verb, over every stored game", () => {
    for (const day of readdirSync(`${ROOT}docs/study`).filter((d) => existsSync(`${ROOT}docs/study/${d}/bundles`)))
      for (const s of stored.filter((x) => !askedVerbs(x.prompt).length && existsSync(`${ROOT}docs/study/${day}/bundles/${x.slug}.json`)))
        expect(verbLines(s.prompt, game(day, s.slug)), s.slug).toEqual([]);
  });
});
