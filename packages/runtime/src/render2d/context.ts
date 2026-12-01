/**
 * Shared state every render2d module reads while building and drawing an
 * area: the Pixi renderer, asset library, palette, biome look and the shared
 * procedural textures.
 */
import { Texture, type Renderer } from "pixi.js";
import type { Area, GameSpec } from "@gen/spec";
import { paletteById, type Palette } from "@gen/design";
import { AssetLibrary } from "../assets/library";
import { biomeLook, type BiomeLook } from "../assets/biomes";
import { glowCanvas, particleCanvas, shadowCanvas, type ParticleShape } from "../assets/procedural";

/** World units per tile. Everything in the world container is in these units. */
export const T = 64;

export interface SharedTextures {
  glow: Texture;
  glowHard: Texture;
  shadow: Texture;
  white: Texture;
  particle: Record<ParticleShape, Texture>;
}

export function makeSharedTextures(lib: AssetLibrary): SharedTextures {
  const shapes: ParticleShape[] = ["dot", "spark", "ring", "smoke", "leaf", "petal", "flake", "streak", "star", "slash", "square", "bubble", "shard"];
  const particle = {} as Record<ParticleShape, Texture>;
  for (const s of shapes) particle[s] = lib.canvasTexture(`particle:${s}`, () => particleCanvas(s));
  return {
    glow: lib.canvasTexture("glow", () => glowCanvas(128)),
    glowHard: lib.canvasTexture("glowHard", () => glowCanvas(128, 0.35)),
    shadow: lib.canvasTexture("shadow", () => shadowCanvas()),
    white: Texture.WHITE,
    particle,
  };
}

/** Visible world rectangle in tiles (with margin), for culling. */
export interface ViewRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface SceneCtx {
  renderer: Renderer;
  lib: AssetLibrary;
  spec: GameSpec;
  area: Area;
  view: "side" | "top";
  palette: Palette;
  look: BiomeLook;
  quality: "low" | "high";
  tex: SharedTextures;
}

export function makeSceneCtx(base: Omit<SceneCtx, "area" | "view" | "palette" | "look">, area: Area): SceneCtx {
  return { ...base, area, view: area.view, palette: paletteById(area.palette), look: biomeLook(area.biome) };
}

export const tileAt = (a: Area, x: number, y: number): number =>
  x < 0 || y < 0 || x >= a.w || y >= a.h ? 1 : a.tiles[y * a.w + x]!;
