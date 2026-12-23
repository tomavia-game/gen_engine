import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { quotedCountHits } from "@gen/verify";
import { refreshText } from "../text/stale";
import { limits, getText } from "../text/keys";
import { CREATOR_LINES } from "../stages/repair";
import { compile } from "./compile";
import { countLineHolds } from "./counts";
import { decompile } from "./decompile";

const stored = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/pharaoh-tiles.json", import.meta.url), "utf8")).spec);
const scarabs = (s: GameSpec) => s.quests.find((q) => q.id === "find_scarabs")!.stages.find((st) => st.objective.ref === "golden_scarab")!.objective;
const asking = (n: number, placed?: number) => {
  const s = stored();
  scarabs(s).n = n;
  let k = 0;
  if (placed !== undefined) {
    s.rules = s.rules.filter((r) => !r.do.some((a) => a.ref === "golden_scarab"));
    for (const r of s.regions) r.beats = r.beats.filter((b) => b.ref !== "golden_scarab" || ++k <= placed);
  }
  const d = decompile(s);
  return compile({ seed: s.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
};
const numbers = (s: GameSpec) => [...limits(s).keys()].filter((p) => !p.startsWith("brief.") && !p.startsWith("npcs[")).flatMap((p) => {
  const t = getText(s, p) ?? "";
  return [...t.matchAll(/\b(\d+) Golden Scarabs?\b/g), ...(p === "items[0].desc" ? t.matchAll(/\ball (\d+)\b/g) : [])].map((m) => ({ path: p, n: Number(m[1]) }));
});

describe("one number for the thing the game asks for (#302)", () => {
  it("every text of the stored game says the count its stage asks", () => {
    const s = stored();
    expect(new Set(numbers(s).map((x) => x.n))).toEqual(new Set([6, 7]));
    expect(quotedCountHits(s).map((h) => h.path).sort()).toEqual(["items[0].desc", "meta.synopsis", "meta.tagline", "quests[0].stages[4].text", "text.goal", "win.text"]);
    refreshText(s, stored());
    expect(numbers(s).length).toBeGreaterThan(8);
    expect(numbers(s).filter((x) => x.n !== scarabs(s).n)).toEqual([]);
    expect(quotedCountHits(s)).toEqual([]);
  });

  it("a count the written game holds enough for is kept", () => {
    const c = asking(7);
    expect(scarabs(c.spec).n).toBe(7);
    expect(c.repairs.filter((r) => r.includes("golden_scarab") && /lowered/.test(r))).toEqual([]);
  });

  it("a count the written game holds too few for is lowered, and the creator reads it", () => {
    const c = asking(9, 5);
    expect(scarabs(c.spec).n).toBe(6);
    const line = c.repairs.find((r) => CREATOR_LINES.some((p) => r.startsWith(p)) && r.includes("Golden Scarabs"))!;
    expect(line).toBe(`You now need 6 Golden Scarabs, not 9, in "${c.spec.quests.find((q) => q.id === "find_scarabs")!.title}": the game as written holds too few.`);
    expect(countLineHolds(line, c.spec)).toBe(true);
    expect(countLineHolds(line, { ...c.spec, quests: [] })).toBe(false);
  });
});
