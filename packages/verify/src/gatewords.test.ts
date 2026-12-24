import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { gateHits } from "./gatewords";
import { runStatic } from "./static";

const stored = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8")) as { spec: unknown }).spec);
const ramen = () => stored("docs/study/2026-12-23/bundles/ramen-run.json");
const say = (text: string, edit: (s: GameSpec) => void = () => {}) => {
  const s = ramen();
  for (const o of s.objects) if (o.type === "sign") o.text = text;
  for (const d of s.dialogues) for (const n of d.nodes) n.text = "Hello.";
  edit(s);
  return gateHits(s);
};

describe("a line that says a gate asks for what it does not ask for (#86, Lantern Broth)", () => {
  it("fails on the stored game: the sign and Mabel", () => {
    expect(gateHits(ramen())).toMatchObject([
      { kind: "gate", certain: true, path: "objects[1].text", sentence: "Lantern Square needs the Iron Stove and 5 Lantern Charms.", replace: "Lantern Square needs 5 Lantern Charms." },
      { kind: "gate", certain: true, path: "dialogues[1].nodes[0].text", sentence: "The Iron Stove costs 30 Coins and opens the festival gate.", clause: " and opens the festival gate" },
    ]);
    const told = runStatic(ramen()).issues.filter((i) => i.code === "text.promise_unkept" && /Iron Stove opens/.test(i.message));
    expect(told.map((i) => i.path)).toEqual(["objects[1].text", "dialogues[1].nodes[0].text"]);
  });

  it.each([
    "Buy the Iron Stove to open the Lantern Square Gate.",
    "Bring the Iron Stove to enter Lantern Square.",
    "The way to Lantern Square requires the Iron Stove.",
    "The Iron Stove unlocks the big harbour gate.",
    "Clover Farm needs the Iron Stove.",
  ])("reads %s", (line) => { expect(say(line)).toHaveLength(1); });

  it.each([
    "Lantern Square needs 5 Lantern Charms.",
    "Find 5 Lantern Charms to open the Lantern Square Gate.",
    "Lantern Square does not need the Iron Stove.",
    "Does Lantern Square need the Iron Stove?",
    "Buy the Iron Stove from Mabel, then go to Lantern Square.",
    "Grandpa Taro needs the Fresh Noodles.",
    "Clover Farm needs the Farm Eggs.",
  ])("leaves %s", (line) => { expect(say(line)).toEqual([]); });

  it("leaves an item that a gate elsewhere, a quest, a rule or a door the generator builds may ask for", () => {
    const line = "The Iron Stove opens the festival gate.";
    expect(say(line)).toHaveLength(1);
    expect(say(line, (s) => { s.objects.find((o) => o.id === "hen_egg_chest")!.gate = { kind: "key", ref: "iron_stove", n: 1 }; })).toEqual([]);
    expect(say(line, (s) => { s.quests[1]!.stages[1]!.objective.ref = "iron_stove"; })).toEqual([]);
    expect(say(line, (s) => { s.rules[0]!.on = "item_collected"; s.rules[0]!.ref = "iron_stove"; })).toEqual([]);
    expect(say(line, (s) => { s.regions[3]!.beats.push({ beat: "key_door", ref: "" }); })).toEqual([]);
  });

  it("says a way without a gate is open", () => {
    const hits = gateHits(stored("docs/study/2026-12-14/bundles/hotel-heron.json"));
    expect(hits.find((h) => h.sentence === "The Cold Cellar needs the Cellar Key, dear.")?.replace).toBe("The way to the Cold Cellar is open.");
  });

  it("finds nothing in the fixtures", () => {
    for (const s of Object.values(FIXTURES)) expect(gateHits(s)).toEqual([]);
  });
});
