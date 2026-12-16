/**
 * Round C, #50, the two kinds a rule can read from the final game alone: a person or place named in an instruction
 * that is in the game under no name (`absent`), and a choice whose promised result no rule can pay because the choice
 * and the rule use two names for one flag (`dead`). Stored games only.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { mechanicPromiseHits } from "./mechanics";

const here = dirname(fileURLToPath(import.meta.url));
const study = (date: string, slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(join(here, "..", "..", "..", "docs", "study", date, "data", slug, "bundle.json"), "utf8")).spec);
const smoke = (dir: string, start: string): GameSpec => {
  const d = join(here, "..", "..", "pipeline", "smoke-results", dir);
  const f = readdirSync(d).find((x) => x.startsWith(start) && x.endsWith(".json") && !x.startsWith("intake_"))!;
  return parseSpec(JSON.parse(readFileSync(join(d, f), "utf8")).spec);
};
const of = (s: GameSpec, kind: string) => mechanicPromiseHits(s).filter((h) => h.kind === kind);

describe("a name the game does not hold", () => {
  it("flags the camel that was cut and the shops and places of rooms that were cut", () => {
    expect(of(study("2026-12-16", "oasis-keepers"), "absent").map((h) => [h.claim, h.sentence, h.certain])).toEqual([["Tub", "Tub the camel will follow one anywhere.", true]]);
    const boat = of(smoke("reliability-a", "a_paper_boat_saves"), "absent");
    // Every sentence naming the cut tower, stacks and shopkeeper, not only the ones shaped as an instruction.
    expect([...new Set(boat.map((h) => h.claim))].sort()).toEqual(["Drowned Stacks", "Map Tower", "Old Quill"]);
    expect(boat.map((h) => h.sentence)).toEqual(expect.arrayContaining(["Opens the way to Map Tower.", "Use it to reach the high ledges in Map Tower.", "Use it in Drowned Stacks."]));
    expect(boat.every((h) => h.certain)).toBe(true);
    expect(of(smoke("savant-a", "a_dungeon_crawler"), "absent").map((h) => h.sentence)).toEqual(["Buy it from Pell.", "Buy it from Pell."]);
  });

  it("a sentence that names its source is replaced by the true source when the game has one", () => {
    const h = of(smoke("regional-check", "a_metroidvania_lite"), "absent");
    expect(h.map((x) => x.sentence)).toEqual(["Buy it from Pip for Brass Cogs.", "Buy it from Pip for Brass Cogs."]);
    expect(h.some((x) => !!x.replace)).toBe(true);
  });

  it("the world's story about someone unseen is a warning, not certain", () => {
    const h = of(smoke("flesh-b", "a_neon_city"), "absent");
    expect(h.map((x) => [x.claim, x.certain])).toEqual([["Corp", false]]);
  });

  it("is quiet on the four fixtures and on ordinary sentences that start with a capital", () => {
    for (const f of [...Object.values(FIXTURES), ...Object.values(OPEN_FIXTURES)]) expect(of(parseSpec(f), "absent")).toEqual([]);
    const s = parseSpec(FIXTURES.top_lanternfox!);
    const npc = s.npcs[0]!;
    s.items[0]!.desc = `Take less damage from every hit. Bring it to ${npc.name}. Buy more from ${npc.name.split(" ")[0]}'s stall.`;
    expect(of(s, "absent")).toEqual([]);
  });
});

describe("a choice whose promised result nothing pays", () => {
  it("flags the reply's promise in The Sunken Library and the label and reply of two stored games", () => {
    const lib = of(study("2026-12-16", "sunken-library"), "dead");
    expect(lib.map((h) => [h.sentence, h.certain])).toEqual([["In the fight with the Great Blot, I will heal you once.", true]]);
    expect(lib[0]!.why).toMatch(/chose_forgive_corvin.*waits for chose_forgive,/);
    const isle = of(smoke("flesh-c", "a_survival_game_on_a_frozen_island"), "dead");
    expect(isle.map((h) => h.clause?.trim() ?? h.sentence)).toEqual(["(she heals you in the Vault)", "Then I will heal you in the Vault."]);
  });

  it("is quiet when the rule reads the flag the choice sets, and on the four fixtures", () => {
    const s = study("2026-12-16", "sunken-library");
    for (const r of s.rules) for (const c of r.if ?? []) if ((c as { ref?: string }).ref === "chose_forgive") (c as { ref?: string }).ref = "chose_forgive_corvin";
    expect(of(parseSpec(s), "dead")).toEqual([]);
    for (const f of [...Object.values(FIXTURES), ...Object.values(OPEN_FIXTURES)]) expect(of(parseSpec(f), "dead")).toEqual([]);
  });
});
