import { describe, expect, it } from "vitest";
import { CharCache, charKey, charPixels, crumpleOf, seedOf, WRECK_CRUMPLE } from "./derive";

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
    expect(darker / n).toBeGreaterThan(0.75);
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

/** A canvas stand-in for Node: a 2D context over a plain RGBA buffer (drawImage fills a grey body). */
function fakeCanvas(log: string[]): (w: number, h: number) => HTMLCanvasElement {
  return (w, h) => {
    const data = new Uint8ClampedArray(w * h * 4);
    const g = {
      drawImage: () => {
        log.push("draw");
        // A grey body with a bright window and a few colours, so the char pass has something to do.
        for (let i = 0; i < data.length; i += 4) data.set([(i * 7) % 256, 140, (i * 3) % 256, (i / 4) % 9 === 0 ? 0 : 255], i);
      },
      getImageData: (_x: number, y: number, bw: number, bh: number) => ({ data: data.slice(y * w * 4, (y + bh) * w * 4), width: bw, height: bh }),
      putImageData: (d: { data: Uint8ClampedArray }, _x: number, y: number) => {
        log.push("put");
        data.set(d.data, y * w * 4);
      },
    };
    return { width: w, height: h, getContext: () => g } as unknown as HTMLCanvasElement;
  };
}

describe("CharCache off the hot frame (review 5 f8)", () => {
  const img = { width: 512, height: 256 } as unknown as HTMLCanvasElement;

  it("queues a bake on want, spreads it over pumps within the budget, then serves it", () => {
    const log: string[] = [];
    // A clock that moves 1 ms each time it is read: a band of rows "costs" a millisecond.
    let t = 0;
    const cache = new CharCache<string>((c) => `tex${c.width}`, () => undefined, fakeCanvas(log), () => t++);
    expect(cache.want("veh_sedan", img)).toBeUndefined();
    expect(cache.want("veh_sedan", img)).toBeUndefined();
    expect(cache.pending).toBe(1);
    expect(log).toEqual([]);
    const v0 = cache.version;
    let pumps = 0;
    while (cache.pending && pumps < 100) {
      cache.pump(3);
      pumps++;
    }
    expect(pumps).toBeGreaterThan(2);
    // The budget (3) plus the clock's own reads around it (each read moves this clock by 1).
    expect(cache.stats.maxPumpMs).toBeLessThanOrEqual(8);
    expect(cache.stats.lastBakeFrames).toBe(pumps);
    expect(cache.version).toBe(v0 + 1);
    expect(log[0]).toBe("draw");
    expect(log.length).toBeGreaterThan(2);
    expect(cache.want("veh_sedan", img)).toBe("tex512");
    expect(cache.pump()).toBe(0);
  });

  it("pumps bake the same pixels as one bake on the spot", () => {
    const a: Uint8ClampedArray[] = [];
    const grab = (c: HTMLCanvasElement) => (a.push((c.getContext("2d") as unknown as { getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray } }).getImageData(0, 0, c.width, c.height).data), "t");
    let t = 0;
    const slow = new CharCache<string>(grab, () => undefined, fakeCanvas([]), () => (t += 2));
    slow.want("veh_van", img);
    while (slow.pending) slow.pump(3);
    const now = new CharCache<string>(grab, () => undefined, fakeCanvas([]));
    now.get("veh_van", img);
    expect(a).toHaveLength(2);
    expect(a[0]).toEqual(a[1]);
    // And the same as the pure pass over the whole image at once.
    const whole = new Uint8ClampedArray(512 * 256 * 4);
    for (let i = 0; i < whole.length; i += 4) whole.set([(i * 7) % 256, 140, (i * 3) % 256, (i / 4) % 9 === 0 ? 0 : 255], i);
    charPixels(whole, 512, 256, { seed: seedOf("veh_van"), cell: 2 });
    expect(a[0]).toEqual(whole);
  });

  it("get finishes a queued bake at once; clear drops the queue and moves the epoch", () => {
    const cache = new CharCache<string>(() => "t", () => undefined, fakeCanvas([]));
    cache.want("a", img);
    expect(cache.get("a", img)).toBe("t");
    expect(cache.pending).toBe(0);
    cache.want("b", img);
    const e0 = cache.epoch;
    cache.clear();
    expect(cache.epoch).toBe(e0 + 1);
    expect(cache.pending).toBe(0);
    expect(cache.has("a")).toBe(false);
  });

  it("remembers a bake that cannot be read as failed (null), not pending", () => {
    const cache = new CharCache<string>(() => "t", () => undefined, () => null);
    cache.want("x", img);
    cache.pump();
    expect(cache.want("x", img)).toBeNull();
  });
});

describe("crumple", () => {
  it("squashes about 12 percent and leans either way by id", () => {
    expect(WRECK_CRUMPLE.squash).toBeCloseTo(0.88);
    expect(crumpleOf(1).lean).toBe(-crumpleOf(2).lean);
  });
});
