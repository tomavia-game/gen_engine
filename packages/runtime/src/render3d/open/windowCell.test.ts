import { describe, expect, it } from "vitest";
import { glassFacade, writeGlassAlpha } from "./glass";
import { FACADE_TEX_PER_U, litCell } from "./windowCell";

/** A window of a facade image, in image fractions (u across, v down from the top); `round` draws an ellipse. */
interface Win {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  round?: boolean;
}

const S = 256;

/** RGBA facade art: noisy brick, blue glass in the windows (wrapping across the image's left and right edges), pale sills. */
function art(wins: Win[]): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  let seed = 11;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 24;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S, v = (y + 0.5) / S;
      const c = inside(wins, u, v) >= 0 ? [92, 122, 148] : [176, 84, 62];
      const k = (y * S + x) * 4;
      for (let i = 0; i < 3; i++) px[k + i] = c[i]! + rnd();
      px[k + 3] = 255;
    }
  return px;
}

/** Index of the window holding image point (u, v) (u in [0, 1)), or -1. */
function inside(wins: Win[], u: number, v: number): number {
  return wins.findIndex((w) => [u, u + 1, u - 1].some((uu) => {
    if (uu < w.u0 || uu > w.u1 || v < w.v0 || v > w.v1) return false;
    if (!w.round) return true;
    const mx = (w.u0 + w.u1) / 2, my = (w.v0 + w.v1) / 2;
    return ((uu - mx) / ((w.u1 - w.u0) / 2)) ** 2 + ((v - my) / ((w.v1 - w.v0) / 2)) ** 2 < 1;
  }));
}

/** The layer as the shader holds it: art with its glass written into alpha by glass.ts. */
function layer(wins: Win[]): (tu: number, tv: number) => number {
  const px = art(wins);
  const g = glassFacade(px, S);
  expect(g, "the synthetic art has glass").not.toBeNull();
  writeGlassAlpha(px, S, g!.mask, g!.curtain);
  const fr = (t: number) => t - Math.floor(t);
  return (tu, tv) => px[(Math.floor(fr(tv) * S) * S + Math.floor(fr(tu) * S)) * 4 + 3]!;
}

/**
 * Walk a wall of `copies` copies of the art and `storeys` storeys at every texel well inside a window (two texels
 * in from its edge, where the light must be whole), and group the lit cells by the window each pixel truly belongs to.
 */
function cellsByWindow(wins: Win[], copies: number, storeys: number): Map<string, Set<string>> {
  const alphaAt = layer(wins);
  const by = new Map<string, Set<string>>();
  const in2 = 2 / S;
  for (let s = 0; s < storeys; s++)
    for (let ty = 0; ty < S; ty += 2)
      for (let tx = 0; tx < copies * S; tx += 2) {
        const tu = (tx + 0.5) / S, tv = (ty + 0.5) / S;
        const fu = tu - Math.floor(tu);
        const k = inside(wins, fu, tv);
        if (k < 0) continue;
        if ([[in2, 0], [-in2, 0], [0, in2], [0, -in2]].some(([du, dv]) => inside(wins, fu + du!, tv + dv!) !== k)) continue;
        // The copy a window belongs to is the one its left edge is in.
        const w = wins[k]!;
        const copy = Math.floor(tu) - (fu < w.u0 ? 1 : 0);
        // Geometry coordinates: v runs from 0 at the ground down to minus the storeys at the top (chunk.ts).
        const u = tu / FACADE_TEX_PER_U, v = -s - (1 - tv);
        const truth = `${copy}/${k}/${s}`;
        const set = by.get(truth) ?? new Set<string>();
        set.add(litCell(alphaAt, u, v));
        by.set(truth, set);
      }
  return by;
}

/** Every window lights as one, and no two windows share a decision. */
function expectWhole(by: Map<string, Set<string>>): void {
  const split = [...by].filter(([, cells]) => cells.size > 1).map(([w, cells]) => `${w} -> ${[...cells].join(" ")}`);
  expect(split, "windows lit in pieces").toEqual([]);
  const owner = new Map<string, string>();
  const shared: string[] = [];
  for (const [w, cells] of by) for (const c of cells) {
    if (owner.has(c)) shared.push(`${owner.get(c)} and ${w} share ${c}`);
    owner.set(c, w);
  }
  expect(shared, "windows sharing one decision").toEqual([]);
}

describe("lit window cells of library facades", () => {
  it("lights one centred window per copy (the new art) as one, on the ground floor and every storey above", () => {
    const by = cellsByWindow([{ u0: 0.36, u1: 0.63, v0: 0.29, v1: 0.7 }], 3, 4);
    expect(by.size).toBe(12);
    expectWhole(by);
  });

  it("lights two windows per copy (the older art) each as one", () => {
    expectWhole(cellsByWindow([{ u0: 0.12, u1: 0.38, v0: 0.3, v1: 0.72 }, { u0: 0.62, u1: 0.88, v0: 0.3, v1: 0.72 }], 3, 3));
  });

  it("lights a window cut by the image's edge as one across the two copies it spans", () => {
    expectWhole(cellsByWindow([{ u0: 0.82, u1: 1.14, v0: 0.3, v1: 0.72 }], 3, 2));
  });

  it("lights a round porthole as one", () => {
    expectWhole(cellsByWindow([{ u0: 0.3, u1: 0.7, v0: 0.3, v1: 0.7, round: true }], 2, 2));
  });
});
