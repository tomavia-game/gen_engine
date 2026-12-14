import { describe, expect, it } from "vitest";
import type { EvalItem, MetricDef } from "./record";
import { itemsKeyOf, summarise, summariseWith, type SummaryPlan } from "./summary";
import { summariseSuite } from "./catalogue";

const item = (id: string, rep: number, metrics: Record<string, number>, extra: Partial<EvalItem> = {}): EvalItem => ({ item: id, rep, ok: true, seconds: 1, usd: 0, metrics, ...extra });

describe("spread across repetitions", () => {
  it("takes each repetition's mean over its items and keeps mean, min, max and n as before", () => {
    const items = [
      item("a", 1, { x: 1 }), item("b", 1, { x: 3 }), // rep 1: mean 2
      item("a", 2, { x: 5 }), item("b", 2, { x: 5 }), // rep 2: mean 5
      item("a", 3, { x: 0 }), item("b", 3, {}), //        rep 3: mean 0 (b did not report)
    ];
    const s = summarise(items).x!;
    expect(s).toEqual({ mean: 2.8, min: 0, max: 5, n: 5, reps: 3, repMin: 0, repMax: 5, items: 2, itemsKey: itemsKeyOf(["a", "b"]) });
    expect(summarise(items).ok).toMatchObject({ mean: 1, reps: 3, repMin: 1, repMax: 1 });
  });

  it("counts only repetitions that reported the metric, and gives one repetition a zero-width spread", () => {
    const s = summarise([item("a", 1, { x: 4 }), item("a", 2, {}), item("b", 2, {})]).x!;
    expect(s).toMatchObject({ reps: 1, repMin: 4, repMax: 4 });
  });

  it("takes a ratio metric's spread as the ratio per repetition", () => {
    const defs: MetricDef[] = [{ id: "perUsable", label: "", about: "", unit: "usd", better: "lower", kind: "measured", ratio: { num: "usd", den: "usable" } }];
    const items = [
      item("a", 1, { usable: 2 }, { usd: 1 }), item("b", 1, { usable: 0 }, { usd: 1 }), // rep 1: 2 / 2 = 1
      item("a", 2, { usable: 4 }, { usd: 1 }), item("b", 2, { usable: 4 }, { usd: 1 }), // rep 2: 2 / 8 = 0.25
      item("a", 3, { usable: 0 }, { usd: 1 }), //                                          rep 3: no usable sprite, no ratio
    ];
    const s = summariseWith(defs, items).perUsable!;
    expect(s.mean).toBeCloseTo(5 / 10);
    expect(s.n).toBe(5);
    expect(s).toMatchObject({ reps: 2, repMin: 0.25, repMax: 1 });
  });
});

describe("items behind a number", () => {
  it("counts distinct items and keys the set, for plain and ratio metrics", () => {
    const defs: MetricDef[] = [{ id: "perUsable", label: "", about: "", unit: "usd", better: "lower", kind: "measured", ratio: { num: "usd", den: "usable" } }];
    const items = [item("a", 1, { x: 1, usable: 1 }), item("b", 1, { usable: 1 }), item("a", 2, { x: 2, usable: 1 })];
    const s = summariseWith(defs, items);
    expect(s.x).toMatchObject({ n: 2, items: 1, itemsKey: itemsKeyOf(["a"]) });
    expect(s.perUsable).toMatchObject({ n: 3, items: 2, itemsKey: itemsKeyOf(["b", "a"]) });
    expect(itemsKeyOf(["a", "b"])).not.toBe(itemsKeyOf(["a"]));
  });
});

describe("scoped suites", () => {
  const plan: SummaryPlan = {
    scopes: { sheets: { items: (it) => !it.item.startsWith("edit-"), prefix: "" }, edits: { items: (it) => it.item.startsWith("edit-"), prefix: "edit." } },
    derived: { twice: (it) => (it.metrics.x === undefined ? undefined : it.metrics.x * 2) },
  };
  const d = (id: string, scope: string, extra: Partial<MetricDef> = {}): MetricDef => ({ id, label: "", about: "", unit: "share", better: "higher", kind: "measured", scope, ...extra });
  const items = [item("s1", 1, { x: 1 }, { usd: 1 }), item("s2", 1, { x: 0 }, { usd: 1 }), item("edit-a", 1, { x: 1 }, { usd: 3 })];

  it("computes each column over its own block only, and keeps only defined columns", () => {
    const s = summariseWith([d("x", "sheets"), d("usd", "sheets"), d("edit.x", "edits"), d("edit.usd", "edits"), d("edit.twice", "edits")], items, plan);
    expect(Object.keys(s)).toEqual(["edit.twice", "edit.usd", "edit.x", "usd", "x"]);
    expect(s.x).toMatchObject({ mean: 0.5, n: 2, items: 2, itemsKey: itemsKeyOf(["s1", "s2"]) });
    expect(s.usd).toMatchObject({ mean: 1, n: 2 });
    expect(s["edit.x"]).toMatchObject({ mean: 1, n: 1, items: 1, itemsKey: itemsKeyOf(["edit-a"]) });
    expect(s["edit.usd"]).toMatchObject({ mean: 3 });
    expect(s["edit.twice"]).toMatchObject({ mean: 2 });
  });

  it("refuses a column without a known scope", () => {
    expect(() => summariseWith([d("x", "nowhere")], items, plan)).toThrow(/scope/);
  });

  it("image-gen: sheet columns leave the edits out, edit columns leave the sheets out", () => {
    const j = (scores: number[]) => ({ faithfulness: { scores, mean: scores.reduce((a, b) => a + b, 0) / scores.length, n: scores.length, spread: 0 }, style: { scores: [5, 5], mean: 5, n: 2, spread: 0 } });
    const run = [
      item("character", 1, { checksPassed: 1 }, { judged: { style: { scores: [3, 3], mean: 3, n: 2, spread: 0 } } }),
      item("edit-jar-hurt", 1, { checksPassed: 1, keptBase: 1 }, { judged: j([2, 2]) }),
      item("edit-hero-hurt", 1, { checksPassed: 1, keptBase: 1 }, { judged: j([3, 4]) }),
      item("edit-wolf-hurt", 1, { checksPassed: 0, keptBase: 0 }, { judged: j([4, 4]) }),
    ];
    const s = summariseSuite("image-gen", run);
    expect(s.checksPassed).toMatchObject({ mean: 1, n: 1 });
    expect(s["judged.style"]).toMatchObject({ mean: 3, n: 1 });
    expect(s["edit.judged.style"]).toMatchObject({ mean: 5, n: 3 });
    expect(s["edit.keptBase"]!.mean).toBeCloseTo(2 / 3);
    // Both judges accept from a faithfulness of 3: the inkpot (2, 2) is out.
    expect(s["edit.judgedSameCharacter"]!.mean).toBeCloseTo(2 / 3);
    // Usable: kept the base and accepted: only the hero.
    expect(s["edit.usable"]!.mean).toBeCloseTo(1 / 3);
    expect(s["edit.checksPassed"]).toBeUndefined();
  });
});
