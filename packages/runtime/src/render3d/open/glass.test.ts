import { describe, expect, it } from "vitest";
import { ALPHA_GLASS, ALPHA_PLAIN, ALPHA_WALL, glassFacade, glassMask, writeGlassAlpha } from "./glass";

/** A square RGBA facade: `wall` everywhere, `win` inside the windows, pale frames around them, some noise. */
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
    // Cool dark glass is most of the wall; warm pale concrete slabs run between the floors.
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
});
