import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";

const ROOT = path.join(__dirname, "../../..");
const walkFiles = (p: string): string[] => (!existsSync(p) ? [] : statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => walkFiles(path.join(p, f))) : p.endsWith(".json") ? [p] : []);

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
        if (!ws.length || !o.item) continue;
        spec.quests.forEach((q, qi) => {
          const k = q.stages.findIndex((st) => st.objective.ref === o.item && ["collect", "deliver"].includes(st.objective.type));
          if (k >= 0 && !ws.some((w) => inTime(w, qi, k))) stranded.push(`${name}: ${o.id} (${o.item}) is asked for at ${q.id} stage ${k + 1} before any reveal runs`);
        });
      }
    }
    expect(stranded).toEqual([]);
  });
});

const RECORDED = { pickups: 33, games: 24, revealed: 3 };
