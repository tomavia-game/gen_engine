import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { earlyKeys } from "@gen/verify";
import { settleKeySources } from "./keysource";

/** The survival reference game with Fog and Rye's shape: the mission hands out the key, and a chest holds one too. */
function strongbox(): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_sundered_vale!) as GameSpec;
  raw.quests.find((q) => q.id === "q5_sunkey")!.rewards.push({ do: "give_item", ref: "sunkey", n: 1, at: "", text: "" });
  raw.objects.push({ id: "old_strongbox", type: "chest", name: "Old Strongbox", region: "greenhollow", item: "sunkey" } as never);
  raw.npcs[0]!.shop.push({ item: "sunkey", price: 10 } as never);
  return parseSpec(raw);
}

describe("a story key's only source is the mission that gives it (issue #81)", () => {
  it("a chest holding it stays shut until that mission is done; a shop stops selling it", () => {
    const s = strongbox();
    expect(earlyKeys(s)).toMatchObject([{ item: "sunkey", quest: "q5_sunkey", objects: [s.objects.length - 1], shops: [s.npcs[0]!.id] }]);
    const fixes: string[] = [];
    settleKeySources(s, (m) => fixes.push(m));
    expect(s.objects[s.objects.length - 1]!.gate).toEqual({ kind: "quest", ref: "q5_sunkey", n: 1 });
    expect(s.npcs[0]!.shop.some((x) => x.item === "sunkey")).toBe(false);
    expect(earlyKeys(s)).toEqual([]);
    expect(fixes.join(" ")).toMatch(/old_strongbox: held sunkey before mission q5_sunkey hands it out/);
  });

  it("the reference games have no early key", () => {
    for (const f of Object.values(OPEN_FIXTURES)) expect(earlyKeys(parseSpec(structuredClone(f)))).toEqual([]);
  });
});
