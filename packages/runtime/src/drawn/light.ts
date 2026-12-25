import { artFamilyOf, isDrawn, type ArtFamily, type GameSpec } from "@gen/spec";
import { atLuma, blend, lumaOf, type Palette } from "@gen/design";
import { hex } from "../assets/color";
import type { DayLight } from "../render3d/open/daynight";
import type { Preset3 } from "../render3d/lighting";
import { css } from "./look";

interface Rig {
  high: number;
  key: number;
  fill: number;
  hue: number;
  floor: number;
}

const RIGS: Partial<Record<ArtFamily, Rig>> = {
  grit: { high: 34, key: 1.18, fill: 1.02, hue: 0.62, floor: 0.66 },
  ink: { high: 38, key: 1.35, fill: 0.95, hue: 0.78, floor: 0.58 },
  minimal: { high: 30, key: 1.02, fill: 1.12, hue: 0.72, floor: 0.7 },
};

export const rigOfFamily = (family: ArtFamily | null): Rig | null => (family ? RIGS[family] ?? null : null);
export const drawnFamily = (spec: GameSpec): ArtFamily | null => (isDrawn(spec) ? artFamilyOf(spec) : null);

export function drawnPreset3(p: Preset3, family: ArtFamily): Preset3 {
  const r = rigOfFamily(family);
  if (!r) return p;
  const deep = p.key < 0.5;
  return {
    ...p, elev: Math.min(p.elev, r.high), key: Math.max(p.key * r.key, 0.55), ambient: Math.max(p.ambient * r.fill, deep ? r.floor * 0.75 : r.floor),
    lanternI: p.lanternI * 0.8, dim: Math.min(p.dim, 0.55), fogNear: Math.max(p.fogNear, 5), fogFar: Math.max(p.fogFar, deep ? 30 : 38),
  };
}

export function drawnDay(l: DayLight, family: ArtFamily, pal: Palette): DayLight {
  const r = rigOfFamily(family);
  if (!r) return l;
  const lean = (c: number, to: string, k: number) => hex(blend(css(c), atLuma(to, lumaOf(css(c)) * 0.75 + lumaOf(to) * 0.25 * (1 - l.night)), k));
  const cap = Math.sin((r.high * Math.PI) / 180), [x, y, z] = l.key, flat = Math.hypot(x, z) || 1, wide = Math.sqrt(1 - cap * cap) / flat;
  return {
    ...l,
    key: y > cap ? [x * wide, cap, z * wide] : l.key,
    keyI: l.keyI * r.key,
    hemiI: l.hemiI * r.fill,
    keyColor: lean(l.keyColor, pal.key, 0.35),
    hemiSky: lean(l.hemiSky, pal.sky[1], r.hue * 0.7),
    hemiGround: lean(l.hemiGround, pal.shadow, 0.5),
    fog: lean(l.fog, pal.haze, r.hue),
    skyTop: lean(l.skyTop, pal.sky[0], r.hue),
    skyHorizon: lean(l.skyHorizon, pal.sky[1], r.hue),
  };
}
