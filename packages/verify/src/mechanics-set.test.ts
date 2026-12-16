/**
 * Round C, #50: an item whose text promises a reward for collecting a set of it, in a game where nothing reads
 * the item (the quest that counted it was cut; the chests and the text stayed). The bundles are the published
 * ones under docs/study/2026-12-16/data/.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { mechanicPromiseHits } from "./mechanics";

const data = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "docs", "study", "2026-12-16", "data");
const bundle = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(join(data, slug, "bundle.json"), "utf8")).spec);
const sets = (s: GameSpec) => mechanicPromiseHits(s).filter((h) => /promises a reward for collecting/.test(h.why));

describe("a reward promised for a set of an item nothing reads", () => {
  it("flags the Recipe Card of Kitchen Titans and the Sun Shard of Oasis Keepers, certain", () => {
    expect(sets(bundle("kitchen-titans")).map((h) => [h.sentence, h.certain])).toEqual([["Find all 3, one per arena, and Odd trades the set for a heart.", true]]);
    expect(sets(bundle("oasis-keepers")).map((h) => [h.sentence, h.certain])).toEqual([["Collect all 5 Sun Shards to earn an extra heart from Tilla.", true]]);
  });

  it("is quiet once a quest counts the item, on a plain description, in open worlds and on every fixture", () => {
    const s = bundle("oasis-keepers");
    const shard = s.items.find((i) => /Sun Shard/.test(i.name))!;
    const counted = structuredClone(s);
    counted.quests[0]!.stages.unshift({ ...structuredClone(counted.quests[0]!.stages[0]!), text: "Collect 5 Sun Shards", objective: { type: "collect", ref: shard.id, to: "", n: 5 } });
    expect(sets(counted)).toEqual([]);
    const plain = structuredClone(s);
    plain.items.find((i) => i.id === shard.id)!.desc = "A shard of sun glass. Find it in chests in the oasis.";
    expect(sets(plain)).toEqual([]);
    for (const f of [...Object.values(FIXTURES), ...Object.values(OPEN_FIXTURES)]) expect(sets(parseSpec(f))).toEqual([]);
  });
});

/** The independent reading of the certain hits (2026-12-16) found three gifts and one cook line called unkept that are kept. */
describe("gifts and cooking the reader found true", () => {
  const smoke = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "pipeline", "smoke-results");
  const find = (dir: string, start: string): GameSpec => {
    const f = readdirSync(join(smoke, dir)).find((x) => x.startsWith(start) && x.endsWith(".json") && !x.startsWith("intake_"))!;
    return parseSpec(JSON.parse(readFileSync(join(smoke, dir, f), "utf8")).spec);
  };
  const said = (s: GameSpec, kind: string, sentence: string) => mechanicPromiseHits(s).filter((h) => h.kind === kind && h.sentence.includes(sentence));

  it("a gift whose upgrade the same conversation grants is given (\"Take this Heart Charm.\", \"Take this Paper Patch.\")", () => {
    expect(said(find("reliability-b", "a_boss_rush_against_the_four_seasons"), "gift", "Take this Heart Charm")).toEqual([]);
    expect(said(find("regional-check", "a_paper_boat_saves_the_books"), "gift", "Take this Paper Patch")).toEqual([]);
  });

  it("a quest that ends on a talk with them pays its reward in that talk (\"Take this Heat Lantern.\")", () => {
    expect(said(find("open-f", "an_open_world_frozen_island"), "gift", "Take this Heat Lantern")).toEqual([]);
  });

  it("\"Cook it\" on a notebook page about raw food is not a certain claim about the page", () => {
    const h = said(find("feedback-d-openworlds", "make_minecraft"), "effect", "Cook it at a campfire");
    expect(h.every((x) => !x.certain)).toBe(true);
  });
});
