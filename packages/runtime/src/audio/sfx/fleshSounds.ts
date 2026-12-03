/**
 * Sound recipes for the systems of docs/FLESHOUT.md (G2): bystander chatter, street
 * events, companions, calls, story acts, stealth, climbing, secrets, needs, eating,
 * taming, crops, fishing, side jobs, properties, getting busted and the lessons. Same
 * plain-data layers as sounds.ts and openSounds.ts, rendered through the game's kit.
 *
 * Loudness follows how often a sound comes: chatter, crops, climbing and job steps are
 * short and quiet (several a minute); a story act, a busted, a bite on the line or being
 * spotted are full jingles or warnings (a few an hour, and the player must notice them).
 */
import { arp, bells, env, fm, hz, noise, tone } from "./layers";
import type { SoundDef, SoundParams } from "./sounds";

export const FLESH_SOUND_NAMES = [
  "say_blip", "event_start", "event_done", "event_missed",
  "companion_join", "companion_down", "companion_up", "phone_call", "act_title",
  "stealth_hidden", "stealth_notice", "stealth_spotted", "climb", "zip", "secret_found",
  "need_low", "eat", "tame", "grown", "fish_cast", "fish_bite", "fish_catch", "fish_miss",
  "job_start", "job_step", "job_done", "job_fail", "property_buy", "busted", "lesson", "lesson_done",
] as const;
export type FleshSoundName = (typeof FLESH_SOUND_NAMES)[number];

type Recipe = (p: SoundParams) => SoundDef;

export const FLESH_RECIPES: Record<FleshSoundName, Recipe> = {
  /* people */
  // Two soft syllables: someone nearby said something (the bubble has the words).
  say_blip: (p) => ({ layers: [
    tone("main", hz(p, 7), 0.05, 0.05, { lp: 1800, f2: hz(p, 9), glide: 0.04 }),
    tone("main", hz(p, 4), 0.06, 0.04, { at: 0.07, lp: 1600 }),
  ] }),
  event_start: (p) => ({ room: 1.2, layers: [
    tone("square", hz(p, 12), 0.12, 0.08, { lp: 2600 }),
    tone("square", hz(p, 18), 0.12, 0.08, { at: 0.13, lp: 2600 }),
    tone("square", hz(p, 12), 0.16, 0.07, { at: 0.26, lp: 2600 }),
    noise("bandpass", 1200, 0.2, 0.05, { q: 2 }),
  ] }),
  event_done: (p) => ({ room: 1.3, layers: [...arp(p, [0, 4, 7, 12], 0.07, "main", 0.22, 0.09, { lp: 3000 }), ...bells(p, [19], 0, 0.5, 0.05, 0.28)] }),
  event_missed: (p) => ({ layers: [...arp(p, [5, 0, -4], 0.11, "main", 0.25, 0.08, { lp: 1600 })] }),
  companion_join: (p) => ({ room: 1.2, layers: [...bells(p, [0, 7, 12], 0.08, 0.45, 0.07), tone("sine", hz(p, -12), 0.4, 0.06, { env: env(0.05, 0.35) })] }),
  companion_down: (p) => ({ layers: [
    tone("main", hz(p, 3), 0.18, 0.1, { lp: 1400 }),
    tone("main", hz(p, -2), 0.35, 0.1, { at: 0.16, lp: 1200, vib: [5, 20] }),
    tone("sine", 140, 0.25, 0.18, { f2: 70, glide: 0.2 }),
  ] }),
  companion_up: (p) => ({ layers: arp(p, [-5, 0, 7], 0.07, "main", 0.18, 0.08, { lp: 2600 }) }),
  // A phone: two short trills.
  phone_call: () => ({ layers: [
    tone("square", 1400, 0.18, 0.05, { lp: 4000, vib: [18, 60] }),
    tone("square", 1400, 0.18, 0.05, { at: 0.32, lp: 4000, vib: [18, 60] }),
    fm(700, 1.5, 1.5, 0.5, 0.03, { env: env(0.01, 0.5) }),
  ] }),
  // A new act of the story: a slow, wide chord.
  act_title: (p) => ({ room: 1.8, layers: [
    tone("main", hz(p, -12), 1.6, 0.1, { lp: 1400, env: env(0.15, 1.4) }),
    tone("main", hz(p, -5), 1.6, 0.08, { lp: 1600, env: env(0.25, 1.3) }),
    tone("main", hz(p, 0), 1.6, 0.08, { at: 0.2, lp: 1800, env: env(0.25, 1.3) }),
    ...bells(p, [12, 16, 19], 0.18, 1, 0.05, 0.5),
    tone("sine", hz(p, -24), 1.8, 0.16, { env: env(0.1, 1.6) }),
  ] }),

  /* stealth and moving */
  stealth_hidden: (p) => ({ layers: [tone("sine", hz(p, 0), 0.3, 0.05, { f2: hz(p, -5), glide: 0.25, env: env(0.04, 0.26) })] }),
  stealth_notice: (p) => ({ layers: [
    tone("main", hz(p, 7), 0.16, 0.08, { f2: hz(p, 12), glide: 0.14, lp: 2600 }),
    noise("bandpass", 2400, 0.12, 0.05, { q: 4 }),
  ] }),
  stealth_spotted: (p) => ({ room: 1.2, layers: [
    tone("square", hz(p, 12), 0.08, 0.1, { lp: 3200 }),
    tone("square", hz(p, 18), 0.25, 0.1, { at: 0.08, lp: 3200 }),
    tone("sine", 120, 0.3, 0.3, { f2: 60, glide: 0.25 }),
    noise("highpass", 3000, 0.12, 0.08),
  ] }),
  // Hands on a ledge: a short scuff.
  climb: () => ({ layers: [noise("bandpass", 1300, 0.06, 0.18, { q: 1.5 }), noise("bandpass", 900, 0.05, 0.14, { q: 1.5, at: 0.09 })] }),
  zip: () => ({ layers: [
    noise("bandpass", 2600, 0.6, 0.12, { f2: 3800, q: 8, env: env(0.05, 0.5) }),
    tone("sine", 900, 0.6, 0.03, { f2: 1300, glide: 0.5 }),
  ] }),
  secret_found: (p) => {
    // Climbs with how many of the set are found (strength = found / total).
    const step = Math.round(5 * (p.strength ?? 0));
    return { room: 1.4, layers: [
      ...bells(p, [12 + step, 19 + step, 24 + step], 0.06, 0.5, 0.07),
      noise("highpass", 6000, 0.3, 0.03, { env: env(0.05, 0.25) }),
    ] };
  },

  /* survival */
  need_low: (p) => {
    const s = 0.6 + 0.4 * (p.strength ?? 0);
    return { layers: [tone("sine", 150, 0.25, 0.25 * s, { f2: 110, glide: 0.2 }), tone("main", hz(p, -7), 0.25, 0.06 * s, { at: 0.06, lp: 1000 })] };
  },
  eat: () => ({ layers: [
    noise("bandpass", 1800, 0.05, 0.22, { q: 2 }),
    noise("bandpass", 1500, 0.05, 0.2, { q: 2, at: 0.11 }),
    tone("sine", 260, 0.12, 0.08, { at: 0.24, f2: 160, glide: 0.1 }),
  ] }),
  tame: (p) => ({ room: 1.3, layers: [...arp(p, [0, 4, 7], 0.08, "main", 0.25, 0.08, { lp: 2400 }), ...bells(p, [12, 16], 0.08, 0.6, 0.06, 0.24)] }),
  grown: (p) => ({ layers: [fm(hz(p, 19), 2, 1, 0.18, 0.04)] }),
  fish_cast: () => ({ layers: [
    noise("bandpass", 2200, 0.25, 0.08, { f2: 900, q: 2, env: env(0.02, 0.22) }),
    noise("lowpass", 700, 0.12, 0.14, { at: 0.3 }),
  ] }),
  // A bite: loud and quick, the player has a moment to press.
  fish_bite: (p) => ({ layers: [
    noise("lowpass", 900, 0.12, 0.3),
    tone("main", hz(p, 12), 0.1, 0.1, { lp: 3400 }),
    tone("main", hz(p, 12), 0.1, 0.1, { at: 0.12, lp: 3400 }),
  ] }),
  fish_catch: (p) => ({ room: 1.2, layers: [noise("lowpass", 1200, 0.2, 0.25, { f2: 400 }), ...bells(p, [7, 12, 16], 0.07, 0.45, 0.07, 0.1)] }),
  fish_miss: () => ({ layers: [noise("lowpass", 600, 0.18, 0.15), tone("sine", 300, 0.2, 0.06, { f2: 180, glide: 0.18 })] }),

  /* the city */
  job_start: (p) => ({ layers: [...arp(p, [-5, 0, 7], 0.08, "main", 0.2, 0.1, { lp: 2400 }), tone("sine", hz(p, -17), 0.3, 0.1)] }),
  job_step: (p) => ({ layers: [fm(hz(p, 19), 2, 1.2, 0.2, 0.06), fm(hz(p, 24), 2, 1.2, 0.2, 0.05, { at: 0.06 })] }),
  job_done: (p) => ({ room: 1.3, layers: [...arp(p, [0, 7, 12], 0.08, "main", 0.25, 0.1, { lp: 2800 }), noise("highpass", 5000, 0.08, 0.1, { at: 0.2 })] }),
  job_fail: (p) => ({ layers: [tone("main", hz(p, 0), 0.2, 0.1, { lp: 1500 }), tone("main", hz(p, -6), 0.45, 0.1, { at: 0.2, lp: 1300 })] }),
  property_buy: (p) => ({ room: 1.4, layers: [
    noise("highpass", 5000, 0.06, 0.2),
    ...arp(p, [0, 4, 7, 12], 0.07, "main", 0.3, 0.1, { lp: 3000 }, 0.04),
    ...bells(p, [19, 24], 0.1, 0.7, 0.06, 0.34),
  ] }),
  // Busted: a siren whoop and a heavy door.
  busted: (p) => ({ room: 1.4, layers: [
    tone("square", 900, 0.4, 0.1, { f2: 500, glide: 0.35, lp: 2600 }),
    noise("lowpass", 900, 0.3, 0.35, { at: 0.42, f2: 200 }),
    tone("sine", 90, 0.4, 0.4, { at: 0.42, f2: 45, glide: 0.3 }),
    tone("main", hz(p, -12), 0.8, 0.08, { at: 0.5, lp: 1200, env: env(0.02, 0.8) }),
  ] }),

  /* teaching */
  lesson: (p) => ({ layers: [fm(hz(p, 12), 2, 1, 0.25, 0.05), fm(hz(p, 19), 2, 1, 0.3, 0.05, { at: 0.08 })] }),
  lesson_done: (p) => ({ layers: bells(p, [12, 16, 19], 0.05, 0.3, 0.05) }),
};
