/**
 * One judge of kind (the lead's ruling, 2026-12-14): the picker's verdict (assets/kind.ts) is the answer to
 * "is this the right kind of thing", and the visual plan's report never contradicts it. Over the fixtures and
 * every stored generated game, resolved with today's library: no slot where the picker says the kind fits and
 * the report calls it the wrong kind for a reason of kind. The report may still flag such a slot for what the
 * picker does not judge (the law, the setting, one look for one character); those are counted and named.
 * With STUDY_DIR=<folder of the study's bundle.json files> the same holds over those games' specs.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { allNeeds, resolveAssetsOffline } from "../assets/offline";
import { kindContext, pickerVerdict, wrongKindBy, type KindJudge } from "./kind";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(path.resolve(here, "../../../../library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map<string, Asset>(manifest.assets.map((a) => [a.id, a]));

function storedSpecs(dir: string, out: [string, GameSpec][] = []): [string, GameSpec][] {
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) storedSpecs(p, out);
    else if (f.endsWith(".json") && !f.startsWith("_")) {
      try {
        const j = JSON.parse(readFileSync(p, "utf8")) as { spec?: unknown; bundle?: { spec?: unknown } };
        const spec = j.spec ?? j.bundle?.spec;
        if (spec) out.push([path.relative(dir, p), parseSpec(spec)]);
      } catch {
        // Not a stored game (a summary, a probe): nothing to judge.
      }
    }
  }
  return out;
}

/** Every entity slot of a game: what both judges say about the asset the offline picker chose. */
function judge(spec: GameSpec): { contradictions: string[]; added: Record<KindJudge, number>; slots: number } {
  const resolved = resolveAssetsOffline(spec, manifest, "");
  const ctx = kindContext(spec);
  const slotAsset = (k: string) => resolved.slots[k]?.asset;
  const contradictions: string[] = [];
  const added: Record<KindJudge, number> = { picker: 0, lexicon: 0, law: 0, setting: 0, look: 0 };
  let slots = 0;
  for (const n of allNeeds(spec).needs) {
    if (n.world) continue;
    const a = byId.get(slotAsset(n.key) ?? "");
    if (!a) continue;
    slots++;
    const picker = pickerVerdict(n, a);
    const report = wrongKindBy(n, a, ctx, "", slotAsset);
    if (report) added[report.by]++;
    // The picker judged the kind and found it right: the report may add the law, the setting or one look, nothing of kind.
    if (picker.judged && !picker.why && report && (report.by === "picker" || report.by === "lexicon")) contradictions.push(`${n.key} ${a.id}: ${report.why}`);
    // The picker judged it wrong: the report says so, in the picker's words.
    if (picker.judged && picker.why && report?.why !== picker.why) contradictions.push(`${n.key} ${a.id}: picker "${picker.why}", report "${report?.why}"`);
  }
  return { contradictions, added, slots };
}

describe("the picker and the visual plan agree on what kind of thing an asset is", () => {
  const games: [string, GameSpec][] = [...Object.entries(FIXTURES), ...storedSpecs(path.resolve(here, "../../smoke-results"))];

  it("over the fixtures and every stored generated game", () => {
    expect(games.length).toBeGreaterThan(10);
    let slots = 0;
    const all: string[] = [];
    const added: Record<KindJudge, number> = { picker: 0, lexicon: 0, law: 0, setting: 0, look: 0 };
    for (const [name, spec] of games) {
      const r = judge(spec);
      slots += r.slots;
      for (const c of r.contradictions) all.push(`${name}: ${c}`);
      for (const k of Object.keys(added) as KindJudge[]) added[k] += r.added[k];
    }
    expect(all, "the report contradicts the picker").toEqual([]);
    expect(slots).toBeGreaterThan(200);
    // What the report adds beyond the picker is only what the picker does not judge.
    console.log(`kind agreement: ${games.length} games, ${slots} entity slots; wrong kind by picker ${added.picker}, by the report's own lexicon where the picker has no opinion ${added.lexicon}, law ${added.law}, setting ${added.setting}, one look ${added.look}`);
  }, 360_000); // every stored game through the offline resolver in one test: 90 s on the integration branch, 128 s on main (CI, 2026-12-14), and it grows with each stored game; the global limit is 120 s

  const study = process.env.STUDY_DIR;
  it.skipIf(!study)("over the study's games (STUDY_DIR)", () => {
    const specs = storedSpecs(study!);
    expect(specs.length).toBeGreaterThan(0);
    const all = specs.flatMap(([name, spec]) => judge(spec).contradictions.map((c) => `${name}: ${c}`));
    expect(all).toEqual([]);
  });
});
