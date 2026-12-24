import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { itemPlace, targetOf } from "./text";

const vale = (): GameSpec => parseSpec(OPEN_FIXTURES.open_sundered_vale!);
const bossDrops = (s: GameSpec, item: string) => {
  s.bosses.find((b) => b.id === "hollow_king")!.drops.push({ ...(s.enemies.find((e) => e.drops.length)!.drops[0]!), item });
  return s;
};

describe("where an open world's item is said to be", () => {
  it("is the home district when it is found there, not the sealed district whose boss also drops it", () => {
    const s = bossDrops(vale(), "fiber");
    expect(s.regions.some((r) => r.connections.some((c) => c.to === "ember_spire" && !!c.gate))).toBe(true);
    expect(itemPlace(s, "fiber")).toEqual({ place: "Greenhollow", region: "greenhollow" });
    expect(targetOf(s, { type: "collect", ref: "fiber", to: "", n: 6 }).place).toBe("Greenhollow");
  });

  it("is an open district before a sealed one when home has none", () => {
    const s = bossDrops(vale(), "coal");
    expect(itemPlace(s, "coal").region).toBe("stonebarrow");
    expect(itemPlace(vale(), "iron_ore").region).toBe("deepdelve");
  });

  it("is the boss's district when only the boss has it", () => {
    const s = vale();
    s.items.push({ ...structuredClone(s.items[0]!), id: "king_shard", name: "King Shard" });
    expect(itemPlace(bossDrops(s, "king_shard"), "king_shard").region).toBe("ember_spire");
  });

  it("a placed source still comes first, and a regional game reads as before", () => {
    const s = vale();
    const sold = s.npcs.flatMap((n) => n.shop.map((x) => ({ n, item: x.item })))[0];
    if (sold) expect(itemPlace(bossDrops(vale(), sold.item), sold.item).region).toBe(sold.n.region);
    const r = parseSpec(FIXTURES.top_lanternfox!);
    const boss = r.bosses[0]!;
    const dropper = r.enemies.find((e) => e.drops.length && r.regions.some((x) => x.enemies.some((m) => m.enemy === e.id) && x.boss !== boss.id));
    if (dropper) {
      const item = dropper.drops[0]!.item;
      const placed = r.regions.some((x) => x.beats.some((b) => b.ref === item)) || r.objects.some((o) => o.item === item) || r.npcs.some((n) => n.shop.some((x) => x.item === item));
      boss.drops.push({ ...dropper.drops[0]! });
      if (!placed && !r.dialogues.some((d) => JSON.stringify(d).includes(`"${item}"`))) expect(itemPlace(r, item).region).toBe(r.regions.find((x) => x.boss === boss.id)!.id);
    }
  });
});
