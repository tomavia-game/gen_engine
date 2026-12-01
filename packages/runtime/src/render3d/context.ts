/**
 * What every render3d module reads while building an area.
 *
 * World to three: sim (x, y, z) -> three (x, z, y). The ground is the XZ
 * plane, height is +Y, and the sim's "south" (+y) is +Z, toward the camera.
 */
import * as THREE from "three";
import type { Area, GameSpec } from "@gen/spec";
import { paletteById, type Palette } from "@gen/design";
import { biomeLook, type BiomeLook } from "../assets/biomes";
import type { AssetLibrary } from "../assets/library";
import { hex } from "../assets/color";
import type { TexBridge } from "./textures";
import type { SharedUniforms } from "./billboard";

export interface Ctx3 {
  spec: GameSpec;
  area: Area;
  lib: AssetLibrary;
  tex: TexBridge;
  shared: SharedUniforms;
  palette: Palette;
  look: BiomeLook;
  quality: "low" | "high";
}

export function makeCtx(base: Omit<Ctx3, "area" | "palette" | "look">, area: Area): Ctx3 {
  return { ...base, area, palette: paletteById(area.palette), look: biomeLook(area.biome) };
}

export const col = (c: number | string): THREE.Color => new THREE.Color(typeof c === "string" ? hex(c) : c);

export const tileAt = (a: Area, x: number, y: number): number =>
  x < 0 || y < 0 || x >= a.w || y >= a.h ? 1 : a.tiles[y * a.w + x]!;

/** Height of a full wall, a low barrier and the depth of pits and water, in tiles. */
export const WALL_H = 1.35;
export const LOW_H = 0.5;
export const PIT_D = 2.2;
export const WATER_Y = -0.22;

/** Natural biomes build their solid masses from the biome's own scenery. */
export const isNatural = (ctx: Ctx3): boolean => !ctx.look.indoor && ctx.area.biome !== "city";

/** A light that stays put (decor, terrain glow). Positions in sim tiles, height in tiles. */
export interface StaticLight {
  x: number;
  y: number;
  h: number;
  r: number;
  color: number;
}
