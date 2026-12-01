import { describe, expect, it } from "vitest";
import { FixedStep } from "./loop";
import { HudStoreImpl } from "./hudStore";
import type { SimState } from "@gen/spec";

describe("FixedStep", () => {
  it("spends real time in whole ticks and reports the remainder as alpha", () => {
    const f = new FixedStep();
    const a = f.advance(1 / 60 + 1 / 120);
    expect(a.steps).toBe(1);
    expect(a.alpha).toBeCloseTo(0.5, 5);
    const b = f.advance(1 / 120);
    expect(b.steps).toBe(1);
    expect(b.alpha).toBeCloseTo(0, 5);
  });

  it("caps catch-up work after a long frame", () => {
    const f = new FixedStep(5);
    const a = f.advance(0.2);
    expect(a.steps).toBe(5);
    expect(f.dropped).toBe(7);
    const b = f.advance(1 / 60);
    expect(b.steps).toBeLessThanOrEqual(2);
  });

  it("runs 60 ticks for one second of 144 Hz frames", () => {
    const f = new FixedStep();
    let n = 0;
    for (let i = 0; i < 144; i++) n += f.advance(1 / 144).steps;
    expect(n).toBeGreaterThanOrEqual(59);
    expect(n).toBeLessThanOrEqual(60);
  });
});

describe("HudStoreImpl", () => {
  const state = { tick: 1, entities: [{ id: 1 }], player: { hp: 5 }, quests: [] } as unknown as SimState;

  it("publishes snapshots that do not change when the live state does", () => {
    const s = new HudStoreImpl(state);
    let calls = 0;
    s.subscribe(() => calls++);
    s.publish(state, [], true);
    const snap = s.getState();
    (state as { tick: number }).tick = 2;
    expect(snap.tick).toBe(1);
    expect(calls).toBe(1);
  });

  it("buffers HUD events until drained and publishes immediately for them", () => {
    const s = new HudStoreImpl(state);
    let calls = 0;
    s.subscribe(() => calls++);
    s.publish(state, [{ t: "toast", text: "hi" }, { t: "move_fx", fx: "step", id: 1, x: 0, y: 0 }], false);
    expect(calls).toBe(1);
    expect(s.drainEvents()).toEqual([{ t: "toast", text: "hi" }]);
    expect(s.drainEvents()).toEqual([]);
  });
});
