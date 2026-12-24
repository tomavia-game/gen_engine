import { describe, expect, it } from "vitest";
import { ALPHA_GLASS, ALPHA_GLASS_MIN, ALPHA_PLAIN, ALPHA_WALL, glassFacade, glassMask, writeGlassAlpha } from "./glass";

function facade(size: number, wall: number[], win: number[] | null): Uint8ClampedArray {
  const px = new Uint8ClampedArray(size * size * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 30;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const h = (u % 0.5) / 0.5;
      const inWin = !!win && h > 0.3 && h < 0.75 && v > 0.28 && v < 0.65;
      const frame = !!win && !inWin && h > 0.27 && h < 0.78 && v > 0.25 && v < 0.68;
      const c = inWin ? win! : frame ? [235, 232, 225] : wall;
      const k = (y * size + x) * 4;
      for (let i = 0; i < 3; i++) px[k + i] = c[i]! + rnd();
      px[k + 3] = 255;
    }
  return px;
}

describe("facade glass masks", () => {
  it("finds the panes of a brick facade and of blue siding, never the wall", () => {
    for (const [wall, win] of [[[178, 82, 60], [95, 125, 150]], [[150, 180, 200], [70, 110, 95]]] as const) {
      const s = 128;
      const px = facade(s, [...wall], [...win]);
      const m = glassMask(px, s);
      expect(m).not.toBeNull();
      writeGlassAlpha(px, s, m);
      const at = (u: number, v: number) => px[(Math.floor(v * s) * s + Math.floor(u * s)) * 4 + 3];
      expect(at(0.26, 0.45)).toBe(ALPHA_GLASS);
      expect(at(0.05, 0.9)).toBe(ALPHA_WALL);
      expect(at(0.5, 0.1)).toBe(ALPHA_WALL);
    }
  });

  it("gives a facade without windows (sheet metal) no glass at all", () => {
    const s = 128;
    const px = facade(s, [122, 128, 114], null);
    expect(glassMask(px, s)).toBeNull();
    writeGlassAlpha(px, s, null);
    for (let k = 3; k < px.length; k += 4) expect(px[k]).toBe(ALPHA_PLAIN);
  });

  it("tells punched windows from a glass curtain wall", () => {
    const s = 128;
    expect(glassFacade(facade(s, [178, 82, 60], [95, 125, 150]), s)?.curtain).toBe(false);
    const px = new Uint8ClampedArray(s * s * 4);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const c = (y / s) % 0.5 < 0.18 ? [200, 190, 175] : [60, 90, 120];
        px.set([...c, 255], (y * s + x) * 4);
      }
    const g = glassFacade(px, s);
    expect(g?.curtain).toBe(true);
    writeGlassAlpha(px, s, g!.mask, true);
    expect(px[(Math.floor(0.3 * s) * s + 10) * 4 + 3]).toBe(225);
  });

  it("makes a window whole: glazing bars, a curtain or a highlight inside it leave no shards", () => {
    const s = 256;
    const px = new Uint8ClampedArray(s * s * 4);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const u = x / s, v = y / s;
        let c = [178, 82, 60];
        if (u > 0.3 && u < 0.7 && v > 0.25 && v < 0.75) {
          const bar = Math.abs(u - 0.5) < 0.03 || Math.abs(v - 0.5) < 0.03;
          const curtain = u > 0.55 && v < 0.5;
          c = bar ? [235, 232, 225] : curtain ? [190, 110, 70] : [70, 100, 130];
        }
        px.set([...c, 255], (y * s + x) * 4);
      }
    const m = glassMask(px, s)!;
    expect(m).not.toBeNull();
    writeGlassAlpha(px, s, m);
    const at = (u: number, v: number) => px[(Math.floor(v * s) * s + Math.floor(u * s)) * 4 + 3];
    for (const [u, v] of [[0.4, 0.35], [0.4, 0.65], [0.6, 0.65], [0.5, 0.6], [0.62, 0.4]] as const) expect(at(u, v), `${u},${v}`).toBe(ALPHA_GLASS);
    expect(at(0.1, 0.1)).toBe(ALPHA_WALL);
    expect(at(0.85, 0.5)).toBe(ALPHA_WALL);
  });

  function cells(paint: (cx: number, cy: number) => number[] | null): { px: Uint8ClampedArray; at: (cx: number, cy: number) => number } {
    const s = 256, k = s / 64;
    const px = new Uint8ClampedArray(s * s * 4);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) px.set([...(paint(Math.floor(x / k), Math.floor(y / k)) ?? [178, 82, 60]), 255], (y * s + x) * 4);
    const m = glassMask(px, s);
    expect(m).not.toBeNull();
    writeGlassAlpha(px, s, m);
    return { px, at: (cx, cy) => px[((cy * k + 2) * s + cx * k + 2) * 4 + 3]! };
  }

  const isGlass = (a: number) => a <= ALPHA_GLASS && a >= ALPHA_GLASS_MIN;

  it("keeps two windows a few cells apart two: the brick pier between them stays wall (review A4)", () => {
    for (const gap of [4, 5]) {
      const left = [14, 28], right = [28 + gap + 1, 42 + gap + 1];
      const { at } = cells((cx, cy) => {
        if (cy < 18 || cy > 44) return null;
        for (const [x0, x1] of [left, right]) if (cx >= x0! && cx <= x1!) return cy >= 30 && cy <= 32 ? [235, 232, 225] : [70, 100, 130];
        return null;
      });
      for (const cx of [20, right[0]! + 6]) for (const cy of [22, 31, 40]) expect(isGlass(at(cx, cy)), `gap ${gap}: ${cx},${cy} is ${at(cx, cy)}`).toBe(true);
      expect(at(20, 22), `gap ${gap}: two ids`).not.toBe(at(right[0]! + 6, 22));
      for (let cx = left[1]! + 1; cx < right[0]!; cx++) for (const cy of [22, 31, 40]) expect(at(cx, cy), `gap ${gap}: pier ${cx},${cy}`).toBe(ALPHA_WALL);
    }
  });

  it("does not light the frame between a window and its painted shutters (review A4)", () => {
    const { at } = cells((cx, cy) => {
      if (cy < 18 || cy > 44) return null;
      if (cx >= 26 && cx <= 37) return [70, 100, 130];
      if ((cx >= 24 && cx <= 25) || (cx >= 38 && cx <= 39)) return [235, 232, 225];
      if ((cx >= 17 && cx <= 23) || (cx >= 40 && cx <= 46)) return [40, 90, 50];
      return null;
    });
    for (const cx of [28, 32, 36]) expect(isGlass(at(cx, 30)), `pane ${cx} is ${at(cx, 30)}`).toBe(true);
    for (const cx of [24, 25, 38, 39]) for (const cy of [22, 30, 40]) expect(at(cx, cy), `frame ${cx},${cy}`).toBe(ALPHA_WALL);
  });
});
