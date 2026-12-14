/**
 * Study issue #86: shop prices against what the difficulty's profile earned. The old check (`shopIssues`, the
 * playtest stage's) looks at each shop's cheapest good only, so a 60-penny sword beside a 3-penny flask in a game
 * that pays about 11, or a key the way needs priced above the purse, passed silently.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type Difficulty, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../../pipeline";
import type { Wallet } from "../bot";
import { shopIssues } from "../playtest";
import { namedGoods, shopPriceIssues } from "./shops";

const ALL: Difficulty[] = ["relaxed", "standard", "tough"];

/** Lanternfox with the cellar key sold by the baker instead of given by the hermit: the way needs a shop good. */
function keyInShop(price: number): GameSpec {
  const s = parseSpec(structuredClone(FIXTURES.top_lanternfox));
  for (const d of s.dialogues) for (const n of d.nodes) n.do = n.do.filter((a) => !(a.do === "give_item" && a.ref === "cellar_key"));
  s.npcs.find((n) => n.id === "baker_fen")!.shop.push({ item: "cellar_key", price });
  return s;
}
const fen = (s: GameSpec) => s.npcs.find((n) => n.id === "baker_fen")!;

/** The wallet of a run that reached the baker with 10 glim, needed the key there, and took in 12 by the boss. */
const keyWallet = (held = 10): Wallet => ({
  currency: "glim", peak: 12, earned: 12, marks: [
    { kind: "region", id: "lowmarsh", peak: 0, earned: 0 },
    { kind: "region", id: "marsh_road", peak: held, earned: held },
    { kind: "want", id: "cellar_key", npc: "baker_fen", price: 11, peak: held, earned: held, held, seconds: 88 },
    { kind: "region", id: "mill_cellars", peak: 11, earned: 12 },
    { kind: "boss", id: "the_unread", peak: 11, earned: 12 },
  ],
});

const drowned = () => parseSpec(JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-14/bundles/drowned-archive.json", import.meta.url), "utf8")).spec);
/** The newcomer's wallet on The Drowned Archive as its whole playthrough held it (relaxed, the bundle's seed). */
const drownedWallet: Wallet = {
  currency: "copper_pennies", peak: 9, earned: 9, marks: [
    { kind: "region", id: "quillby_town", peak: 1, earned: 1 }, { kind: "region", id: "upper_stacks", peak: 1, earned: 1 },
    { kind: "region", id: "drowned_stacks", peak: 2, earned: 2 }, { kind: "region", id: "ink_vault", peak: 5, earned: 5 },
    { kind: "boss", id: "ink_warden", peak: 5, earned: 5 },
  ],
};

describe("a shop good the way needs (#86)", () => {
  it("was missed by the cheapest-item check", () => {
    const s = keyInShop(11);
    expect(shopIssues(s, keyWallet(), { fix: true })).toEqual([]);
  });

  it.each([["relaxed", 7], ["standard", 8], ["tough", 10]] as const)("is an error when it costs more than the profile held, lowered to the %s share (%i)", (difficulty, price) => {
    const s = keyInShop(11);
    const out = shopPriceIssues(s, keyWallet(), { difficulty, who: "test", fix: true, won: true });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ code: "human.shop_unaffordable", severity: "error", fixed: true, path: "npcs[1].shop[2].price" });
    expect(fen(s).shop[2]!.price).toBe(price);
    // The rest of the catalogue is left alone.
    expect(fen(s).shop.slice(0, 2).map((e) => e.price)).toEqual([5, 20]);
  });

  it("only just affordable is tight for relaxed and standard and fine for tough", () => {
    const tight = ALL.map((difficulty) => shopPriceIssues(keyInShop(10), keyWallet(), { difficulty, who: "test", fix: false, won: true }).map((i) => `${i.code}:${i.severity}`));
    expect(tight).toEqual([["human.shop_tight:warn"], ["human.shop_tight:warn"], []]);
  });

  it("gives a start purse when nothing was held", () => {
    const s = keyInShop(11);
    const out = shopPriceIssues(s, keyWallet(0), { difficulty: "standard", who: "test", fix: true, won: true });
    expect(out[0]).toMatchObject({ code: "human.shop_unaffordable", fixed: true });
    expect(s.player.items.find((i) => i.item === "glim")?.n).toBe(11);
  });

  it("found in verification: the profile's run needs the key, the price is lowered in the spec verify returns", async () => {
    for (const [difficulty, price] of [["standard", 8], ["tough", 10]] as const) {
      const s = keyInShop(11);
      s.meta.difficulty = difficulty;
      const { report, spec } = await verify(s);
      const found = report.issues.filter((i) => i.code === "human.shop_unaffordable");
      expect(found, report.issues.filter((i) => i.severity === "error").map((i) => `${i.code}: ${i.message}`).join("\n")).toHaveLength(1);
      expect(found[0]).toMatchObject({ severity: "error", fixed: true });
      expect(fen(spec).shop.find((e) => e.item === "cellar_key")!.price).toBe(price);
      expect(report.issues.some((i) => i.code === "playtest.shop_unaffordable")).toBe(false);
    }
  }, 120_000);
});

describe("a shop good the brief names (#86, The Drowned Archive's Steel Quill)", () => {
  it("is found by name in the brief", () => {
    expect([...namedGoods(drowned())].sort()).toEqual(["lantern_oil", "steel_quill"]);
  });

  it("was missed by the cheapest-item check", () => {
    expect(shopIssues(drowned(), drownedWallet, { fix: true })).toEqual([]);
  });

  it.each([["relaxed", 3], ["standard", 4], ["tough", 5]] as const)("is priced at the %s share of what the profile took in before the boss (%i)", (difficulty, price) => {
    const s = drowned();
    const out = shopPriceIssues(s, drownedWallet, { difficulty, who: "test", fix: true, won: true });
    expect(out.map((i) => `${i.code}:${i.path}`)).toEqual(["human.shop_named:npcs[1].shop[1].price"]);
    expect(out[0]).toMatchObject({ severity: "warn", fixed: true });
    const tobb = s.npcs.find((n) => n.id === "tobb")!.shop;
    expect(tobb).toEqual([{ item: "lantern_oil", price: 3 }, { item: "steel_quill", price }]);
  });

  it("is not judged on a playthrough that was not won", () => {
    expect(shopPriceIssues(drowned(), drownedWallet, { difficulty: "standard", who: "test", fix: true, won: false })).toEqual([]);
  });

  it("found in verification of the study bundle (relaxed)", async () => {
    const s = drowned();
    s.meta.difficulty = "relaxed";
    const { report, spec } = await verify(s);
    const named = report.issues.filter((i) => i.code === "human.shop_named");
    expect(named.map((i) => i.path)).toEqual(["npcs[1].shop[1].price"]);
    const quill = spec.npcs.find((n) => n.id === "tobb")!.shop.find((e) => e.item === "steel_quill")!.price;
    expect(quill).toBeGreaterThanOrEqual(1);
    expect(quill).toBeLessThan(10);
  }, 120_000);
});

describe("money that buys nothing (#86, Woolwind)", () => {
  it("warns when the profile took in many times every shop's stock, and not otherwise", () => {
    const rich: Wallet = { currency: "glim", peak: 400, earned: 400, marks: [{ kind: "region", id: "lowmarsh", peak: 0, earned: 0 }] };
    const out = shopPriceIssues(parseSpec(structuredClone(FIXTURES.top_lanternfox)), rich, { difficulty: "standard", who: "test", fix: true, won: true });
    expect(out.map((i) => i.code)).toEqual(["human.shop_cheap"]);
    expect(out[0]!.fixed).toBeUndefined();
    expect(shopPriceIssues(parseSpec(structuredClone(FIXTURES.top_lanternfox)), { ...rich, earned: 60, peak: 60 }, { difficulty: "standard", who: "test", fix: true, won: true })).toEqual([]);
  });

  it("says nothing for a game without shops", () => {
    const s = parseSpec(structuredClone(FIXTURES.top_lanternfox));
    for (const n of s.npcs) n.shop = [];
    expect(shopPriceIssues(s, { currency: "glim", peak: 400, earned: 400, marks: [] }, { difficulty: "standard", who: "test", fix: true, won: true })).toEqual([]);
  });
});
