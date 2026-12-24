import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameSpec } from "@gen/spec";
import type { AssetManifest } from "@gen/spec";
import { allNeeds, resolveNeeds } from "./offline";
import { SETTINGS, settingOf, type Setting } from "./setting";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../smoke-results");

const LABEL: Record<string, Setting | "none"> = {
  "Dust Run": "frontier", "Cinder Bounty": "frontier", "Border Dust": "frontier",
  "Hollowlight": "haunted", "Hollowmere": "haunted", "Hollowroot": "haunted", "Lanternfall": "haunted", "Lanternwood": "haunted",
  "Cinderwing Peak": "medieval", "Dragonroad": "medieval", "Hoofbeats and Dragonfire": "medieval", "Ride to Greyspire": "medieval", "Sunny and the Dragon": "medieval",
  "Dead Drop": "modern", "Getaway Heat": "modern", "Getaway Hour": "modern", "Kessel Heat": "modern", "Kill the Lights": "modern", "Last Parcel": "modern",
  "Low Heat": "modern", "Low Tide Run": "modern", "Neon Debt": "modern", "Neon Repo": "modern", "Night Fare": "modern", "Redline Courier": "modern", "Redline Harbor": "modern",
  "Rooftop Heat": "modern", "Rooftop Static": "modern", "Sodium Nights": "modern", "Two Flags Running": "modern", "Wet Asphalt": "modern", "Rooftop Run": "modern", "Engine Nine": "modern",
  "Hollowfrost Island": "snow", "Rime Island": "snow", "The Whiteout Log": "snow", "Whiteout Isle": "snow", "Whiteout Ledger": "snow",
  "Brine and Glory": "tropical", "Kraken Cove": "tropical", "The Last Lamp": "tropical", "Raft Home": "tropical",
  "Blockwood Valley": "none", "Brickwild": "none", "Chunky Valley": "none", "Cubewild": "none", "Sunblock Valley": "none", "Golden Hour Safari": "none",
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
      } catch { }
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
    expect([...new Set(silent.map((r) => r.title))].sort()).toEqual(["Border Dust", "The Last Lamp"]);
    const right = rows.filter((r) => (r.got ?? "none") === r.label).length;
    expect(right / rows.length).toBeGreaterThan(0.95);
  });

  it("no place of a stored game wears another setting's building, and nearly every place is the right kind", () => {
    const manifest = JSON.parse(readFileSync(path.resolve(dir, "../../../library/manifest.json"), "utf8")) as AssetManifest;
    const byId = new Map(manifest.assets.map((a) => [a.id, a]));
    const foreign: string[] = [];
    let places = 0, rightKind = 0;
    for (const g of games) {
      const setting = settingOf(g);
      if (!setting) continue;
      const others = SETTINGS.filter((s) => s !== setting);
      const { needs } = allNeeds(g);
      const picks = resolveNeeds(manifest, needs);
      for (const r of g.regions) for (const l of r.landmarks) {
        if (!l.poi) continue;
        for (const key of [`landmark:${l.id}`, `poi:${l.poi}:${r.biome}`]) {
          const a = byId.get(picks.get(key)?.slot.asset ?? "");
          if (!a) continue;
          if (a.roles.some((x) => others.includes(x as Setting))) foreign.push(`${g.meta.title}: ${l.name} -> ${a.id}`);
          if (key.startsWith("landmark:") && l.poi !== "landmark") { places++; if (a.roles.includes(l.poi)) rightKind++; }
        }
      }
    }
    expect([...new Set(foreign)]).toEqual([]);
    expect(places).toBeGreaterThan(300);
    expect(rightKind / places).toBeGreaterThan(0.85);
  });
});
