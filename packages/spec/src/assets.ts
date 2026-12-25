import type { Drawing } from "./drawing";

export type AssetKind =
  | "character"
  | "enemy"
  | "boss"
  | "prop"
  | "item"
  | "weapon"
  | "projectile"
  | "effect"
  | "texture"
  | "cap"
  | "backdrop"
  | "portrait"
  | "titlecard"
  | "ui"
  | "vehicle"
  | "creature";

export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  px: number;
  py: number;
}

export type AnimName =
  | "idle" | "walk" | "jump" | "attack" | "hurt" | "tell" | "dead" | "cast"
  | "open" | "closed" | "on" | "off"
  | "dir"
  | "top"
  | "wreck";

export interface Asset {
  id: string;
  kind: AssetKind;
  name: string;
  tags: string[];
  desc: string;
  biomes: string[];
  file: string;
  w: number;
  h: number;
  frames: Partial<Record<AnimName, Frame[]>>;
  tiles: number;
  facing: "right" | "front" | "none";
  hue: number;
  hueShare: number;
  colors: string[];
  tile?: "xy" | "x";
  light?: { r: number; color: string };
  solid?: { w: number; h: number };
  roles: string[];
  dirs?: number;
  source: { model: string; sheet: string; batch: string };
}

export interface AssetManifest {
  version: number;
  style: string;
  generatedAt: string;
  assets: Asset[];
}

export interface ResolvedAssets {
  base: string;
  slots: Record<string, {
    asset: string;
    alts?: string[];
    hue?: number;
    tint?: string;
    scale?: number;
    url?: string;
  }>;
  assets: Record<string, Asset>;
  drawings?: Record<string, Drawing>;
}
