import { describe, expect, it } from "vitest";
import { CharCache, charClass, charKey, charPixels, crumpleOf, planFrames, rimPixels, scanSize, seedOf, WRECK_CRUMPLE } from "./derive";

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
  it("burns paint off to a burnt-metal and rust shell, never as saturated as the paint, and keeps alpha exactly", () => {
    const w = 64, h = 32;
    const src = image(w, h, [210, 40, 30], 200);
    const out = charPixels(src.slice(), w, h, { seed: 7 });
    let sum = 0, n = 0;
    for (let i = 0; i < w * h * 4; i += 4) {
      expect(out[i + 3]).toBe(src[i + 3]);
      if (src[i + 3] === 0) {
        expect([out[i], out[i + 1], out[i + 2]]).toEqual([0, 0, 0]);
        continue;
      }
      n++;
      sum += lum(out, i);
      expect(sat(out, i)).toBeLessThan(sat(src, i));
    }
    // Burnt metal, not a black blot: the old char put red paint near 25.
    expect(sum / n).toBeGreaterThan(40);
  });

  it("leaves rust patches across a large area, from the position hash only", () => {
    const w = 200, h = 100;
    const a = charPixels(image(w, h, [120, 120, 130]), w, h, { seed: 3 });
    const b = charPixels(image(w, h, [120, 120, 130]), w, h, { seed: 3 });
    expect(a).toEqual(b);
    let warm = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i + 3] && a[i]! > a[i + 2]! * 1.5) warm++;
    expect(warm).toBeGreaterThan(w * h * 0.05);
    expect(warm).toBeLessThan(w * h * 0.6);
    const c = charPixels(image(w, h, [120, 120, 130]), w, h, { seed: 4 });
    expect(c).not.toEqual(a);
  });
});

/**
 * A small side view of a blue car: transparent margin, blue paint, a grey window band above, two grey tyres with
 * light hubs in the lowest band, a black outline row on top.
 */
function sideCar(w = 80, h = 40): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 4; y < h; y++)
    for (let x = 4; x < w - 4; x++) {
      let c: [number, number, number] = [60, 100, 200];
      if (y === 4) c = [10, 10, 12];
      else if (y >= 9 && y < 17 && x > 20 && x < 60) c = [70, 78, 88];
      else if (y >= 32 && ((x > 12 && x < 26) || (x > 54 && x < 68))) c = (x > 17 && x < 21) || (x > 59 && x < 63) ? [150, 150, 152] : [36, 36, 40];
      d.set([...c, 255], (y * w + x) * 4);
    }
  return d;
}

describe("the burnt-out shell's regions (a synthetic side view)", () => {
  const w = 80, h = 40;
  const frames = [{ x: 0, y: 0, w, h, wheels: true }];
  const plan = planFrames(sideCar(w, h), w, h, 1, frames);
  const out = charPixels(sideCar(w, h), w, h, { seed: 5, cell: 2, frames, plan });
  const at = (x: number, y: number) => (y * w + x) * 4;

  it("plans the body's rows and the paint from the frame's own pixels", () => {
    expect(plan[0]!.top).toBe(4);
    expect(plan[0]!.bottom).toBe(h - 1);
    expect(plan[0]!.colourful).toBe(true);
    expect(plan[0]!.paintLum).toBeGreaterThan(0.3);
    expect(plan[0]!.holes).toBe(true);
  });

  it("blows the windows out to dark holes (the burnt interior, darker than the shell by far) and keeps the outline ink dark", () => {
    for (const [x, y] of [[30, 12], [45, 14], [58, 10]] as const) {
      expect(lum(out, at(x, y))).toBeLessThan(45);
      // The shell of the same rows, beside the window band.
      expect(lum(out, at(12, y))).toBeGreaterThan(lum(out, at(x, y)) * 1.4);
    }
    expect(lum(out, at(40, 4))).toBeLessThan(20);
  });

  it("burns the tyres away to a dark bare wheel (never the scorch's black) and dulls the hubs, in the lowest band only", () => {
    for (const [x, y] of [[14, 35], [66, 38]] as const) {
      expect(lum(out, at(x, y))).toBeLessThan(55);
      expect(lum(out, at(x, y))).toBeGreaterThan(25);
    }
    expect(lum(out, at(19, 34))).toBeLessThan(70);
    // The same grey high on the body is glass, not a tyre.
    expect(charClass(70 / 255, 78 / 255, 88 / 255, 0.3, plan[0]!)).toBe("hole");
    expect(charClass(70 / 255, 78 / 255, 88 / 255, 0.9, plan[0]!)).toBe("tyre");
  });

  it("turns the blue paint to a burnt shell, lighter than the holes by far", () => {
    let s = 0, n = 0;
    for (let y = 18; y < 28; y++) for (let x = 8; x < 72; x++) (s += lum(out, at(x, y))), n++;
    expect(s / n).toBeGreaterThan(40);
    // Blue paint is 0.7 saturated; over a large panel, ash with rust patches is far less on the whole.
    const W2 = 300, H2 = 150;
    const big = charPixels(image(W2, H2, [60, 100, 200]), W2, H2, { seed: 5, cell: 2 });
    let st = 0, m = 0;
    for (let i = 0; i < big.length; i += 4) if (big[i + 3]) (st += sat(big, i)), m++;
    expect(st / m).toBeLessThan(0.45);
  });

  it("keeps a white car's paint as shell and a black car's windows (no holes it cannot tell from paint)", () => {
    const white = { wheels: true, paintLum: 0.88, colourful: false, holes: true };
    expect(charClass(0.9, 0.9, 0.9, 0.4, white)).toBe("shell");
    expect(charClass(0.3, 0.32, 0.34, 0.3, white)).toBe("hole");
    const black = planFrames(image(20, 20, [40, 40, 44]), 20, 20, 1, [{ x: 0, y: 0, w: 20, h: 20, wheels: false }])[0]!;
    expect(black.holes).toBe(false);
    expect(charClass(0.17, 0.17, 0.18, 0.3, black)).toBe("shell");
  });

  it("bakes the same pixels in bands as in one pass", () => {
    const whole = charPixels(sideCar(w, h), w, h, { seed: 5, cell: 2, frames, plan });
    const banded = sideCar(w, h);
    for (let y = 0; y < h; y += 7) {
      const n = Math.min(7, h - y);
      const band = banded.slice(y * w * 4, (y + n) * w * 4);
      charPixels(band, w, n, { seed: 5, cell: 2, frames, plan }, y);
      banded.set(band, y * w * 4);
    }
    expect(banded).toEqual(whole);
  });
});

describe("rimPixels (the night rim)", () => {
  it("lays a pale band just inside the silhouette, fading inward, and nothing outside or deep inside", () => {
    const w = 40, h = 20;
    const d = new Uint8ClampedArray(w * h * 4);
    for (let y = 3; y < 17; y++) for (let x = 3; x < 37; x++) d.set([50, 60, 70, 255], (y * w + x) * 4);
    const r = rimPixels(d, w, h, 1, [{ x: 0, y: 0, w, h, wheels: false }]);
    const a = (x: number, y: number) => r[(y * w + x) * 4 + 3]!;
    expect(a(3, 10)).toBe(255);
    expect(a(20, 3)).toBe(255);
    expect(a(4, 10)).toBeGreaterThan(0);
    expect(a(4, 10)).toBeLessThan(255);
    expect(a(20, 10)).toBe(0);
    expect(a(1, 10)).toBe(0);
    expect(r[(3 * w + 20) * 4]).toBeGreaterThan(200);
  });

  it("keeps each frame's rim inside its own rectangle on a packed sheet", () => {
    const w = 40, h = 10;
    const d = new Uint8ClampedArray(w * h * 4).fill(255);
    const r = rimPixels(d, w, h, 1, [{ x: 0, y: 0, w: 20, h, wheels: false }, { x: 20, y: 0, w: 20, h, wheels: false }]);
    // The two frames touch: each one's edge at the seam is an outline of its own.
    expect(r[(5 * w + 19) * 4 + 3]).toBe(255);
    expect(r[(5 * w + 20) * 4 + 3]).toBe(255);
    expect(r[(5 * w + 10) * 4 + 3]).toBe(0);
  });

  it("scans a big sheet at most SCAN_W wide", () => {
    expect(scanSize(1760, 270)).toEqual({ w: 512, h: 79, scale: 512 / 1760 });
    expect(scanSize(385, 216).scale).toBe(1);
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
    // Each kind of slice is timed (the copy, the small copy, the plan, a band), none over the pump's own worst.
    for (const k of ["copy", "scan", "plan", "band"] as const) {
      expect(cache.stats.maxStepMs[k]).toBeGreaterThan(0);
      expect(cache.stats.maxStepMs[k]).toBeLessThanOrEqual(cache.stats.maxPumpMs);
    }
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
    // The bake plans from its small copy (512 wide: the fake draws the same pattern into it) as one frame seen from above.
    const small = whole.slice();
    const plan = planFrames(small, 512, 256, 1, [{ x: 0, y: 0, w: 512, h: 256, wheels: false }]);
    charPixels(whole, 512, 256, { seed: seedOf("veh_van"), cell: 2, plan });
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

  it("leaves a night rim with a bake asked for one, and makes a rim alone for painted wreck art", () => {
    const wraps: string[] = [];
    const cache = new CharCache<string>((c) => (wraps.push(`${c.width}x${c.height}`), `t${wraps.length}`), () => undefined, fakeCanvas([]));
    const frames = [{ x: 0, y: 0, w: 256, h: 256, wheels: true }, { x: 256, y: 0, w: 256, h: 256, wheels: true }];
    cache.want("veh_sedan", img, undefined, { frames, rim: true });
    expect(cache.rim("veh_sedan")).toBeUndefined();
    while (cache.pending) cache.pump(3);
    // The bake and its rim, the rim at the small copy's size (at most SCAN_W wide).
    expect(cache.want("veh_sedan", img)).toBeTruthy();
    expect(cache.rim("veh_sedan")).toBeTruthy();
    expect(wraps).toContain("512x256");
    expect(cache.size).toBe(1);
    // Rim only: settles in two slices (the copy, the rim) with no char pass; the bake itself is null.
    const n0 = cache.stats.bakes;
    cache.want("rimonly:veh_wreck_car_dirs", img, undefined, { frames, rim: true, rimOnly: true });
    cache.pump(Infinity);
    expect(cache.pending).toBe(0);
    expect(cache.stats.bakes).toBe(n0 + 1);
    expect(cache.want("rimonly:veh_wreck_car_dirs", img)).toBeNull();
    expect(cache.rim("rimonly:veh_wreck_car_dirs")).toBeTruthy();
    // Without rim it is no rim at all.
    cache.get("plain", img);
    expect(cache.rim("plain")).toBeNull();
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
    expect(crumpleOf(3).belly).toBe(WRECK_CRUMPLE.belly);
    expect(crumpleOf(1).lean).toBe(-crumpleOf(2).lean);
  });
});
