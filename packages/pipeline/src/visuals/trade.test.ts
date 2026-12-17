/**
 * A person of the wrong trade (trade.ts): the round B study's cases, the near-synonym pairs that must stay quiet,
 * and how often the rule fires over the fixtures and every stored generated game (printed, for review).
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type Asset, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { libraryManifest } from "../testing/stateArt";
import { allNeeds, resolveAssetsOffline } from "../assets/offline";
import { cardHeroMismatch } from "../assets/cardhero";
import { baseCoverage, baseNeeds } from "./base";
import { isPersonSlot, lookTrade, tradeMismatch } from "./trade";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../../..");
const byId = new Map<string, Asset>(libraryManifest.assets.map((a) => [a.id, a]));
const asset = (id: string) => {
  const a = byId.get(id);
  if (!a) throw new Error(`library has no ${id}`);
  return a;
};

function study(game: string): { spec: GameSpec; assets: ResolvedAssets } {
  const b = JSON.parse(readFileSync(path.join(repo, "docs/study/2026-12-14-b/data", game, "bundle.json"), "utf8")) as { spec: unknown; assets: ResolvedAssets };
  return { spec: parseSpec(b.spec), assets: b.assets };
}
const needOf = (spec: GameSpec, key: string) => baseNeeds(spec).find((n) => n.key === key)!;

describe("a person of the wrong trade", () => {
  it("a cook for a librarian: the drowned archive's hero is poor by this rule alone", () => {
    const { spec, assets } = study("drowned-archive");
    expect(assets.slots.player!.asset).toBe("chr_chef");
    const n = needOf(spec, "player");
    expect(lookTrade(n.text)).toBe("librarian");
    expect(tradeMismatch("player", n.text, asset("chr_chef"))).toBe("a librarian drawn by Chef Hero");
    // Independently of the title card's rule, which also refuses it.
    expect(cardHeroMismatch(n.text, asset("chr_chef"))).toBeTruthy();
    const row = baseCoverage(spec, assets, libraryManifest).all.find((x) => x.slot === "player")!;
    // Since #273 the picker itself refuses another trade (assets/trade.ts): the report gives its verdict, a wrong kind.
    expect(row.how).toBe("wrong_kind");
    expect(row.why).toMatch(/^a librarian drawn by Chef Hero \(a chef\); /);
  });

  it("a scribe for a landlady is poor; cannery row's Ma Dolan asks for no trade, so the rule says nothing of her", () => {
    const { spec, assets } = study("cannery-row");
    const n = needOf(spec, "npc:ma_dolan");
    expect(assets.slots["npc:ma_dolan"]!.asset).toBe("npc_scribe_woman");
    // Her look is "stout older woman, black shawl, ...": a woman, no trade. The setting check already calls the
    // scribe the wrong kind (a fantasy figure in a 1930s city); this rule adds nothing.
    expect(lookTrade(n.text)).toBeUndefined();
    expect(tradeMismatch(n.key, n.text, asset("npc_scribe_woman"))).toBeUndefined();
    expect(baseCoverage(spec, assets, libraryManifest).all.find((x) => x.slot === "npc:ma_dolan")!.how).toBe("wrong_kind");
    // The same character written as a landlady is a scribe of the wrong trade.
    expect(tradeMismatch("npc:ma_dolan", "stout older landlady, black shawl, grey bun main quest giver", asset("npc_scribe_woman"))).toBe("a landlady drawn by Scribe Woman");
  });

  it("near trades stand for each other", () => {
    const guard = asset("npc_guard");
    expect(tradeMismatch("npc:a", "young soldier, red cape, spear", guard)).toBeUndefined();
    // The Town Guard's own tags say "soldier"; without that word the group still holds.
    expect(tradeMismatch("npc:a", "young soldier, red cape, spear", { ...guard, tags: guard.tags.filter((t) => t !== "soldier") })).toBeUndefined();
    expect(tradeMismatch("npc:b", "old sailor, knit cap, rope coil", asset("chr_m_dockworker"))).toBeUndefined();
    expect(tradeMismatch("npc:c", "young mage, starry robe", asset("npc_wizard_elder"))).toBeUndefined();
  });

  it("stays quiet when either side names no trade, or the slot is not a person", () => {
    const generic = libraryManifest.assets.find((a) => a.id === "npc_old_woman")!;
    expect(tradeMismatch("npc:x", "stout landlady, apron", generic)).toBeUndefined();
    expect(tradeMismatch("npc:x", "stout older woman, apron", asset("npc_scribe_woman"))).toBeUndefined();
    expect(tradeMismatch("enemy:x", "young librarian", asset("chr_chef"))).toBeUndefined();
    // "in a chef's coat": the phrase ends at "in"; a woman is asked for, not a chef.
    expect(lookTrade("young woman in a chef's coat")).toBeUndefined();
    expect(lookTrade("small shepherd child, cream wool cloak")).toBe("shepherd");
  });

  it("over the fixtures and every stored generated game: flags few person slots, none in the fixtures", () => {
    const games: [string, GameSpec][] = [...Object.entries(FIXTURES), ...stored(path.resolve(here, "../../smoke-results"))];
    let person = 0;
    const hits: string[] = [];
    for (const [name, spec] of games) {
      const r = resolveAssetsOffline(spec, libraryManifest, "");
      for (const n of allNeeds(spec).needs) {
        if (n.world || !isPersonSlot(n.key)) continue;
        const a = byId.get(r.slots[n.key]?.asset ?? "");
        if (!a) continue;
        person++;
        const why = tradeMismatch(n.key, n.text, a);
        if (why) hits.push(`${name} ${n.key}: ${why}`);
      }
    }
    expect(hits.filter((h) => Object.keys(FIXTURES).some((f) => h.startsWith(`${f} `)))).toEqual([]);
    expect(person).toBeGreaterThan(200);
    expect(hits.length / person).toBeLessThan(0.1);
    console.log(`trade rule: ${games.length} games, ${person} person slots, ${hits.length} flagged\n${hits.join("\n")}`);
  }, 360_000); // every stored game in one test: past the global 120 s on a loaded machine
});

function stored(dir: string, out: [string, GameSpec][] = []): [string, GameSpec][] {
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) stored(p, out);
    else if (f.endsWith(".json") && !f.startsWith("_")) {
      try {
        const j = JSON.parse(readFileSync(p, "utf8")) as { spec?: unknown; bundle?: { spec?: unknown } };
        const spec = j.spec ?? j.bundle?.spec;
        if (spec) out.push([path.relative(dir, p), parseSpec(spec)]);
      } catch {
        // Not a stored game.
      }
    }
  }
  return out;
}
