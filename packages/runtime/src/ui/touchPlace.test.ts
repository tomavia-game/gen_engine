/** Touch options: the default layout is unchanged, a right stick mirrors it, sizes scale it without overlaps. */
import { describe, expect, it } from "vitest";
import { BIG_SLOTS, SMALL_SLOTS, TWIN_SLOTS } from "./TouchControls";
import { STICK_REST_EM, TOUCH_REACH_EM, TOUCH_SCALE, stickSides, touchButtonCircle, touchButtonStyle, touchFitSize, touchOptions, type TouchLayoutOptions } from "./touchPlace";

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

describe("large touch buttons fit the screen", () => {
  it("every slot table lies within the reach the fit is computed for", async () => {
    const { OPEN_BIG_SLOTS, OPEN_SMALL_SLOTS, FOOT_EXTRA, FOOT_EXTRA_TWIN } = await import("../input/touch");
    const tables: { at: [number, number]; big: boolean }[] = [
      ...BIG_SLOTS.map((at) => ({ at, big: true })), ...OPEN_BIG_SLOTS.map((at) => ({ at, big: true })),
      ...[...SMALL_SLOTS, ...TWIN_SLOTS, ...OPEN_SMALL_SLOTS, ...FOOT_EXTRA, ...FOOT_EXTRA_TWIN].map((at) => ({ at, big: false })),
    ];
    const medium: TouchLayoutOptions = { stick: "left", size: "medium" };
    for (const b of tables) {
      const c = touchButtonCircle(b.at, b.big, medium);
      expect(c.x + c.r, JSON.stringify(b)).toBeLessThanOrEqual(TOUCH_REACH_EM.x + 1e-9);
      expect(c.y + c.r, JSON.stringify(b)).toBeLessThanOrEqual(TOUCH_REACH_EM.y + 1e-9);
    }
  });

  it("small and medium are drawn as before; large is capped by the room across and up", () => {
    for (const stick of ["left", "right"] as const) {
      expect(touchFitSize({ stick, size: "small" }, false)).toBeUndefined();
      expect(touchFitSize({ stick, size: "medium" }, true)).toBeUndefined();
    }
    const twin = touchFitSize({ stick: "right", size: "large" }, true)!;
    const across = "(100cqw - max(1em, env(safe-area-inset-left)) - max(1em, env(safe-area-inset-right)))";
    expect(twin).toBe(`min(1em, calc(${across} / 26.82), calc((100cqh - max(.9em, env(safe-area-inset-top)) - max(.9em, env(safe-area-inset-bottom))) / 21.96))`);
    // Without an aim stick under the buttons, they also keep clear of the move stick's resting spot, but never shrink below medium for it.
    const one = touchFitSize({ stick: "left", size: "large" }, false)!;
    expect(one).toContain(`max(0.833em, min(1em, calc((${across} - ${STICK_REST_EM}em) / 26.82)))`);
  });

  it("on a 320 px phone held upright the widest large cluster stays on screen", () => {
    // Evaluate the CSS by hand at a 12 px font (the HUD's floor) and safe insets of 1em and .9em.
    const em = 12, W = 320, H = 568;
    const fitX = (W - 2 * em) / (TOUCH_REACH_EM.x * TOUCH_SCALE.large);
    const fitY = (H - 1.8 * em) / (TOUCH_REACH_EM.y * TOUCH_SCALE.large);
    const f = Math.min(em, fitX, fitY);
    // The buttons' own safe inset is max(1em, env) in their own font size.
    expect(f + TOUCH_REACH_EM.x * TOUCH_SCALE.large * f).toBeLessThanOrEqual(W - em + 1e-9);
    expect(f).toBeLessThan(em);
  });
});
