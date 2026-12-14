import { describe, expect, it } from "vitest";
import type { EvalItem, EvalRun, MetricDef } from "@gen/evals/record";
import { chartPicks, flagTables, humanize, itemOrder, shownRep, tallyTables } from "./suite";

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
    expect(flags[0]!.cells.get("x")!.get("a")).toBe("first / spine");
    expect(flags[0]!.cells.get("y")!.get("a")).toBe("first");
    const tallies = tallyTables(runs);
    expect(tallies[0]!.keys).toEqual(["jump", "soft"]);
    expect(tallies[0]!.cells.get("x")!.get("soft")).toBe(3);
    expect(humanize("verify_path")).toBe("Verify path");
  });
});
