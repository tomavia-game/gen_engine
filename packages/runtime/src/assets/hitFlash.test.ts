import { describe, expect, it } from "vitest";
import { cardFlash, flashMemo, flashMultiplier, flashPeak, flashStep, ghostLook, hitFlash, HIT_FLASH, refractory, sizeK, TICK } from "./hitFlash";
import { meanLuma } from "./spriteLuma";

// Shares measured on the 2D renderer at 960x540: a 1.5-tile foe is about 0.006 of the view,
// Straw Sentinel's stag (scale 2) about 0.2.
const SMALL = 0.006, BOSS = 0.2;

describe("hit flash (#142)", () => {
  it("a small dark foe flashes fully white for a few frames, as before", () => {
    const f = hitFlash({ share: SMALL, since: 0, luma: 0.35 });
    expect(f.mode).toBe("add");
    expect(f.color).toBe(0xffffff);
    expect(f.strength).toBeCloseTo(HIT_FLASH.peakSmall);
    expect(f.rim).toBe(0);
    expect(hitFlash({ share: SMALL, since: 0.16, luma: 0.35 }).strength).toBe(0);
  });

  it("a large body gets a brief partial tint and an outline flash, never a full fill", () => {
    const f = hitFlash({ share: BOSS, since: 0, luma: 0.35 });
    expect(f.strength).toBeLessThanOrEqual(0.35);
    expect(f.rim).toBeGreaterThan(0.9);
    expect(f.dur).toBeLessThan(hitFlash({ share: SMALL, since: 0, luma: 0.35 }).dur);
    expect(hitFlash({ share: BOSS, since: 0.1, luma: 0.35 }).strength).toBe(0);
    // Strength falls with size, monotonically.
    let last = 1;
    for (const s of [0.005, 0.02, 0.04, 0.06, 0.08, 0.3]) {
      const v = hitFlash({ share: s, since: 0, luma: 0.4 }).strength;
      expect(v).toBeLessThanOrEqual(last);
      last = v;
    }
  });

  it("a pale sprite flashes toward a warm colour, not white", () => {
    for (const share of [SMALL, BOSS]) {
      const f = hitFlash({ share, since: 0, luma: 0.8 });
      expect(f.mode).toBe("tint");
      expect(f.color).toBe(HIT_FLASH.warm);
    }
    // The multiplier pulls blue and green down instead of brightening past white.
    const [r, g, b] = flashMultiplier(hitFlash({ share: SMALL, since: 0, luma: 0.85 }));
    expect(r).toBeLessThanOrEqual(1);
    expect(g).toBeLessThan(0.8);
    expect(b).toBeLessThan(0.5);
    expect(cardFlash(0, 0.8, 0.3)[0]).toBeGreaterThan(1);
    expect(cardFlash(-1, 0.8, 0.9)).toEqual([1, 1, 1]);
  });

  it("rapid hits do not keep the flash saturated: a refractory time re-arms only partly", () => {
    expect(refractory(BOSS)).toBeCloseTo(HIT_FLASH.refrLarge);
    expect(flashPeak(-Infinity, 0, BOSS)).toEqual({ peak: 1, fullAt: 0 });
    expect(flashPeak(0, 0.2, BOSS)).toEqual({ peak: HIT_FLASH.rearm, fullAt: 0 });
    expect(flashPeak(0, 0.4, BOSS)).toEqual({ peak: 1, fullAt: 0.4 });
    // A run of hits every 0.14 s (darts with an orbit) through the per-body memory, one frame each 1/60 s.
    const m = flashMemo();
    let hurt = -1, full = 0, partial = 0, sum = 0, frames = 0;
    for (let tick = 0; tick < 600; tick++) {
      hurt = tick % 8 === 0 ? 0 : hurt < 0 ? -1 : hurt + 1;
      const peak = flashStep(m, hurt, tick * TICK, BOSS);
      if (hurt === 0) peak === 1 ? full++ : partial++;
      sum += hitFlash({ share: BOSS, since: hurt * TICK, luma: 0.8, peak }).strength;
      frames++;
    }
    expect(full).toBeGreaterThan(0);
    expect(partial).toBeGreaterThan(full);
    // Mean strength over the barrage stays far below a solid fill.
    expect(sum / frames).toBeLessThan(0.12);
  });

  it("the same hit seen on several frames is not a new hit; a frozen hurt state keeps its flash", () => {
    const m = flashMemo();
    expect(flashStep(m, 1, 0, SMALL)).toBe(1);
    for (let i = 1; i < 30; i++) expect(flashStep(m, 1, i * TICK, SMALL)).toBe(1);
    expect(hitFlash({ share: SMALL, since: TICK, luma: 0.4 }).strength).toBeGreaterThan(0.75);
  });

  it("sizeK and the ghost look", () => {
    expect(sizeK(0)).toBe(0);
    expect(sizeK(1)).toBe(1);
    expect(ghostLook(null).alpha).toBeLessThan(ghostLook(0.9).alpha);
    expect(ghostLook(0.9).tint).toBeLessThan(0x404040);
    expect(ghostLook(0.2).tint).toBeGreaterThan(0xc0c0c0);
  });

  it("meanLuma weighs opaque pixels only", () => {
    const px = new Uint8Array([255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 255, 10, 10, 10, 10]);
    expect(meanLuma(px)).toBeCloseTo(0.5, 2);
    expect(meanLuma(new Uint8Array([9, 9, 9, 0]))).toBeNull();
  });
});
