import { describe, expect, it } from "vitest";
import { CharCache, charKey, charPixels, crumpleOf, WRECK_CRUMPLE } from "./derive";

/** A w x h image filled with one colour, with a transparent border column. */
function image(w: number, h: number, rgb: [number, number, number], a = 255): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    d.set(x === 0 ? [0, 0, 0, 0] : [...rgb, a], i * 4);
  }
  return d;
}

const lum = (d: Uint8ClampedArray, i: number) => 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
const sat = (d: Uint8ClampedArray, i: number) => {
  const max = Math.max(d[i]!, d[i + 1]!, d[i + 2]!), min = Math.min(d[i]!, d[i + 1]!, d[i + 2]!);
  return max ? (max - min) / max : 0;
};

describe("charPixels", () => {
  it("darkens and desaturates paint and keeps alpha exactly", () => {
    const w = 64, h = 32;
    const src = image(w, h, [210, 40, 30], 200);
    const out = charPixels(src.slice(), w, h, { seed: 7 });
    let darker = 0, n = 0;
    for (let i = 0; i < w * h * 4; i += 4) {
      expect(out[i + 3]).toBe(src[i + 3]);
      if (src[i + 3] === 0) {
        expect([out[i], out[i + 1], out[i + 2]]).toEqual([0, 0, 0]);
        continue;
      }
      n++;
      if (lum(out, i) < lum(src, i) * 0.6) darker++;
      // Rust flecks keep a little warmth, but nothing stays as saturated as red paint.
      expect(sat(out, i)).toBeLessThan(sat(src, i));
    }
    expect(darker / n).toBeGreaterThan(0.85);
  });

  it("burns bright glass out to near black", () => {
    const d = image(8, 8, [200, 225, 245]);
    charPixels(d, 8, 8);
    for (let i = 4; i < d.length; i += 4) if (d[i + 3]) expect(lum(d, i)).toBeLessThan(25);
  });

  it("leaves rust flecks across a large area, from the position hash only", () => {
    const w = 200, h = 100;
    const a = charPixels(image(w, h, [120, 120, 130]), w, h, { seed: 3 });
    const b = charPixels(image(w, h, [120, 120, 130]), w, h, { seed: 3 });
    expect(a).toEqual(b);
    let warm = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i + 3] && a[i]! > a[i + 2]! * 1.5) warm++;
    expect(warm).toBeGreaterThan(w * h * 0.03);
    expect(warm).toBeLessThan(w * h * 0.3);
    const c = charPixels(image(w, h, [120, 120, 130]), w, h, { seed: 4 });
    expect(c).not.toEqual(a);
  });
});

describe("CharCache", () => {
  it("keys by asset and frame and returns null without a DOM, once", () => {
    let wraps = 0;
    const cache = new CharCache<string>(() => `t${++wraps}`);
    const img = { width: 4, height: 4 } as unknown as HTMLCanvasElement;
    expect(cache.get("veh_sedan", img)).toBeNull();
    expect(cache.has("veh_sedan")).toBe(true);
    expect(cache.get("veh_sedan", img)).toBeNull();
    expect(cache.size).toBe(1);
    expect(cache.get("veh_sedan", img, { x: 0, y: 0, w: 2, h: 2 })).toBeNull();
    expect(cache.size).toBe(2);
    expect(charKey("a", { x: 1, y: 2, w: 3, h: 4 })).toBe("char|a|1,2,3,4");
    cache.clear();
    expect(cache.size).toBe(0);
  });
});

describe("crumple", () => {
  it("squashes about 12 percent and leans either way by id", () => {
    expect(WRECK_CRUMPLE.squash).toBeCloseTo(0.88);
    expect(crumpleOf(1).lean).toBe(-crumpleOf(2).lean);
  });
});
