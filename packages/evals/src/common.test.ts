import { describe, expect, it } from "vitest";
import type { EvalItem, MetricDef } from "./record";
import { commonItems, commonStats, comparedRuns, shippedResult, withCommonStats, type CommonEntry } from "./common";
import { metricsOf, shippedOnlyDefs, SUITE_METRICS } from "./catalogue";
import { rankMetric } from "./rank";
import { buildIndex } from "./store";
import { itemsKeyOf } from "./summary";

const bugs: MetricDef = { id: "issuesShipped", label: "Bugs left in what ships", about: "shipped games only", unit: "count", better: "lower", kind: "measured", category: "bugs" };

/** One result; a shipped one reports `issuesShipped`, a failed one does not. */
const res = (item: string, rep: number, shipped: boolean, issues = 5): EvalItem => ({
  item, rep, ok: shipped, seconds: 100, usd: 0.1, metrics: shipped ? { shipped: 1, issuesShipped: issues } : { shipped: 0 },
});

let day = 10;
const entry = (subject: string, items: EvalItem[], extra: Partial<CommonEntry> = {}) => ({
  e: { id: `games--${subject}`, suite: "games", date: `2026-12-${day++}T00:00:00.000Z`, latest: true, code: "tree1", library: "lib1", subject: { id: subject }, summary: {}, ...extra } as CommonEntry,
  items,
});

const all3 = (item: string, shipped = true, base = 4) => [1, 2, 3].map((r) => res(item, r, shipped, base + r));

describe("the games every compared line-up shipped", () => {
  it("is the prompts every compared run shipped at least once: one shipped both, one only top", () => {
    const claude = { items: [...all3("side"), ...all3("top")] };
    const openai = { items: [...all3("side", false), ...all3("top")] };
    expect(commonItems([claude, openai])).toEqual(["top"]);
    expect(commonItems([claude, { items: [...all3("side"), ...all3("top")] }])).toEqual(["side", "top"]);
  });

  it("counts a prompt shipped in one repetition of three as shipped, and uses only that shipped result", () => {
    const a = { items: [...all3("top")] };
    const b = { items: [res("top", 1, false), res("top", 2, true, 9), res("top", 3, false)] };
    expect(commonItems([a, b])).toEqual(["top"]);
    const s = commonStats([bugs], b.items, ["top"])["common.issuesShipped"]!;
    expect(s).toMatchObject({ mean: 9, n: 1, reps: 1, items: 1 });
  });

  it("is empty with no common game, with one line-up, or with none", () => {
    expect(commonItems([{ items: all3("side") }, { items: all3("top") }])).toEqual([]);
    expect(commonItems([{ items: all3("top") }])).toEqual([]);
    expect(commonItems([])).toEqual([]);
    expect(commonStats([bugs], all3("side"), ["top"])).toEqual({});
  });

  it("compares only each subject's newest complete run on the reference code and library", () => {
    const fresh = entry("a", []).e, mate = entry("b", []).e;
    const old = entry("c", [], { code: "tree0", date: "2026-12-01T00:00:00.000Z" }).e, gone = entry("d", [], { latest: false }).e;
    expect(comparedRuns([fresh, mate, old, gone]).map((e) => e.subject!.id).sort()).toEqual(["a", "b"]);
  });

  it("reads `ok` when a suite has no `shipped` metric", () => {
    expect(shippedResult({ item: "x", rep: 1, ok: true, seconds: 1, usd: 0, metrics: {} })).toBe(true);
    expect(shippedResult({ item: "x", rep: 1, ok: true, seconds: 1, usd: 0, metrics: { shipped: 0 } })).toBe(false);
  });
});

describe("withCommonStats", () => {
  const claude = entry("lineup-claude", [...all3("side"), ...all3("top")]);
  const openai = entry("lineup-openai", [...all3("side", false), ...all3("top", true, 6)]);
  const older = entry("lineup-older", [...all3("top")], { code: "tree0", date: "2026-12-01T00:00:00.000Z" });
  const list = [claude, openai, older];
  const items = new Map(list.map((x) => [x.e.id, x.items]));
  const out = withCommonStats(list.map((x) => x.e), (e) => items.get(e.id)!, (s) => (s === "games" ? [bugs] : []));
  const stat = (id: string) => out.find((e) => e.id === id)!.summary["common.issuesShipped"];

  it("gives every line-up the same item set, over the common games only", () => {
    expect(stat(claude.e.id)).toMatchObject({ items: 1, itemsKey: itemsKeyOf(["top"]), n: 3, mean: 6 });
    expect(stat(openai.e.id)).toMatchObject({ items: 1, itemsKey: itemsKeyOf(["top"]), n: 3, mean: 8 });
    // A latest run outside the ranking set gets the columns too (shown, with its reason), but does not choose the games.
    expect(stat(older.e.id)?.itemsKey).toBe(itemsKeyOf(["top"]));
  });

  it("does not change the entries it was given", () => {
    expect(claude.e.summary).toEqual({});
  });

  it("adds nothing for a suite without shipped-only columns, or without a common game", () => {
    expect(withCommonStats(list.map((x) => x.e), (e) => items.get(e.id)!, () => []).every((e) => !Object.keys(e.summary).length)).toBe(true);
    const lone = [claude.e, { ...openai.e, latest: false }];
    expect(withCommonStats(lone, (e) => items.get(e.id)!, () => [bugs]).every((e) => !Object.keys(e.summary).length)).toBe(true);
  });

  it("puts both line-ups on one item set on the common bugs column, where the plain column ranks neither", () => {
    const withPlain = out.map((e) => {
      const its = items.get(e.id)!.filter(shippedResult);
      const plain = commonStats([bugs], its, [...new Set(its.map((i) => i.item))])["common.issuesShipped"];
      return { ...e, summary: { ...e.summary, ...(plain ? { issuesShipped: plain } : {}) } };
    });
    const common = rankMetric(withPlain, { id: "common.issuesShipped", better: "lower" });
    // Both stand on the same item set now, so neither is left out as "measured on a different set of items";
    // that set is one game here, which is a single sample: shown with its spread, not ranked.
    expect(common.ranked).toEqual([]);
    const why = new Map(common.unranked.map((r) => [r.entry.subject!.id, r.reason]));
    expect(why.get("lineup-claude")).toBe("a single sample: one item");
    expect(why.get("lineup-openai")).toBe("a single sample: one item");
    const plain = rankMetric(withPlain, { id: "issuesShipped", better: "lower" });
    expect(plain.ranked).toEqual([]);
  });
});

describe("the common block in the catalogue and the index", () => {
  it("lists every shipped-only games column once, and those columns say so", () => {
    const shippedOnly = SUITE_METRICS.games.filter((m) => /shipped games only/.test(m.about)).map((m) => m.id).sort();
    expect(shippedOnlyDefs("games").map((m) => m.id).sort()).toEqual(shippedOnly);
  });

  it("moves the leaderboard category to the common copy and keeps ok and shipped as they are", () => {
    const defs = metricsOf("games");
    const byId = new Map(defs.map((m) => [m.id, m]));
    expect(byId.get("issuesShipped")!.category).toBeUndefined();
    expect(byId.get("worldComplexity")!.category).toBeUndefined();
    expect(byId.get("common.issuesShipped")).toMatchObject({ scope: "common", category: "bugs", unit: "count", better: "lower", label: "Bugs left in what ships" });
    expect(byId.get("common.worldComplexity")).toMatchObject({ scope: "common", category: "complexity" });
    expect(byId.get("common.issuesShipped")!.about).toMatch(/over the games every compared line-up shipped/);
    expect(byId.get("shipped")).toMatchObject({ category: "validity", notRankedFor: ["lineup-claude", "lineup-openai"] });
    expect(defs.filter((m) => m.scope).every((m) => m.scope === "common")).toBe(true);
    expect(metricsOf("vector").some((m) => m.scope === "common")).toBe(false);
  });

  it("adds the common columns to the index and leaves the runs' own summaries alone", () => {
    const run = (subject: string, items: EvalItem[]) => ({
      schema: 1 as const, id: `games--${subject}--20261214-aaaaaaa`, suite: "games" as const,
      subject: { kind: "lineup" as const, id: subject, label: subject, provider: "mixed" as const, models: {} },
      commit: "a", date: "2026-12-14T00:00:00.000Z", runner: "dry" as const,
      inputs: { items: ["side", "top"], hash: "h", seeds: [1], code: "tree1", library: "lib1" },
      reps: 3, spendUsd: 0, seconds: 0, complete: true, items, summary: { ok: { mean: 1, min: 1, max: 1, n: 1 } }, notes: [], limits: [],
    });
    const runs = [run("lineup-claude", [...all3("side"), ...all3("top")]), run("lineup-openai", [...all3("side", false), ...all3("top")])];
    const index = buildIndex(runs, []);
    for (const e of index.runs) expect(e.summary["common.issuesShipped"]?.itemsKey).toBe(itemsKeyOf(["top"]));
    for (const r of runs) expect(Object.keys(r.summary)).toEqual(["ok"]);
  });
});
