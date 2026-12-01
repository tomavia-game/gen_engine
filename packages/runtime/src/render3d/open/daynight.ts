/**
 * Day and night for open worlds: the clock's hour becomes sky, fog, sun or
 * moon direction and colour, hemisphere fill, and how much of the night
 * machinery is on (lit windows, street lamps, headlights). Keyframes through
 * the day are blended, then tinted toward the district palette so a neon
 * downtown and a rust-red industrial yard still feel like themselves.
 *
 * Pure: no three.js. Directions use the render3d convention (x east, y up,
 * z south). Intensities are on the scale `Lighting` uses for its presets.
 */
import type { Palette } from "@gen/design";
import { hex, mix } from "../../assets/color";

export interface DayLight {
  /** 0 full day .. 1 deep night. */
  night: number;
  /** Street lamps and headlights, 0 off .. 1 on (they come on at dusk before full night). */
  lamps: number;
  /** Share of windows lit. */
  lit: number;
  /** Unit vector toward the key light (sun by day, moon by night). */
  key: [number, number, number];
  keyColor: number;
  keyI: number;
  hemiSky: number;
  hemiGround: number;
  hemiI: number;
  fog: number;
  skyTop: number;
  skyHorizon: number;
  /** Sun and moon discs on the sky: direction and visibility 0..1. */
  sun: [number, number, number];
  sunVis: number;
  moon: [number, number, number];
  moonVis: number;
  stars: number;
}

interface Key {
  h: number;
  top: number;
  hor: number;
  fog: number;
  key: number;
  keyI: number;
  sky: number;
  ground: number;
  hemiI: number;
}

// Hours with their look. Between keys everything blends linearly.
const KEYS: Key[] = [
  { h: 0, top: 0x060a18, hor: 0x16203a, fog: 0x111a2e, key: 0x9fb4ff, keyI: 0.4, sky: 0x44568c, ground: 0x1a1e2c, hemiI: 0.48 },
  { h: 4.6, top: 0x080c1e, hor: 0x1c2440, fog: 0x141c32, key: 0x9fb4ff, keyI: 0.38, sky: 0x44568c, ground: 0x1a1e2c, hemiI: 0.47 },
  { h: 5.8, top: 0x2a3a6a, hor: 0xe89a7a, fog: 0x8a7a8a, key: 0xffb080, keyI: 1.1, sky: 0x8a90b8, ground: 0x4a4048, hemiI: 0.95 },
  { h: 7.5, top: 0x4a86d0, hor: 0xd8e0e8, fog: 0xbcc8d4, key: 0xffe6c0, keyI: 2.0, sky: 0xb8cce8, ground: 0x6a6252, hemiI: 1.35 },
  { h: 12, top: 0x3a7ad8, hor: 0xcfe2f2, fog: 0xc4d6e6, key: 0xfff4e0, keyI: 2.35, sky: 0xd0e0f0, ground: 0x7a705a, hemiI: 1.5 },
  { h: 16.5, top: 0x4a7ac8, hor: 0xe8dcc8, fog: 0xd0ccc0, key: 0xffe2b0, keyI: 2.1, sky: 0xd0d8e0, ground: 0x7a6a52, hemiI: 1.38 },
  { h: 18.6, top: 0x3a4a8a, hor: 0xffa060, fog: 0xc88a70, key: 0xff9a50, keyI: 1.55, sky: 0xb09ab8, ground: 0x5a4a44, hemiI: 1.1 },
  { h: 19.8, top: 0x1c2250, hor: 0x8a4a6a, fog: 0x4a3a5a, key: 0xd08aa0, keyI: 0.8, sky: 0x6a6a9a, ground: 0x2a2434, hemiI: 0.8 },
  { h: 21, top: 0x080c1e, hor: 0x1c2442, fog: 0x141c32, key: 0x9fb4ff, keyI: 0.4, sky: 0x44568c, ground: 0x1a1e2c, hemiI: 0.48 },
  { h: 24, top: 0x060a18, hor: 0x16203a, fog: 0x111a2e, key: 0x9fb4ff, keyI: 0.4, sky: 0x44568c, ground: 0x1a1e2c, hemiI: 0.48 },
];

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function dir(azDeg: number, elDeg: number): [number, number, number] {
  const az = (azDeg * Math.PI) / 180, el = (elDeg * Math.PI) / 180;
  return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
}

export function dayLight(hour: number, palette: Palette | null): DayLight {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1]!.h <= h) i++;
  const a = KEYS[i]!, b = KEYS[i + 1]!;
  const t = (h - a.h) / Math.max(1e-6, b.h - a.h);
  const m = (k: keyof Omit<Key, "h" | "keyI" | "hemiI">) => mix(a[k], b[k], t);

  // Night ramps in after sunset and out at dawn; lamps lead it a little.
  const night = h >= 12 ? smooth(18.4, 20.6, h) : 1 - smooth(4.8, 6.8, h);
  const lamps = h >= 12 ? smooth(17.8, 19.2, h) : 1 - smooth(5.6, 7.0, h);
  // Fewer windows lit as the night goes on.
  const late = h < 6 ? 1 - smooth(0, 5, h) * 0.6 : 1;
  const lit = (0.22 + 0.34 * night) * late;

  // The sun crosses from east (6:00) through south to west (18:00); the moon follows by night.
  const sunAz = 90 + ((h - 6) / 12) * 180;
  const sunEl = Math.sin(((h - 6) / 12) * Math.PI) * 64;
  const moonH = (h + 12) % 24;
  const moonAz = 90 + ((moonH - 6) / 12) * 180;
  const moonEl = Math.sin(((moonH - 6) / 12) * Math.PI) * 55;
  const sun = dir(sunAz, sunEl);
  const moon = dir(moonAz, Math.max(8, moonEl));
  // The key light is the sun while it is up (kept off the horizon so shadows stay readable), then the moon.
  const useSun = night < 0.5;
  const key = useSun ? dir(sunAz, Math.max(16, sunEl)) : dir(moonAz, Math.max(30, moonEl));

  let top = m("top"), hor = m("hor"), fog = m("fog"), sky = m("sky"), ground = m("ground");
  if (palette) {
    // The district palette tints the day and colours the night a little (neon nights stay neon).
    const day = 1 - night;
    top = mix(top, hex(palette.sky[0]), 0.18 * day + 0.12 * night);
    hor = mix(hor, hex(palette.sky[1]), 0.2 * day + 0.1 * night);
    fog = mix(fog, hex(palette.haze), 0.22 * day + 0.12 * night);
    ground = mix(ground, hex(palette.shadow), 0.3);
    sky = mix(sky, hex(palette.ambient), 0.15);
  }
  return {
    night,
    lamps,
    lit,
    key,
    keyColor: m("key"),
    keyI: a.keyI + (b.keyI - a.keyI) * t,
    hemiSky: sky,
    hemiGround: ground,
    hemiI: a.hemiI + (b.hemiI - a.hemiI) * t,
    fog,
    skyTop: top,
    skyHorizon: hor,
    sun,
    sunVis: smooth(-4, 4, sunEl),
    moon,
    moonVis: night,
    stars: night,
  };
}
