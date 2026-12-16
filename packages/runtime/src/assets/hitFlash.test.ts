import { describe, expect, it } from "vitest";
import { cardFlash, flashMemo, flashMultiplier, flashPeak, flashStep, ghostLook, hitFlash, HIT_FLASH, refractory, sizeK, TICK } from "./hitFlash";
import { meanLuma } from "./spriteLuma";
import { TELL_PULSE_HZ, tellWave } from "./tellPulse";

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
    let hurt = -1, sum = 0, frames = 0;
    for (let tick = 0; tick < 600; tick++) {
      hurt = tick % 8 === 0 ? 0 : hurt < 0 ? -1 : hurt + 1;
      sum += hitFlash({ share: BOSS, luma: 0.8, ...flashStep(m, hurt, tick * TICK, BOSS) }).strength;
      frames++;
    }
    // Mean strength over the barrage stays far below a solid fill.
    expect(sum / frames).toBeLessThan(0.12);
    // On a small body every hit inside the refractory time still re-arms partly, as before.
    const s = flashMemo();
    expect(flashStep(s, 0, 0, SMALL).peak).toBe(1);
    expect(flashStep(s, 3, 3 * TICK, SMALL).peak).toBe(1);
    expect(flashStep(s, 0, 4 * TICK, SMALL)).toEqual({ peak: HIT_FLASH.rearm, since: 0 });
  });

  /** Frames (1/60 s) on which the flash strength rose, for a hit every `every` seconds over `seconds`. */
  const risesUnder = (every: number, share: number, seconds = 10): number[] => {
    const m = flashMemo();
    const at: number[] = [];
    let hurt = -1, last = 0, prev = 0;
    for (let tick = 0; tick < seconds * 60; tick++) {
      const n = Math.floor((tick * TICK + 1e-9) / every);
      if (tick === 0 || n !== last) hurt = 0;
      else hurt += 1;
      last = n;
      const v = hitFlash({ share, luma: 0.4, ...flashStep(m, hurt, tick * TICK, share) }).strength;
      if (v > prev + 1e-6) at.push(tick * TICK);
      prev = v;
    }
    return at;
  };

  it("a body at or above the small share rises at most three times in any second, whatever the hit rate (MJ1)", () => {
    for (const share of [HIT_FLASH.smallShare, 0.04, BOSS]) {
      for (const every of [0.05, 0.13, 0.3]) {
        const at = risesUnder(every, share);
        expect(at.length).toBeGreaterThan(5);
        // Every one-second window, sliding by rise.
        for (let i = 0; i < at.length; i++) {
          const inWindow = at.filter((t) => t >= at[i]! && t <= at[i]! + 1).length;
          expect(inWindow, `share ${share}, a hit every ${every} s, window from ${at[i]!.toFixed(2)} s`).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it("a small body keeps flashing on every hit", () => {
    expect(risesUnder(0.13, SMALL).length).toBeGreaterThanOrEqual(76);
  });

  it("the same hit seen on several frames is not a new hit; a frozen hurt state keeps its flash", () => {
    const m = flashMemo();
    expect(flashStep(m, 1, 0, SMALL)).toEqual({ peak: 1, since: TICK });
    for (let i = 1; i < 30; i++) expect(flashStep(m, 1, i * TICK, SMALL)).toEqual({ peak: 1, since: TICK });
    expect(hitFlash({ share: SMALL, since: TICK, luma: 0.4 }).strength).toBeGreaterThan(0.75);
  });

  it("the telegraph pulse stays under three cycles a second", () => {
    expect(TELL_PULSE_HZ).toBeLessThan(3);
    // Count upward zero crossings of the wave over ten seconds at 240 frames a second.
    let ups = 0, prev = tellWave(0);
    for (let i = 1; i <= 2400; i++) {
      const v = tellWave(i / 240);
      if (prev < 0 && v >= 0) ups++;
      prev = v;
    }
    expect(ups / 10).toBeLessThan(3);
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
