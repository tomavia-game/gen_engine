import { env, fm, noise, tone } from "./layers";
import type { SoundDef, SoundParams } from "./sounds";

export const FEEL_SOUND_NAMES = [
  "feel_crouch", "feel_stand", "feel_slide", "feel_mantle", "feel_land", "feel_aim", "feel_holster", "feel_draw", "feel_round",
] as const;
export type FeelSoundName = (typeof FEEL_SOUND_NAMES)[number];

type Recipe = (p: SoundParams) => SoundDef;

export const FEEL_RECIPES: Record<FeelSoundName, Recipe> = {
  feel_crouch: () => ({ layers: [noise("lowpass", 900, 0.12, 0.16, { f2: 380 }), tone("sine", 110, 0.07, 0.1, { f2: 70, glide: 0.06 })] }),
  feel_stand: () => ({ layers: [noise("lowpass", 700, 0.1, 0.12, { f2: 1300 })] }),
  feel_slide: (p) => {
    const s = 0.5 + 0.5 * (p.strength ?? 0.6);
    return { layers: [
      noise("bandpass", 1500, 0.5 * s + 0.15, 0.3, { q: 0.7, f2: 500, env: env(0.02, 0.5 * s + 0.15) }),
      noise("highpass", 3800, 0.3 * s, 0.08, { at: 0.03 }),
      tone("sine", 95, 0.09, 0.22, { f2: 55, glide: 0.08 }),
    ] };
  },
  feel_mantle: (p) => {
    const d = 0.12 + 0.3 * (p.strength ?? 0.5);
    return { layers: [
      noise("bandpass", 1100, 0.07, 0.24, { q: 1.4 }),
      tone("sine", 150, 0.06, 0.2, { f2: 90, glide: 0.05 }),
      noise("lowpass", 800, 0.1, 0.18, { at: d * 0.5, f2: 300 }),
      tone("sine", 100, 0.08, 0.26, { at: d, f2: 60, glide: 0.07 }),
    ] };
  },
  feel_land: (p) => {
    const s = 0.5 + 0.5 * (p.strength ?? 0.6);
    return { layers: [
      tone("sine", 120, 0.16 * s + 0.06, 0.5 * s, { f2: 46, glide: 0.14 }),
      noise("lowpass", 1100, 0.14, 0.3 * s, { f2: 260 }),
      noise("bandpass", 2200, 0.05, 0.1, { q: 1.2, at: 0.02 }),
    ] };
  },
  feel_aim: () => ({ layers: [noise("bandpass", 2600, 0.04, 0.09, { q: 2 }), fm(900, 2.4, 1.6, 0.05, 0.05, { at: 0.03 })] }),
  feel_holster: (p) => {
    const d = 0.08 + 0.3 * (p.strength ?? 0.4);
    return { layers: [
      noise("lowpass", 1200, d, 0.17, { f2: 420, env: env(0.01, d) }),
      tone("sine", 180, 0.05, 0.1, { at: d * 0.8, f2: 110, glide: 0.04 }),
    ] };
  },
  feel_draw: (p) => {
    const s = p.strength ?? 0.4;
    const d = 0.06 + 0.34 * s;
    return { layers: [
      noise("lowpass", 700, d, 0.16, { f2: 1700, env: env(0.01, d) }),
      fm(1050 - 420 * s, 3.1, 2.2, 0.07 + 0.08 * s, 0.14 + 0.1 * s, { at: d }),
      noise("highpass", 4200, 0.03, 0.1 + 0.08 * s, { at: d + 0.01 }),
      tone("sine", 230 - 90 * s, 0.06, 0.12 * s, { at: d + 0.02, f2: 120, glide: 0.05 }),
    ] };
  },
  feel_round: (p) => ({ layers: [
    fm(1500 + 500 * (p.strength ?? 0.5), 2.7, 1.8, 0.04, 0.13),
    noise("bandpass", 3000, 0.03, 0.12, { q: 2.2, at: 0.01 }),
    tone("sine", 260, 0.04, 0.1, { at: 0.04, f2: 170, glide: 0.03 }),
  ] }),
};
