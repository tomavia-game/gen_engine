/**
 * Sounds of vehicle damage and destruction (feedback round, stream B; the explosion
 * section of docs/feedback/research/visual-states.md). Same plain-data layers as
 * sounds.ts.
 *
 * The vehicle blast is built the way libraries split explosions: a sharp crack (the
 * transient), a 40 to 120 Hz thump keyed to the onset, a mid-range body, metal debris
 * that clatters down about 300 ms later, and a short outdoor tail. The mapper ducks the
 * other effects under it (`BLAST_DUCK` in mapping.ts) so it dominates for a moment.
 */
import { env, fm, noise, tone } from "./layers";
import type { SoundDef, SoundParams } from "./sounds";

export const DESTRUCT_SOUND_NAMES = ["veh_blast", "metal_crunch", "engine_cough"] as const;
export type DestructSoundName = (typeof DESTRUCT_SOUND_NAMES)[number];

/** Seconds after the onset at which the debris starts to land. */
export const DEBRIS_AT = 0.3;

type Recipe = (p: SoundParams) => SoundDef;

export const DESTRUCT_RECIPES: Record<DestructSoundName, Recipe> = {
  /** `strength`: how big the vehicle was (a bike is small, a truck is 1). */
  veh_blast: (p) => {
    const s = 0.6 + 0.4 * (p.strength ?? 0.7);
    const d = DEBRIS_AT;
    return { room: 1.2, layers: [
      // Crack: a 20 to 40 ms high-passed burst.
      noise("highpass", 2800, 0.035, 0.75, { env: env(0.0005, 0.035) }),
      noise("bandpass", 1700, 0.09, 0.5, { q: 0.8, env: env(0.001, 0.09) }),
      // Thump: a sine falling from about 120 Hz to 40 Hz, and a sub under it.
      tone("sine", 120, 0.45 + 0.2 * s, 0.9, { f2: 40, glide: 0.45 }),
      tone("sine", 62, 0.7 * s + 0.2, 0.55 * s, { f2: 36, glide: 0.6, env: env(0.004, 0.7 * s + 0.2) }),
      // Body: low-passed noise closing down.
      noise("lowpass", 2600, 0.8 * s, 0.6, { f2: 220 }),
      // Metal debris landing: clinks, a panel thunk and small clicks, scattered after the onset.
      fm(1900, 3.7, 3, 0.12, 0.13, { at: d }),
      noise("bandpass", 3400, 0.03, 0.22, { q: 4, at: d + 0.03 }),
      fm(2650, 3.7, 2.5, 0.1, 0.1, { at: d + 0.09 }),
      tone("sine", 260, 0.12, 0.3, { at: d + 0.13, f2: 120, glide: 0.1 }),
      noise("bandpass", 1500, 0.08, 0.2, { q: 2.5, at: d + 0.14 }),
      fm(1400, 3.7, 3.5, 0.14, 0.1, { at: d + 0.22 }),
      noise("bandpass", 4200, 0.025, 0.16, { q: 5, at: d + 0.31 }),
      fm(3100, 3.7, 2, 0.08, 0.07, { at: d + 0.45 }),
      // Tail: short and dry, as outdoors.
      noise("lowpass", 900, 1.2, 0.26, { at: 0.08, f2: 150, env: env(0.05, 1.2) }),
    ] };
  },
  /** A dent: a hollow metal crunch. */
  metal_crunch: (p) => {
    const s = 0.6 + 0.4 * (p.strength ?? 0.5);
    return { layers: [
      tone("sine", 140, 0.15, 0.6 * s, { f2: 60, glide: 0.12 }),
      noise("bandpass", 1400, 0.18, 0.45 * s, { q: 1.2, f2: 900 }),
      fm(900, 2.7, 4, 0.25, 0.12 * s, { at: 0.01 }),
      noise("highpass", 4000, 0.08, 0.16 * s, { at: 0.02 }),
    ] };
  },
  /** The engine at the smoking stage: a hiss of steam and two or three coughs. */
  engine_cough: () => ({ layers: [
    noise("highpass", 2500, 0.6, 0.18, { env: env(0.05, 0.55) }),
    tone("sawtooth", 55, 0.08, 0.4, { lp: 500 }),
    noise("lowpass", 600, 0.08, 0.35),
    tone("sawtooth", 50, 0.08, 0.32, { at: 0.17, lp: 450 }),
    noise("lowpass", 550, 0.08, 0.3, { at: 0.17 }),
    tone("sawtooth", 46, 0.12, 0.26, { at: 0.36, lp: 420, f2: 34, glide: 0.1 }),
    noise("lowpass", 500, 0.12, 0.24, { at: 0.36 }),
  ] }),
};
