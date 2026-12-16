import { describe, expect, it } from "vitest";
import { itemView } from "@gen/evals/catalogue";
import type { EvalItem, EvalRun, MetricDef } from "@gen/evals/record";
import { singleSampleNote, blockEntries, chartPicks, commonItemLabels, coverageText, flagCellText, flagCount, flagTables, hasScopes, humanize, itemOrder, itemScope, numberWords, resultsBehind, sampleGroups, scopeBlocks, scopeHeading, scopeItemCount, shownRep, tallyTables } from "./suite";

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
      run("x", [item("a", 1, { flags: { path: "first" }, tallies: { cuts: { soft: 2 } } }), item("a", 2, { flags: { path: "spine" }, tallies: { cuts: { soft: 1, jump: 1 } } })]),
      run("y", [item("a", 1, { flags: { path: "first" }, tallies: { cuts: { jump: 4 } } })]),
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
    const r = run("x", [item("e", 1, { flags: { limbSuspect: "yes" } }), item("e", 2), item("e", 3), item("f", 1, { flags: { limbSuspect: "yes" } }), item("f", 2, { flags: { limbSuspect: "yes" } })]);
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

  it("puts an item under the block it belongs to by what it is, and shows an edit by the edit columns only", () => {
    // A real edit item of the ranked runs (2.6 Flare, the inkpot's hurt pose): it carries the sheet checks' raw values unprefixed.
    const jar = item("edit-jar-hurt", 1, {
      metrics: { backgroundClean: 1, sliceOk: 1, heightRatio: 1.0269, limbGain: 3, checksPassed: 1, editsPassed: 1, usablePerImage: 1, usdPerUsable: 0.04809, sizeRatio: 3.0458, keptBase: 1 },
      judged: { faithfulness: { scores: [2, 2], mean: 2, n: 2, spread: 0 } },
    });
    const r = { ...run("x", [item("character", 1, { metrics: { checksPassed: 1, usablePerImage: 6 } }), jar]), suite: "image-gen" as const };
    expect(itemScope([r], "character")).toBe("sheets");
    expect(itemScope([r], "edit-jar-hurt")).toBe("edits");
    expect(itemScope([run("x", [item("side", 1)])], "side")).toBeUndefined();
    const view = itemView("image-gen", jar);
    expect(view.metrics.checksPassed).toBeUndefined();
    expect(view.metrics.usablePerImage).toBeUndefined();
    expect(view.metrics["edit.keptBase"]).toBe(1);
    expect(view.metrics["edit.judgedSameCharacter"]).toBe(0);
    expect(view.metrics["edit.usable"]).toBe(0);
    expect(itemView("image-gen", r.items[0]!).metrics.checksPassed).toBe(1);
  });

  it("names the games behind the common block of whole games in its heading", () => {
    expect(scopeHeading("common", 1, ["Top view: orchard valley adventure"])).toBe("Games every line-up shipped: one game (Top view: orchard valley adventure)");
    expect(scopeHeading("common", 2, ["Side", "Top"])).toBe("Games every line-up shipped: two games (Side; Top)");
    expect(scopeHeading("common", 1)).toBe("Games every line-up shipped: one game");
    expect(scopeHeading("sheets", 9, [])).toBe("Sheets from a brief: nine items");
    const shipped = (i: string, r: number, ok = true) => item(i, r, { ok, metrics: { shipped: ok ? 1 : 0 } });
    const a = run("a", [shipped("side", 1), shipped("top", 1)]);
    const b = { ...run("b", [shipped("side", 1, false), shipped("side", 2, false), shipped("top", 1, false), shipped("top", 2)]), id: "games--b" };
    const entry = (id: string, extra = {}) => ({ id, date: "2026-12-14", latest: true, code: "t", library: "l", summary: {}, ...extra });
    const items = [{ id: "side", label: "Side view" }, { id: "top", label: "Top view" }];
    const by = (rs: EvalRun[]) => (e: { id: string }) => rs.find((r) => r.id === e.id)?.items ?? [];
    expect(commonItemLabels([entry(a.id), entry(b.id)], by([a, b]), items)).toEqual(["Top view"]);
    // A line-up outside the ranking set (older code) does not narrow the games.
    expect(commonItemLabels([entry(a.id), entry(b.id, { code: "old", date: "2026-12-01" }), entry("games--c")], by([a, b, { ...a, id: "games--c" }]), items)).toEqual(["Side view", "Top view"]);
    expect(commonItemLabels([entry(a.id)], by([a]), items)).toEqual([]);
  });

  it("keeps the samples of a suite whose only block is the index's common block together, without a heading", () => {
    const metrics = [md("ok"), md("issuesShipped"), md("common.issuesShipped", { scope: "common" })];
    const items = [{ id: "side", label: "Side" }, { id: "top", label: "Top" }];
    const games = [run("x", [item("side", 1), item("top", 1)])];
    expect(sampleGroups(metrics, items, games)).toEqual([{ heading: false, items }]);
    // A suite with item scopes still groups by them, with headings.
    const img = { ...run("y", [item("character", 1, { metrics: { checksPassed: 1 } }), item("edit-jar-hurt", 1)]), suite: "image-gen" as const };
    const scoped = [md("ok", { scope: "sheets" }), md("edit.b", { scope: "edits" })];
    const groups = sampleGroups(scoped, [{ id: "character", label: "C" }, { id: "edit-jar-hurt", label: "E" }], [img]);
    expect(groups.map((g) => [g.scope, g.heading, g.items.map((i) => i.id)])).toEqual([["sheets", true, ["character"]], ["edits", true, ["edit-jar-hurt"]]]);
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

  it("warns beside numbers that stand on one item, and only then", () => {
    expect(singleSampleNote(1, "game")).toBe("One game: a single sample, not a ranking you can lean on. The rows are shown with their spreads and none is ranked.");
    expect(singleSampleNote(2, "game")).toBeNull();
    expect(singleSampleNote(undefined)).toBeNull();
  });
});
