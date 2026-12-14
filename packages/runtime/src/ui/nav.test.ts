/** Menus: hover moves the focus only when the mouse really moves (a list scrolled by the keyboard under a resting cursor keeps its focus). */
import { describe, expect, it } from "vitest";
import { HoverGate } from "./nav";

describe("HoverGate", () => {
  it("lets hover focus until the keyboard moves the focus", () => {
    const g = new HoverGate();
    expect(g.allows()).toBe(true);
    g.moved(10, 10);
    expect(g.allows()).toBe(true);
    g.navigated();
    expect(g.allows()).toBe(false);
  });

  it("a pointermove at the same spot (a scroll under a resting cursor) keeps the hold; real movement lifts it once", () => {
    const g = new HoverGate();
    g.moved(10, 10);
    g.navigated();
    expect(g.moved(10, 10)).toBe(false);
    expect(g.allows()).toBe(false);
    expect(g.moved(12, 10)).toBe(true);
    expect(g.allows()).toBe(true);
    expect(g.moved(14, 10)).toBe(false);
  });

  it("the first pointermove ever is movement too", () => {
    const g = new HoverGate();
    g.navigated();
    expect(g.moved(5, 5)).toBe(true);
    expect(g.allows()).toBe(true);
  });
});
