/**
 * Hidden pickups in the stored games (sim 200c5e05 / 7e345f51: a hidden pickup some reveal names waits for
 * it; one nothing reveals lies in the open). Static scan of every stored spec the repository holds: for each
 * hidden pickup a reveal action names, that reveal runs no later than the first stage that asks for the
 * pickup's item, so no stored game strands its clue. Counts are recorded as they are today.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";

const ROOT = path.join(__dirname, "../../..");
const walkFiles = (p: string): string[] => (!existsSync(p) ? [] : statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => walkFiles(path.join(p, f))) : p.endsWith(".json") ? [p] : []);

/** Every stored spec: the fixtures, the pipeline's stored results, the study's bundles and data bundles. */
function storedSpecs(): [string, GameSpec][] {
  const out: [string, GameSpec][] = Object.entries(FIXTURES).map(([k, s]) => [`fixture:${k}`, s]);
  const study = path.join(ROOT, "docs/study");
  const files = [
    ...walkFiles(path.join(ROOT, "packages/pipeline/smoke-results")),
    ...readdirSync(study).filter((d) => statSync(path.join(study, d)).isDirectory()).flatMap((d) => [
      ...walkFiles(path.join(study, d, "bundles")),
      ...walkFiles(path.join(study, d, "data")).filter((f) => /\/bundle[^/]*\.json$/.test(f)),
    ]),
  ];
  for (const f of files) {
    let raw: unknown;
    try {
      const j = JSON.parse(readFileSync(f, "utf8")) as { spec?: unknown; bundle?: { spec?: unknown }; meta?: unknown };
      raw = j.spec ?? j.bundle?.spec ?? (j.meta ? j : undefined);
    } catch { continue; }
    if (!raw) continue;
    const r = (() => { try { return parseSpec(raw); } catch { return null; } })();
    if (r) out.push([path.relative(ROOT, f), r]);
  }
  return out;
}

type Where = { quest: number; stage: number; when: "then" | "begin" | "rewards" } | { quest: -1 };

/** Where each reveal action for object `id` sits. */
function reveals(spec: GameSpec, id: string): Where[] {
  const out: Where[] = [];
  const walk = (v: unknown, p: string) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${p}[${i}]`));
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (o.do === "reveal" && o.ref === id) {
        const m = /^quests\[(\d+)\]\.(?:stages\[(\d+)\]\.(then|begin)|(rewards))/.exec(p);
        out.push(m ? { quest: Number(m[1]), stage: m[2] !== undefined ? Number(m[2]) : Infinity, when: (m[3] ?? "rewards") as "then" | "begin" | "rewards" } : { quest: -1 });
      }
      for (const [k, x] of Object.entries(o)) walk(x, p ? `${p}.${k}` : k);
    }
  };
  walk(spec, "");
  return out;
}

/** A reveal in time for stage `k` of quest `qi`: anywhere but its own quest, or before that stage completes. */
const inTime = (w: Where, qi: number, k: number) =>
  w.quest !== qi || ("when" in w && ((w.when === "then" && w.stage < k) || (w.when === "begin" && w.stage <= k)));

describe("stored games: hidden pickups and their reveals", () => {
  const specs = storedSpecs();
  const games = specs.map(([name, spec]) => ({ name, spec, hidden: spec.objects.filter((o) => o.type === "pickup" && o.hidden) })).filter((g) => g.hidden.length);

  it("records how many there are today", () => {
    const revealed = games.reduce((n, g) => n + g.hidden.filter((o) => reveals(g.spec, o.id).length > 0).length, 0);
    expect({ pickups: games.reduce((n, g) => n + g.hidden.length, 0), games: games.length, revealed }).toEqual(RECORDED);
  });

  it("every revealed hidden pickup is revealed no later than the first stage that asks for its item", () => {
    const stranded: string[] = [];
    for (const { name, spec, hidden } of games) {
      for (const o of hidden) {
        const ws = reveals(spec, o.id);
        if (!ws.length || !o.item) continue; // nothing reveals it: it lies in the open (7e345f51)
        spec.quests.forEach((q, qi) => {
          const k = q.stages.findIndex((st) => st.objective.ref === o.item && ["collect", "deliver"].includes(st.objective.type));
          if (k >= 0 && !ws.some((w) => inTime(w, qi, k))) stranded.push(`${name}: ${o.id} (${o.item}) is asked for at ${q.id} stage ${k + 1} before any reveal runs`);
        });
      }
    }
    expect(stranded).toEqual([]);
  });
});

/**
 * As scanned on 2026-12-14 (256ff435): 18 hidden pickups in 15 stored specs, 3 of them named by a reveal (the
 * twin-stick shooter's magnet pickup in regional-check, its compost key in reliability-c, the mole's return
 * stamp in reliability-a); the rest lie in the open. The cannery-row bundle is stored twice (bundles/ and data/), which a
 * by-game count takes once.
 *
 * Re-counted on 2026-12-16 with round C's seven games stored under docs/study/2026-12-16: 26 hidden pickups in 19
 * stored specs, still 3 named by a reveal (none of round C's eight new hidden pickups is revealed by anything: they
 * lie in the open, and the second test holds for them).
 *
 * Re-counted the same day when the edited versions of two round C games were stored beside them (data/<game>/
 * bundle-v2.json and bundle-v3.json): 27 in 20. An edited version of a stored game counts as a stored game here, so
 * this number moves whenever a study keeps one.
 * Re-counted on 17 December when round D's four published games and their edited versions were stored: 32 in 23.
 * And again the same day when the three versions edited on the Milestone 5 build were stored: 33 in 24.
 * Re-counted on 23 December with round F's stored games: 35 in 26.
 */
const RECORDED = { pickups: 43, games: 34, revealed: 3 };
