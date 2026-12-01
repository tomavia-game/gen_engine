/**
 * Terrain fill textures: the resolved library texture for a material slot, or
 * a procedural painted surface in the biome's colours.
 */
import { Matrix, type Texture } from "pixi.js";
import { surfaceCanvas } from "../../assets/procedural";
import type { Surface } from "../../assets/biomes";
import { T, type SceneCtx } from "../context";

export interface SurfaceFill {
  texture: Texture;
  matrix: Matrix;
  /** True when this came from the library rather than procedural fallback. */
  real: boolean;
}

/**
 * @param keys slot keys to try in order (material key, then the biome default).
 * @param tilesPerRepeat how many tiles one texture repeat spans.
 */
export function surfaceFill(ctx: SceneCtx, keys: (string | undefined)[], style: Surface, color: number, tilesPerRepeat = 3, salt = ""): SurfaceFill {
  for (const k of keys) {
    if (!k) continue;
    const t = ctx.lib.texture(k);
    if (t) {
      const span = (t.choice.asset?.tiles && t.choice.asset.kind === "texture" ? Math.max(2, t.choice.asset.tiles) : 4) * T;
      const m = new Matrix().scale(span / t.tex.width, span / t.tex.width);
      return { texture: t.tex, matrix: m, real: true };
    }
  }
  const size = ctx.quality === "low" ? 128 : 256;
  const tex = ctx.lib.canvasTexture(`surf:${style}:${color}:${size}:${salt}`, () => surfaceCanvas(style, color, ctx.area.biome + salt, size));
  const span = tilesPerRepeat * T;
  return { texture: tex, matrix: new Matrix().scale(span / size, span / size), real: false };
}
