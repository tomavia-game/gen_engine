import { describe, expect, it } from "vitest";
import type { EvalItem, MetricDef } from "./record";
import { summarise, summariseWith } from "./summary";

const item = (id: string, rep: number, metrics: Record<string, number>, extra: Partial<EvalItem> = {}): EvalItem => ({ item: id, rep, ok: true, seconds: 1, usd: 0, metrics, ...extra });

describe("spread across repetitions", () => {
  it("takes each repetition's mean over its items and keeps mean, min, max and n as before", () => {
    const items = [
      item("a", 1, { x: 1 }), item("b", 1, { x: 3 }), // rep 1: mean 2
      item("a", 2, { x: 5 }), item("b", 2, { x: 5 }), // rep 2: mean 5
      item("a", 3, { x: 0 }), item("b", 3, {}), //        rep 3: mean 0 (b did not report)
    ];
    const s = summarise(items).x!;
    expect(s).toEqual({ mean: 2.8, min: 0, max: 5, n: 5, reps: 3, repMin: 0, repMax: 5 });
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
