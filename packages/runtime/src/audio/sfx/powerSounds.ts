import { arp, bells, env, fm, hz, noise, tone } from "./layers";
import type { SoundDef, SoundParams } from "./sounds";

export const POWER_SOUND_NAMES = [
  "power_gravity", "power_time", "power_recall", "power_swap", "power_size", "power_pour", "power_off", "power_empty", "power_ready", "power_beat",
  "stuff_ignite", "stuff_douse", "stuff_freeze", "stuff_melt", "stuff_charge", "stuff_socket", "stuff_collapse", "stuff_creak", "stuff_smoke",
  "shape_find", "shape_trouble", "shape_moment", "shape_saved", "shape_raised", "shape_razed",
] as const;
export type PowerSoundName = (typeof POWER_SOUND_NAMES)[number];

type Recipe = (p: SoundParams) => SoundDef;

export const POWER_RECIPES: Record<PowerSoundName, Recipe> = {
  power_gravity: () => ({ room: 1.4, layers: [
    tone("sine", 60, 0.5, 0.4, { f2: 240, glide: 0.35 }), tone("soft", 90, 0.45, 0.16, { f2: 360, glide: 0.4, lp: 1400 }),
    noise("lowpass", 300, 0.45, 0.24, { f2: 1800, env: env(0.05, 0.4) }), tone("sine", 48, 0.3, 0.4, { at: 0.34 }),
  ] }),
  power_time: () => ({ room: 1.7, layers: [
    tone("sine", 520, 0.7, 0.2, { f2: 60, glide: 0.6 }), fm(1900, 2.76, 1.4, 0.9, 0.09, { f2: 700 }), noise("lowpass", 5000, 0.6, 0.2, { f2: 200, env: env(0.01, 0.6) }),
    tone("sine", 42, 0.5, 0.36, { at: 0.3 }), noise("bandpass", 2600, 0.02, 0.18, { q: 3, at: 0.62 }),
  ] }),
  power_recall: () => ({ room: 1.3, layers: [
    noise("bandpass", 600, 0.34, 0.26, { f2: 4200, q: 0.9, env: env(0.24, 0.08) }), tone("soft", 180, 0.34, 0.16, { f2: 760, glide: 0.3, lp: 3000 }),
    tone("sine", 130, 0.12, 0.34, { at: 0.32, f2: 60, glide: 0.1 }), fm(1320, 2, 1.4, 0.35, 0.09, { at: 0.32 }),
  ] }),
  power_swap: (p) => ({ room: 1.6, layers: [
    noise("bandpass", 900, 0.4, 0.24, { f2: 2600, q: 0.8, env: env(0.08, 0.32) }), ...bells(p, [0, 7], 0.05, 0.7, 0.09), ...bells(p, [1, 8], 0.05, 0.7, 0.06, 0.12),
    tone("sine", 70, 0.4, 0.3, { f2: 110, glide: 0.3 }),
  ] }),
  power_size: () => ({ layers: [
    tone("soft", 660, 0.3, 0.18, { f2: 170, glide: 0.26, vib: [22, 40], lp: 2600 }), tone("sine", 220, 0.32, 0.26, { f2: 80, glide: 0.28 }), noise("lowpass", 1200, 0.2, 0.14, { f2: 300 }),
  ] }),
  power_pour: (p) => pour(p.element),
  power_off: () => ({ layers: [tone("soft", 380, 0.24, 0.12, { f2: 140, glide: 0.22, lp: 1600 }), noise("lowpass", 1600, 0.2, 0.12, { f2: 300 })] }),
  power_empty: () => ({ layers: [tone("sine", 170, 0.09, 0.26, { f2: 95, glide: 0.06 }), tone("sine", 140, 0.11, 0.24, { at: 0.11, f2: 70, glide: 0.08 }), noise("lowpass", 700, 0.08, 0.14)] }),
  power_ready: (p) => ({ layers: bells(p, [7, 14], 0.08, 0.32, 0.08) }),
  power_beat: () => ({ layers: [tone("sine", 96, 0.12, 0.28, { f2: 58, glide: 0.08 }), noise("bandpass", 1900, 0.02, 0.08, { q: 2 })] }),
  stuff_ignite: () => ({ layers: [
    noise("lowpass", 500, 0.35, 0.34, { f2: 2400, env: env(0.04, 0.32) }), noise("highpass", 4200, 0.05, 0.12, { at: 0.06 }), noise("highpass", 3600, 0.04, 0.1, { at: 0.17 }), tone("sine", 90, 0.2, 0.2, { f2: 60, glide: 0.15 }),
  ] }),
  stuff_douse: () => ({ layers: [noise("highpass", 3200, 0.7, 0.24, { f2: 6200, env: env(0.01, 0.65) }), noise("lowpass", 900, 0.15, 0.2, { f2: 300 })] }),
  stuff_freeze: () => ({ room: 1.2, layers: [
    fm(2100, 2.76, 2, 0.28, 0.1), fm(2800, 2.76, 1.6, 0.22, 0.07, { at: 0.05 }), noise("highpass", 5200, 0.16, 0.12, { at: 0.02 }), noise("bandpass", 1500, 0.04, 0.2, { q: 2.4, at: 0.12 }),
  ] }),
  stuff_melt: () => ({ layers: [tone("sine", 900, 0.06, 0.12, { f2: 480, glide: 0.05 }), tone("sine", 1150, 0.06, 0.1, { at: 0.11, f2: 560, glide: 0.05 }), noise("lowpass", 1300, 0.24, 0.16, { f2: 400 })] }),
  stuff_charge: () => ({ layers: [
    noise("highpass", 3400, 0.18, 0.24), tone("sawtooth", 1500, 0.2, 0.09, { f2: 240, glide: 0.18, vib: [60, 420], lp: 5200 }), noise("highpass", 4600, 0.05, 0.18, { at: 0.12 }), tone("sine", 110, 0.18, 0.24, { f2: 55, glide: 0.12 }),
  ] }),
  stuff_socket: (p) => ({ room: 1.3, layers: [
    noise("highpass", 3600, 0.1, 0.18), tone("sine", 60, 0.6, 0.34, { f2: 120, glide: 0.4 }), tone("square", 120, 0.5, 0.05, { lp: 900, at: 0.05 }), ...bells(p, [0, 7, 12], 0.09, 0.45, 0.1, 0.12),
  ] }),
  stuff_collapse: (p) => {
    const s = 0.5 + 0.5 * (p.strength ?? 0.5);
    return { room: 1.3, layers: [
      tone("sine", 90, 0.5 * s, 0.55 * s, { f2: 34, glide: 0.35 }), noise("lowpass", 1400, 0.6 * s, 0.4 * s, { f2: 160 }), noise("bandpass", 1900, 0.05, 0.24, { q: 1.4 }),
      noise("bandpass", 900, 0.06, 0.18, { q: 1.6, at: 0.12 }), noise("bandpass", 1400, 0.05, 0.13, { q: 1.6, at: 0.24 }), noise("lowpass", 600, 0.1, 0.16, { at: 0.36 }),
    ] };
  },
  stuff_creak: () => ({ layers: [tone("sawtooth", 210, 0.28, 0.12, { f2: 330, glide: 0.24, vib: [31, 60], lp: 1500, q: 4 }), noise("bandpass", 1100, 0.05, 0.12, { q: 3, at: 0.2 })] }),
  stuff_smoke: () => ({ layers: [noise("lowpass", 700, 0.6, 0.18, { f2: 260, env: env(0.1, 0.5) })] }),
  shape_find: (p) => ({ room: 1.3, layers: [noise("bandpass", 2400, 0.04, 0.12, { q: 1.4 }), ...arp(p, [0, 3, 7], 0.09, "soft", 0.3, 0.11, { lp: 2200 }), ...bells(p, [19], 0, 0.5, 0.06, 0.27)] }),
  shape_trouble: (p) => ({ room: 1.4, layers: [
    ...arp(p, [-12, -11], 0.16, "sawtooth", 0.4, 0.12, { lp: 900 }), tone("sine", 52, 0.6, 0.42, { f2: 38, glide: 0.5 }), noise("lowpass", 500, 0.4, 0.2, { f2: 140 }),
  ] }),
  shape_moment: (p) => ({ room: 1.6, layers: [tone("sine", 48, 0.9, 0.4, { f2: 36, glide: 0.7 }), ...arp(p, [-12, -5, 0], 0.12, "soft", 0.7, 0.12, { lp: 1500 }), noise("lowpass", 900, 0.5, 0.16, { f2: 200 })] }),
  shape_saved: (p) => ({ room: 1.5, layers: [...arp(p, [0, 4, 7, 12], 0.1, "soft", 0.5, 0.11, { lp: 2600 }), ...bells(p, [16, 19], 0.1, 0.6, 0.06, 0.36)] }),
  shape_raised: () => ({ layers: [noise("bandpass", 1300, 0.05, 0.28, { q: 1.6 }), noise("bandpass", 1000, 0.05, 0.28, { q: 1.6, at: 0.13 }), tone("sine", 130, 0.12, 0.34, { at: 0.26, f2: 70, glide: 0.08 }), noise("lowpass", 900, 0.12, 0.22, { at: 0.26 })] }),
  shape_razed: () => ({ room: 1.2, layers: [noise("bandpass", 1700, 0.06, 0.3, { q: 1.2 }), noise("lowpass", 1100, 0.45, 0.32, { f2: 200, at: 0.04 }), tone("sine", 100, 0.3, 0.36, { f2: 44, glide: 0.2 })] }),
};

function pour(substance: string | undefined): SoundDef {
  switch (substance) {
    case "fire": return { layers: [noise("lowpass", 700, 0.22, 0.26, { f2: 2600, env: env(0.02, 0.2) }), tone("sine", 120, 0.12, 0.18, { f2: 70, glide: 0.1 })] };
    case "cold": return { layers: [noise("highpass", 3800, 0.24, 0.18, { f2: 5600 }), fm(2300, 2.76, 1.4, 0.16, 0.07)] };
    case "charge": return { layers: [noise("highpass", 3800, 0.07, 0.2), tone("sawtooth", 1700, 0.1, 0.07, { f2: 500, glide: 0.09, vib: [58, 380], lp: 5000 })] };
    case "smoke": return { layers: [noise("lowpass", 900, 0.3, 0.24, { f2: 300, env: env(0.03, 0.26) }), tone("sine", 150, 0.07, 0.18, { f2: 90, glide: 0.05 })] };
    case "oil": return { layers: [tone("sine", 260, 0.12, 0.2, { f2: 120, glide: 0.1 }), tone("sine", 210, 0.12, 0.16, { at: 0.08, f2: 90, glide: 0.1 }), noise("lowpass", 600, 0.12, 0.14)] };
    default: return { layers: [noise("bandpass", 1100, 0.24, 0.22, { f2: 2000, q: 0.8, env: env(0.02, 0.2) }), tone("sine", 620, 0.06, 0.12, { at: 0.05, f2: 980, glide: 0.05 })] };
  }
}
