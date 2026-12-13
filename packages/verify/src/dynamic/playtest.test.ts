/**
 * The playtest stage's shop check (#18): prices against what the mid-skill bot
 * held before the first boss fight after reaching the shop.
 */
import { describe, expect, it } from "vitest";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { fixture } from "../testkit";
import type { Wallet } from "./bot";
import { playthrough, shopIssues } from "./playtest";
import { planHints } from "./shared";

const wallet = (marks: Wallet["marks"], peak: number): Wallet => ({ currency: "glim", peak, marks });

describe("shop prices against what the player held (#18)", () => {
  it("lowers the cheapest price to what was held before the first boss, even when enemies drop the currency", () => {
    const spec = fixture("top_lanternfox");
    // Glim drops from enemies (renewable), so the static check never looks at it.
    expect(spec.enemies.some((e) => e.drops.some((d) => d.item === "glim"))).toBe(true);
    const fen = spec.npcs.findIndex((n) => n.id === "baker_fen");
    spec.npcs[fen]!.shop = [{ item: "heart_bun", price: 30 }, { item: "flare_kit", price: 60 }];
    const w = wallet([
      { kind: "region", id: "lowmarsh", peak: 0 },
      { kind: "region", id: "marsh_road", peak: 0 },
      { kind: "region", id: "mill_cellars", peak: 9 },
      { kind: "boss", id: "the_unread", peak: 12 },
    ], 40);
    const issues = shopIssues(spec, w, { fix: true });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: "playtest.shop_unaffordable", severity: "warn", fixed: true, path: `npcs[${fen}].shop[0].price` });
    expect(issues[0]!.message).toMatch(/before the fight with the_unread/);
    expect(spec.npcs[fen]!.shop[0]!.price).toBe(12);
    expect(spec.npcs[fen]!.shop[1]!.price).toBe(60);
  });

  it("passes a shop whose cheapest item was affordable in time, and skips shops never reached", () => {
    const spec = fixture("top_lanternfox");
    const ok = wallet([{ kind: "region", id: "lowmarsh", peak: 0 }, { kind: "boss", id: "the_unread", peak: 5 }], 5);
    expect(shopIssues(spec, ok, { fix: true })).toEqual([]);
    expect(shopIssues(spec, wallet([{ kind: "region", id: "marsh_road", peak: 0 }], 0), { fix: true })).toEqual([]);
  });

  it("gives the player a start purse when nothing at all was held, and only warns without fix", () => {
    const empty = () => wallet([{ kind: "region", id: "lowmarsh", peak: 0 }, { kind: "boss", id: "the_unread", peak: 0 }], 0);
    const spec = fixture("top_lanternfox");
    const before = spec.player.items.find((i) => i.item === "glim")?.n ?? 0;
    expect(before).toBeLessThan(5);
    const issues = shopIssues(spec, empty(), { fix: true });
    expect(issues).toHaveLength(1);
    expect(issues[0]!.fixed).toBe(true);
    expect(issues[0]!.message).toMatch(/now starts with 5 glim/);
    // The price stays; the purse covers the cheapest item at the first visit.
    expect(spec.npcs.find((n) => n.id === "baker_fen")!.shop[0]!.price).toBe(5);
    expect(spec.player.items.find((i) => i.item === "glim")?.n).toBe(5);
    const plain = fixture("top_lanternfox");
    const warned = shopIssues(plain, empty(), { fix: false });
    expect(warned[0]!.fixed).toBeUndefined();
    expect(plain.player.items.find((i) => i.item === "glim")?.n ?? 0).toBe(before);
  });

  it("a real playthrough records the currency held at each region and boss fight", () => {
    const spec = runStatic(fixture("top_lanternfox")).spec;
    const world = buildWorld(spec, spec.meta.seed);
    const { bot, run } = playthrough(spec, world, { seed: spec.meta.seed, hints: planHints({ static: runStatic(spec) }) });
    expect(run.result.outcome).toBe("won");
    const w = bot.wallet;
    expect(w.currency).toBe("glim");
    expect(w.marks[0]).toMatchObject({ kind: "region", id: spec.start });
    expect(w.marks.some((m) => m.kind === "boss")).toBe(true);
    for (let i = 1; i < w.marks.length; i++) expect(w.marks[i]!.peak).toBeGreaterThanOrEqual(w.marks[i - 1]!.peak);
    expect(w.peak).toBeGreaterThan(0);
    // An inflated shop is brought down to what this run held.
    const priced = structuredClone(spec);
    priced.npcs.find((n) => n.id === "baker_fen")!.shop[0]!.price = 999;
    priced.npcs.find((n) => n.id === "baker_fen")!.shop[1]!.price = 999;
    const issues = shopIssues(priced, w, { fix: true });
    expect(issues.map((i) => i.code)).toEqual(["playtest.shop_unaffordable"]);
    expect(priced.npcs.find((n) => n.id === "baker_fen")!.shop[0]!.price).toBeLessThan(999);
  });
});
