/**
 * Round C, #50: an item whose text promises a reward for collecting a set of it, in a game where nothing reads
 * the item (the quest that counted it was cut; the chests and the text stayed). The bundles are the published
 * ones under docs/study/2026-12-16/data/.
 */
import { readFileSync } from "node:fs";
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
