import { describe, expect, it } from "vitest";
import type { EvalItem, EvalRun, MetricDef } from "@gen/evals/record";
import { blockEntries, chartPicks, coverageText, flagCellText, flagCount, flagTables, hasScopes, humanize, itemOrder, itemScope, numberWords, resultsBehind, scopeBlocks, scopeHeading, scopeItemCount, shownRep, tallyTables } from "./suite";

const md = (id: string, extra: Partial<MetricDef> = {}): MetricDef => ({ id, label: id, about: "", unit: "count", better: "higher", kind: "measured", ...extra });

const item = (i: string, rep: number, extra: Partial<EvalItem> = {}): EvalItem => ({ item: i, rep, ok: true, seconds: 1, usd: 0, metrics: {}, ...extra });
const run = (subject: string, items: EvalItem[]): EvalRun => ({
  schema: 1, id: `games--${subject}`, suite: "games", subject: { kind: "lineup", id: subject, label: subject, provider: "openai", models: {} },
  commit: "c", date: "2026-12-14", runner: "dry", inputs: { items: [], hash: "", seeds: [] }, reps: 2, spendUsd: 0, seconds: 0, complete: true,
  items, summary: {}, notes: [], limits: [],
});

describe("suite page assembly", () => {
  it("picks dollars against validity, then complexity, then judged, and seconds for bars", () => {
    const usd = md("usd", { unit: "usd", better: "lower" });
    const secs = md("seconds", { unit: "seconds", better: "lower" });
    const cx = md("cx", { category: "complexity" });
    const va = md("va", { category: "validity" });
    expect(chartPicks([usd, secs, cx, va])).toEqual({ scatter: { x: usd, y: va }, seconds: secs });
    expect(chartPicks([usd, cx]).scatter!.y).toBe(cx);
    expect(chartPicks([secs, va]).scatter).toBeUndefined();
  });

  it("lists items in the suite's order and keeps items it no longer lists", () => {
    const suite = { id: "games" as const, title: "", about: "", subjectKind: "lineup" as const, items: [{ id: "b", label: "B" }, { id: "a", label: "A" }], metrics: [], limits: [] };
    expect(itemOrder(suite, [run("x", [item("a", 1), item("z", 1)])]).map((i) => i.id)).toEqual(["b", "a", "z"]);
  });

  it("shows the first repetition that has a sample", () => {
    const r = run("x", [item("a", 1), item("a", 2, { excerpt: "hi" })]);
    expect(shownRep(r, "a")!.rep).toBe(2);
    expect(shownRep(r, "q")).toBeUndefined();
  });

  it("turns flags into per-item cells and sums tallies per subject", () => {
    const runs = [
      run("x", [item("a", 1, { flags: { path: "first" }, tallies: { codes: { soft: 2 } } }), item("a", 2, { flags: { path: "spine" }, tallies: { codes: { soft: 1, jump: 1 } } })]),
      run("y", [item("a", 1, { flags: { path: "first" }, tallies: { codes: { jump: 4 } } })]),
    ];
    const flags = flagTables(runs);
    expect(flagCellText(flags[0]!.cells.get("x")!.get("a")!)).toBe("r1 first · r2 spine");
    expect(flagCellText(flags[0]!.cells.get("y")!.get("a")!)).toBe("first");
    const tallies = tallyTables(runs);
    expect(tallies[0]!.keys).toEqual(["jump", "soft"]);
    expect(tallies[0]!.cells.get("x")!.get("soft")).toBe(3);
    expect(humanize("verify_path")).toBe("Verify path");
  });

  it("keeps every repetition of a flag apart: one of three set never reads as three", () => {
    const r = run("x", [item("e", 1, { flags: { limb: "yes" } }), item("e", 2), item("e", 3), item("f", 1, { flags: { limb: "yes" } }), item("f", 2, { flags: { limb: "yes" } })]);
    const cells = flagTables([r])[0]!.cells.get("x")!;
    expect(flagCellText(cells.get("e")!)).toBe("r1 yes · r2 – · r3 –");
    expect(flagCount(cells.get("e")!)).toBe("1 of 3");
    expect(flagCellText(cells.get("f")!)).toBe("all 2 repetitions: yes");
  });

  it("splits a suite's columns into scope blocks, unscoped first, and keeps a suite without scopes whole", () => {
    const ok = md("ok"), a = md("a", { scope: "sheets" }), b = md("edit.b", { scope: "edits" }), c = md("c", { scope: "sheets" });
    expect(hasScopes([ok])).toBe(false);
    expect(scopeBlocks([ok, md("x")])).toEqual([{ metrics: [ok, md("x")] }]);
    expect(scopeBlocks([ok, a, b, c])).toEqual([{ metrics: [ok] }, { scope: "sheets", metrics: [a, c] }, { scope: "edits", metrics: [b] }]);
    const st = (n: number, items?: number) => ({ mean: 1, min: 1, max: 1, n, ...(items !== undefined ? { items } : {}) });
    const e1 = { summary: { ok: st(45), a: st(27, 9), "edit.b": st(18, 6) } };
    const e2 = { summary: { ok: st(27), a: st(27, 9) } };
    const edits = scopeBlocks([ok, a, b, c])[2]!;
    expect(blockEntries([e1, e2], edits)).toEqual([e1]);
    expect(scopeItemCount([e1, e2], [a, c])).toBe(9);
    expect(scopeItemCount([e2], [b])).toBeUndefined();
    expect(scopeHeading("sheets", 9)).toBe("Sheets from a brief: nine items");
    expect(scopeHeading("edits", 6)).toBe("Edits of an existing sprite: six items");
    expect(scopeHeading("odd_set")).toBe("Odd set");
    expect(numberWords(21)).toBe("21");
  });

  it("puts an item under the scope whose columns it reports", () => {
    const metrics = [md("a", { scope: "sheets" }), md("edit.b", { scope: "edits" })];
    const r = run("x", [item("hero", 1, { metrics: { a: 1, ok: 1 } }), item("edit-hero", 1, { metrics: { "edit.b": 1, ok: 1 } }), item("lost", 1)]);
    expect(itemScope([r], "hero", metrics)).toBe("sheets");
    expect(itemScope([r], "edit-hero", metrics)).toBe("edits");
    expect(itemScope([r], "lost", metrics)).toBeUndefined();
  });

  it("says over how many results a mean stands when it leaves some out", () => {
    const st = (n: number) => ({ mean: 1, min: 1, max: 1, n });
    const judged = md("judged.r", { kind: "judged" });
    const edit = md("edit.b", { scope: "edits" }), editJ = md("edit.judged.s", { scope: "edits" });
    const e = { items: 24, summary: { ok: st(24), "judged.r": st(20), "edit.b": st(18), "edit.judged.s": st(15) } };
    expect(resultsBehind(e, judged, [judged])).toBe(24);
    expect(coverageText(e.summary["judged.r"], 24)).toBe("over 20 of 24 items");
    expect(coverageText(e.summary.ok, 24)).toBeNull();
    // A scoped column is measured against its own scope, not against every item of the run.
    expect(resultsBehind(e, editJ, [edit, editJ])).toBe(18);
    expect(resultsBehind({ items: 7, summary: {} }, judged, [judged])).toBe(7);
  });
});
