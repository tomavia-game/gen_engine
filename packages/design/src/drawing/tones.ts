import { artFamilyOf, type ArtFamily, type ArtSpec, type DrawingToken } from "@gen/spec";
import { paletteById, type Palette } from "../palettes";
import { atLuma, blend, contrast, fromHsl, hslOf, lift, lumaOf, mute, sink } from "./tint";

export interface Tones {
  family: ArtFamily;
  ground: string;
  dark: string;
  light: string;
  accent: string;
  second: string;
  key: string;
  shade: string;
  grain: number;
  line: number;
}

export interface RegionMood {
  palette?: string;
  lighting?: string;
  biome?: string;
}

const HOUSE: Record<ArtFamily, Required<Omit<ArtSpec, "family">>> = {
  storybook: { ground: "#7a6a4f", dark: "#2a2030", light: "#fff2d6", accent: "#ffb347", second: "#5f9f7a", grain: 1, line: 3 },
  grit: { ground: "#6e6558", dark: "#15120f", light: "#dccfb6", accent: "#c4492b", second: "#6a8583", grain: 3, line: 2 },
  ink: { ground: "#54616b", dark: "#0a0a0e", light: "#f2ead8", accent: "#e2382c", second: "#e6a33a", grain: 1, line: 4 },
  minimal: { ground: "#4a6a8a", dark: "#1c2436", light: "#f5f0e6", accent: "#ef6c4a", second: "#9cc6dc", grain: 0, line: 0 },
};

type SpecLike = { look: { art?: ArtSpec } };

const memo = new Map<string, Tones>();

export function tonesOf(spec: SpecLike, mood: RegionMood = {}): Tones {
  const art = spec.look.art;
  const key = JSON.stringify([art, mood.palette, mood.lighting]);
  const have = memo.get(key);
  if (have) return have;
  const out = makeTones(art, artFamilyOf(spec), mood);
  if (memo.size > 200) memo.clear();
  memo.set(key, out);
  return out;
}

function makeTones(art: ArtSpec | undefined, family: ArtFamily, mood: RegionMood): Tones {
  const house = HOUSE[family];
  const p = mood.palette ? paletteById(mood.palette) : null;
  const lean = (c: string, by: string | undefined, t: number) => (by ? blend(c, atLuma(by, lumaOf(c)), t) : c);
  const loose = (chosen: string | undefined) => (chosen ? 0.12 : 0.45);
  const keep = family === "grit" ? 0.62 : family === "ink" ? 0.8 : 1;
  const ground = mute(lean(art?.ground ?? house.ground, p?.mid, loose(art?.ground)), family === "grit" ? 0.7 : keep);
  let dark = lean(art?.dark ?? house.dark, p?.shadow, loose(art?.dark));
  if (lumaOf(dark) > 0.16) dark = atLuma(dark, 0.14);
  if (family === "ink") dark = atLuma(dark, Math.min(0.05, lumaOf(dark)));
  let light = lean(art?.light ?? house.light, p?.key, loose(art?.light));
  if (lumaOf(light) < 0.72) light = atLuma(light, 0.78);
  const accent = art?.accent ?? (p ? blend(house.accent, p.accent, 0.35) : house.accent);
  const second = art?.second ?? lean(house.second, p?.far, 0.4);
  const warm = p ? blend(light, p.key, 0.5) : light;
  return {
    family,
    ground,
    dark,
    light,
    accent,
    second,
    key: warm,
    shade: blend(dark, p?.shadow ?? dark, 0.25),
    grain: (art?.grain ?? house.grain) / 5,
    line: (art?.line ?? house.line) / 5,
  };
}

export function gradeOf(t: Tones, hex: string, tok: DrawingToken | null, shade = 0): string {
  if (tok === "accent") return shaded(t.accent, shade);
  if (tok === "glow") return shaded(blend(hex, "#ffffff", 0.1), shade);
  let c = hex;
  if (t.family === "grit") c = blend(mute(c, 0.68), t.ground, 0.16);
  else if (t.family === "ink") {
    const [h, s, l] = hslOf(c);
    const step = l < 0.2 ? 0.07 : l < 0.38 ? 0.26 : l < 0.6 ? 0.5 : l < 0.78 ? 0.7 : 0.9;
    c = blend(fromHsl(h, Math.min(0.5, s * 0.75), step), l < 0.2 ? t.dark : l > 0.78 ? t.light : t.ground, l < 0.2 ? 0.8 : l > 0.78 ? 0.7 : 0.3);
  } else if (t.family === "minimal") {
    const l = lumaOf(c);
    c = blend(c, l < 0.3 ? t.dark : l > 0.7 ? t.light : t.ground, 0.22);
  }
  return shaded(c, shade);
}

const vivid = (c: string, lo: number, hi: number): string => {
  const [h, s, l] = hslOf(c);
  return s < 0.03 ? c : fromHsl(h, Math.max(lo, Math.min(hi, s)), l);
};

const shaded = (c: string, s: number): string => (s > 0 ? lift(c, s * 0.75) : s < 0 ? sink(c, -s * 0.75) : c);

export function drawnPalette(t: Tones, base: Palette, lighting: string): Palette {
  const night = lighting === "night" || lighting === "dark";
  const dim = lighting === "dark" ? 0.55 : night ? 0.42 : lighting === "eerie" ? 0.25 : lighting === "dusk" ? 0.12 : lighting === "interior" ? 0.2 : 0;
  const tint = (c: string, by: string, k: number) => blend(c, atLuma(by, lumaOf(c)), k);
  let top: string, low: string, haze: string, far: string, mid: string, near: string;
  if (t.family === "ink") {
    const cast = vivid(blend(t.ground, base.sky[0], 0.45), 0.3, 0.55);
    const wash = lighting === "dusk" ? vivid(blend(t.second, cast, 0.3), 0.4, 0.7) : night ? atLuma(cast, 0.27) : atLuma(cast, 0.5);
    top = sink(wash, 0.34);
    low = blend(wash, t.light, night ? 0.24 : 0.5);
    haze = low;
    far = blend(wash, t.dark, 0.35);
    mid = blend(wash, t.dark, 0.68);
    near = blend(wash, t.dark, 0.92);
  } else if (t.family === "minimal") {
    const wash = blend(t.ground, base.sky[0], 0.3);
    top = lift(wash, night ? 0.05 : 0.42);
    low = blend(blend(t.light, base.sky[1], 0.35), t.second, 0.25);
    haze = blend(low, t.ground, 0.2);
    far = blend(haze, t.ground, 0.42);
    mid = blend(haze, t.ground, 0.8);
    near = blend(t.ground, t.dark, 0.45);
  } else {
    const wash = vivid(blend(t.ground, base.sky[0], 0.5), 0.14, 0.27);
    top = atLuma(wash, 0.36);
    low = vivid(blend(blend(t.light, t.ground, 0.36), base.sky[1], 0.42), 0.18, 0.36);
    haze = blend(low, t.ground, 0.25);
    const body = blend(t.ground, wash, 0.45);
    far = blend(haze, atLuma(body, 0.34), 0.55);
    mid = blend(atLuma(body, 0.26), haze, 0.14);
    near = blend(atLuma(body, 0.16), t.dark, 0.35);
  }
  const d = (c: string, k = 1) => blend(c, t.dark, dim * k);
  return {
    ...base,
    sky: [d(top), d(low, 0.8)],
    haze: d(haze, 0.85),
    far: d(far, 0.9),
    mid: d(mid, 0.7),
    near: d(near, 0.5),
    ambient: blend("#ffffff", t.key, t.family === "minimal" ? 0.12 : 0.22),
    key: t.key,
    shadow: t.shade,
    accent: contrast(t.accent, near) < 0.08 ? lift(t.accent, 0.25) : t.accent,
    saturation: 1,
    contrast: 1,
  };
}
