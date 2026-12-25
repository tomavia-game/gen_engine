import * as THREE from "three";
import type { Area, GameSpec } from "@gen/spec";
import type { Palette } from "@gen/design";
import type { BiomeLook } from "../assets/biomes";
import { areaLook, areaPalette } from "../drawn/look";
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
  return { ...base, area, palette: areaPalette(base.spec, area), look: areaLook(base.spec, area) };
}

export const col = (c: number | string): THREE.Color => new THREE.Color(typeof c === "string" ? hex(c) : c);

export const tileAt = (a: Area, x: number, y: number): number =>
  x < 0 || y < 0 || x >= a.w || y >= a.h ? 1 : a.tiles[y * a.w + x]!;

export const WALL_H = 1.35;
export const LOW_H = 0.5;
export const PIT_D = 2.2;
export const WATER_Y = -0.22;

export const isNatural = (ctx: Ctx3): boolean => !ctx.look.indoor && ctx.area.biome !== "city";

export interface StaticLight {
  x: number;
  y: number;
  h: number;
  r: number;
  color: number;
}
