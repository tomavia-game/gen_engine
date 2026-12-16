/** m1 of the visuals review: a body that is not drawn never covers the player or counts as a cover subject. */
import { describe, expect, it } from "vitest";
import { Flag, type EntityView } from "@gen/spec";
import { drawnBody, mayCover, type DrawnBody } from "./drawn";

describe("drawnBody", () => {
  it("a foe in plain view is drawn", () => {
    expect(drawnBody({ anim: "idle", flags: Flag.Hostile }, -1, 1)).toBe(true);
    expect(drawnBody({ anim: "tell", flags: 0 }, -1, 0.06)).toBe(true);
  });

  it("a hidden ambusher is not, by its pose or its flag", () => {
    expect(drawnBody({ anim: "hidden", flags: 0 }, -1, 1)).toBe(false);
    expect(drawnBody({ anim: "idle", flags: Flag.Hidden | Flag.Hostile }, -1, 1)).toBe(false);
  });

  it("a dying body or one faded below 0.05 is not", () => {
    expect(drawnBody({ anim: "idle", flags: 0 }, 0, 1)).toBe(false);
    expect(drawnBody({ anim: "dead", flags: 0 }, -1, 0.04)).toBe(false);
    expect(drawnBody({ anim: "idle", flags: 0 }, -1, 0)).toBe(false);
  });
});

describe("mayCover", () => {
  const player: DrawnBody = { e: { kind: "player", anim: "idle", flags: 0 }, seen: true, dieT: -1, visible: true, z: 100, alpha: 1, cx: 10, cy: 10 };
  /** A foe standing one tile below the player (in front of it in the top view). */
  const foe = (over: Partial<DrawnBody> & { anim?: EntityView["anim"]; flags?: number } = {}): DrawnBody => ({
    e: { kind: "enemy", anim: over.anim ?? "idle", flags: over.flags ?? Flag.Hostile },
    seen: true, dieT: -1, visible: true, z: 132, alpha: 1, cx: 10, cy: 11, ...over,
  });

  it("a foe drawn in front of the player may cover it", () => {
    expect(mayCover(foe(), player)).toBe(true);
    expect(mayCover({ ...foe(), e: { kind: "boss", anim: "tell", flags: 0 } }, player)).toBe(true);
  });

  it("a hidden ambusher in front of the player does not, so the ghost stays the faint copy", () => {
    expect(mayCover(foe({ anim: "hidden", alpha: 0 }), player)).toBe(false);
    expect(mayCover(foe({ flags: Flag.Hidden | Flag.Hostile, alpha: 0 }), player)).toBe(false);
    // Even while its root is still visible and its alpha has not been cleared yet.
    expect(mayCover(foe({ anim: "hidden" }), player)).toBe(false);
  });

  it("a dying or faded body does not, nor one behind the player, far off, or of another kind", () => {
    expect(mayCover(foe({ dieT: 0.1 }), player)).toBe(false);
    expect(mayCover(foe({ alpha: 0.02 }), player)).toBe(false);
    expect(mayCover(foe({ z: 90, cy: 9 }), player)).toBe(false);
    expect(mayCover(foe({ cx: 20 }), player)).toBe(false);
    expect(mayCover({ ...foe(), e: { kind: "pickup", anim: "idle", flags: 0 } }, player)).toBe(false);
  });
});
