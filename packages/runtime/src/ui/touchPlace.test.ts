/** Touch options: the default layout is unchanged, a right stick mirrors it, sizes scale it without overlaps. */
import { describe, expect, it } from "vitest";
import { BIG_SLOTS, SMALL_SLOTS, TWIN_SLOTS } from "./TouchControls";
import { TOUCH_SCALE, stickSides, touchButtonCircle, touchButtonStyle, touchOptions, type TouchLayoutOptions } from "./touchPlace";

const ALL: TouchLayoutOptions[] = (["left", "right"] as const).flatMap((stick) => (["small", "medium", "large"] as const).map((size) => ({ stick, size })));

/** The classic clusters: big buttons plus the small slots, and the twin-stick small slots. */
const CLUSTERS: { at: [number, number]; big: boolean }[][] = [
  [...BIG_SLOTS.map((at) => ({ at, big: true })), ...SMALL_SLOTS.map((at) => ({ at, big: false }))],
  TWIN_SLOTS.map((at) => ({ at, big: false })),
];

describe("touch button placement", () => {
  it("left stick and medium buttons give today's style exactly", () => {
    expect(touchOptions(undefined)).toEqual({ stick: "left", size: "medium" });
    expect(touchButtonStyle([4.4, 4.4], true, touchOptions({}))).toEqual({ right: "calc(var(--gx-er) + 4.4em)", bottom: "calc(var(--gx-eb) + 4.4em)" });
    expect(touchButtonStyle([3, 10.2], false, touchOptions(null))).toEqual({ right: "calc(var(--gx-er) + 3em)", bottom: "calc(var(--gx-eb) + 10.2em)" });
  });

  it("a right stick mirrors the buttons to the bottom-left corner and swaps the sticks", () => {
    const s = touchButtonStyle([4.4, 4.4], true, { stick: "right", size: "medium" });
    expect(s).toEqual({ left: "calc(var(--gx-el) + 4.4em)", bottom: "calc(var(--gx-eb) + 4.4em)", width: "5.2em", height: "5.2em", margin: "-2.6em 0 0 -2.6em" });
    expect(s.right).toBeUndefined();
    expect(stickSides({ stick: "right", size: "medium" })).toEqual({ move: "right", aim: "left" });
    expect(stickSides({ stick: "left", size: "medium" })).toEqual({ move: "left", aim: "right" });
  });

  it("sizes scale the offsets and the buttons together", () => {
    expect(TOUCH_SCALE.small).toBeCloseTo(0.85);
    expect(TOUCH_SCALE.large).toBeCloseTo(1.2);
    expect(touchButtonStyle([10, 2.9], false, { stick: "left", size: "large" })).toEqual({
      right: "calc(var(--gx-er) + 12em)", bottom: "calc(var(--gx-eb) + 3.48em)", width: "4.68em", height: "4.68em", margin: "-2.34em -2.34em 0 0",
    });
  });

  it("sizes never bring two buttons closer than at medium, and none leaves its safe corner", () => {
    // Gap between two buttons relative to their radii; scaling keeps it, so a size adds no overlap.
    const gap = (o: TouchLayoutOptions, a: { at: [number, number]; big: boolean }, b: { at: [number, number]; big: boolean }) => {
      const p = touchButtonCircle(a.at, a.big, o), q = touchButtonCircle(b.at, b.big, o);
      return Math.hypot(p.x - q.x, p.y - q.y) / (p.r + q.r);
    };
    const medium: TouchLayoutOptions = { stick: "left", size: "medium" };
    for (const o of ALL) {
      for (const cluster of CLUSTERS) {
        for (const b of cluster) {
          const c = touchButtonCircle(b.at, b.big, o);
          expect(c.x - c.r, JSON.stringify(o)).toBeGreaterThanOrEqual(0);
          expect(c.y - c.r).toBeGreaterThanOrEqual(0);
        }
        for (let i = 0; i < cluster.length; i++) {
          for (let j = i + 1; j < cluster.length; j++) {
            expect(gap(o, cluster[i]!, cluster[j]!), `${JSON.stringify(o)} ${i} ${j}`).toBeCloseTo(gap(medium, cluster[i]!, cluster[j]!), 9);
          }
        }
      }
    }
  });
});
