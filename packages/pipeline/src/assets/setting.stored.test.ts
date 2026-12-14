/**
 * The setting read from every stored open-world game (real model output under smoke-results/)
 * against a label a person gave each game from its title and tagline. The rule may stay silent
 * (undefined: the game then resolves as it did before the themed art), but it must not name a
 * wrong setting: a wrong one would dress a town in another world's buildings.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameSpec } from "@gen/spec";
import { settingOf, type Setting } from "./setting";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../smoke-results");

/** By title. `none` is a world with no setting of its own (a bright blocky valley, a mixed wild). */
const LABEL: Record<string, Setting | "none"> = {
  "Dust Run": "frontier", "Cinder Bounty": "frontier", "Border Dust": "frontier",
  "Hollowlight": "haunted", "Hollowmere": "haunted", "Hollowroot": "haunted", "Lanternfall": "haunted", "Lanternwood": "haunted",
  "Cinderwing Peak": "medieval", "Dragonroad": "medieval", "Hoofbeats and Dragonfire": "medieval", "Ride to Greyspire": "medieval", "Sunny and the Dragon": "medieval",
  "Dead Drop": "modern", "Getaway Heat": "modern", "Getaway Hour": "modern", "Kessel Heat": "modern", "Kill the Lights": "modern", "Last Parcel": "modern",
  "Low Tide Run": "modern", "Neon Debt": "modern", "Neon Repo": "modern", "Night Fare": "modern", "Redline Courier": "modern", "Redline Harbor": "modern",
  "Rooftop Heat": "modern", "Rooftop Static": "modern", "Sodium Nights": "modern", "Two Flags Running": "modern", "Wet Asphalt": "modern", "Rooftop Run": "modern",
  "Hollowfrost Island": "snow", "Rime Island": "snow", "The Whiteout Log": "snow", "Whiteout Isle": "snow", "Whiteout Ledger": "snow",
  "Brine and Glory": "tropical", "Kraken Cove": "tropical", "The Last Lamp": "tropical",
  "Blockwood Valley": "none", "Brickwild": "none", "Chunky Valley": "none", "Cubewild": "none", "Sunblock Valley": "none",
};

function stored(d: string, out: GameSpec[] = []): GameSpec[] {
  for (const f of readdirSync(d)) {
    const p = path.join(d, f);
    if (statSync(p).isDirectory()) stored(p, out);
    else if (f.endsWith(".json") && !f.startsWith("_") && !f.startsWith("intake")) {
      try {
        const j = JSON.parse(readFileSync(p, "utf8"));
        const raw = j.spec ?? j.bundle?.spec;
        if (raw?.open) out.push(parseSpec(raw));
      } catch { /* a stored failure without a valid spec */ }
    }
  }
  return out;
}

describe("the setting of the stored open worlds", () => {
  const games = stored(dir);
  const rows = games.map((g) => ({ title: g.meta.title, label: LABEL[g.meta.title], got: settingOf(g) }));

  it("every stored open world has a label", () => {
    expect(games.length).toBeGreaterThan(50);
    expect([...new Set(rows.filter((r) => !r.label).map((r) => r.title))]).toEqual([]);
  });

  it("never names a wrong setting, and names the right one for nearly all", () => {
    const wrong = rows.filter((r) => r.got && r.got !== r.label);
    expect(wrong.map((r) => `${r.title}: ${r.got} for ${r.label}`)).toEqual([]);
    const silent = rows.filter((r) => !r.got && r.label !== "none");
    // Known: "Border Dust" (a modern border town that reads as frontier, wasteland and modern at once)
    // and "The Last Lamp" (foggy islands with no island word the rule trusts).
    expect([...new Set(silent.map((r) => r.title))].sort()).toEqual(["Border Dust", "The Last Lamp"]);
    const right = rows.filter((r) => (r.got ?? "none") === r.label).length;
    expect(right / rows.length).toBeGreaterThan(0.95);
  });
});
