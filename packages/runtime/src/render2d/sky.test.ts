import { describe, expect, it } from "vitest";
import { Texture, type Container, type Sprite } from "pixi.js";
import { PALETTES } from "@gen/design";
import type { SceneCtx } from "./context";
import type { Camera } from "./camera";
import { BAND_SHADE, LAYER_SHIFT, SkyLayer, layerSpan } from "./sky";

const W = 1280, H = 720;
const white = new Texture();

const scene = (real: boolean) => {
  const canvas = new Map<string, Texture>();
  const art = new Texture();
  const ctx = {
    palette: PALETTES[0]!, view: "side", look: { indoor: false },
    area: { w: 34, h: 190, biome: "city", backdrop: ["a", "b", "c"] },
    tex: { white, particle: { star: new Texture() }, glowHard: new Texture() },
    lib: {
      choose: () => null,
      canvasTexture: (k: string) => canvas.get(k) ?? (canvas.set(k, new Texture()), canvas.get(k)!),
      texture: () => (real ? { tex: art, choice: { asset: { tiles: 7 } } } : null),
    },
  } as unknown as SceneCtx;
  const sky = new SkyLayer(ctx, "day");
  const at = (y: number) => sky.update({ x: 17, y, ppt: W / 26 } as Camera, W, H, 0);
  return { sky, at, canvas };
};

interface Span { top: number; bottom: number; tex: Texture }
const spans = (c: Container): Span[] =>
  c.children.flatMap((x) => {
    if (!x.visible) return [];
    if (x.children.length) return spans(x);
    const s = x as Sprite;
    const h = Math.abs(s.scale.y) * s.texture.height;
    const top = s.scale.y < 0 ? s.y - h : s.y - s.anchor.y * h;
    return [{ top, bottom: top + h, tex: s.texture }];
  });

describe("#345: what lies below the painted backdrop", () => {
  it("a layer's band always reaches the bottom of the screen and starts undarkened at the join", () => {
    for (const share of [0.66, 0.76, 0.9])
      for (let off = -20000; off <= 20000; off += 250) {
        const s = layerSpan(H, share, off, 0.12);
        expect(s.bottom + s.bandH).toBeGreaterThanOrEqual(H - 1e-6);
        expect(Math.abs(s.bottom - H * share)).toBeLessThanOrEqual(H * LAYER_SHIFT + 1e-6);
      }
    expect(BAND_SHADE[0]).toEqual([0, 0]);
    for (let i = 1; i < BAND_SHADE.length; i++) expect(BAND_SHADE[i]![1]).toBeGreaterThan(BAND_SHADE[i - 1]![1]);
  });

  for (const real of [true, false])
    it(`from the top to the bottom of a tall area no flat sprite fills the gap under the layers (${real ? "painted" : "drawn"})`, () => {
      const { sky, at, canvas } = scene(real);
      const bands = new Set([...canvas].filter(([k]) => k.startsWith("backdrop-band:")).map(([, t]) => t));
      expect(bands.size).toBe(3);
      for (let y = 0; y <= 190; y += 5) {
        at(y);
        const all = spans(sky.container);
        expect(all.some((s) => s.tex === white)).toBe(false);
        expect(all.some((s) => bands.has(s.tex) && s.bottom >= H - 1e-6)).toBe(true);
      }
    });
});
