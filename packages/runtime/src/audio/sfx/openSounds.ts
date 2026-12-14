/**
 * Open-world sound recipes (docs/OPENWORLD.md, R2): vehicles, guns, the wanted
 * level, money, missions, races, the clock, mining, building and crafting. Same
 * plain-data layers as sounds.ts, rendered through the game's kit, so a city in
 * the chiptune kit still sounds like one game. Musical cues use `key`.
 */
import { arp, bells, env, fm, hz, noise, tone } from "./layers";
import type { Layer, SoundDef, SoundParams } from "./sounds";

export const OPEN_SOUND_NAMES = [
  "veh_enter", "veh_exit", "veh_wreck", "horn", "siren_on", "siren_off", "skid", "crash",
  "wanted_up", "wanted_down", "crime",
  "gunshot", "gun_auto", "gun_spray", "weapon_switch", "reload", "reloaded", "gun_empty",
  "cash_in", "cash_out", "rep_up", "rep_down",
  "mission_offer", "mission_start", "mission_pass", "mission_fail", "mission_retry",
  "race_gate", "race_finish",
  "clock_dawn", "clock_day", "clock_dusk", "clock_night", "discover", "save",
  "block_hit", "block_break", "block_place", "craft",
  "pickup_tool", "pickup_block", "pickup_material", "pickup_ammo", "pickup_vehicle", "pickup_blueprint",
] as const;
export type OpenSoundName = (typeof OPEN_SOUND_NAMES)[number];

/** Body of a block hit, by what the block is made of. */
function material(p: SoundParams, s: number): Layer[] {
  switch (p.material) {
    case "wood": return [
      tone("sine", 210, 0.09, 0.5 * s, { f2: 120, glide: 0.07 }),
      noise("bandpass", 900, 0.08, 0.4 * s, { q: 1.6 }),
      noise("bandpass", 2400, 0.04, 0.18 * s, { q: 3 }),
    ];
    case "metal": return [
      fm(1250, 3.7, 3, 0.35, 0.16 * s),
      noise("highpass", 3600, 0.05, 0.3 * s),
      tone("sine", 320, 0.06, 0.25 * s, { f2: 180, glide: 0.05 }),
    ];
    case "soft": return [
      noise("lowpass", 900, 0.12, 0.4 * s, { f2: 300 }),
      tone("sine", 140, 0.08, 0.25 * s, { f2: 80, glide: 0.06 }),
    ];
    default: return [
      noise("bandpass", 1700, 0.07, 0.45 * s, { q: 1.1 }),
      tone("sine", 170, 0.07, 0.4 * s, { f2: 90, glide: 0.05 }),
      noise("highpass", 4500, 0.03, 0.18 * s),
    ];
  }
}

/** A gunshot: crack, body and tail. `s` scales the calibre. */
function bang(s: number, tail = 0.35): Layer[] {
  return [
    noise("highpass", 2800, 0.03, 0.55, { env: env(0.0005, 0.03) }),
    noise("bandpass", 1100, 0.12 + 0.08 * s, 0.6, { f2: 400, q: 0.7, env: env(0.001, 0.12 + 0.08 * s) }),
    tone("sine", 120 + 40 * (1 - s), 0.12 + 0.06 * s, 0.6, { f2: 50, glide: 0.1 }),
    noise("lowpass", 1400, tail, 0.18, { f2: 300, at: 0.02, env: env(0.01, tail) }),
  ];
}

/** Crash loudness (0.5..1, from speed) from which glass breaks and metal scrapes: a hard crash, not a nudge. */
export const CRASH_GLASS_AT = 0.8;

/** A hard crash: glass shards scattering, a sprinkle of fragments and a scrape of metal. */
function crashGlass(s: number): Layer[] {
  return [
    fm(3200, 2.76, 1.5, 0.25, 0.09 * s, { at: 0.05 }),
    fm(4100, 2.76, 1.2, 0.2, 0.07 * s, { at: 0.09 }),
    fm(2700, 2.76, 1.6, 0.3, 0.06 * s, { at: 0.15 }),
    noise("highpass", 6000, 0.25, 0.14 * s, { at: 0.06, env: env(0.005, 0.25) }),
    noise("bandpass", 1100, 0.4, 0.16 * s, { q: 5, at: 0.06, f2: 700, env: env(0.02, 0.38) }),
  ];
}

type Recipe = (p: SoundParams) => SoundDef;

export const OPEN_RECIPES: Record<OpenSoundName, Recipe> = {
  /* vehicles */
  veh_enter: () => ({ layers: [
    tone("sine", 150, 0.1, 0.45, { f2: 70, glide: 0.08 }),
    noise("lowpass", 900, 0.08, 0.3),
    // The engine catching: a short rising growl.
    tone("sawtooth", 45, 0.5, 0.16, { at: 0.18, f2: 95, glide: 0.3, lp: 600, env: env(0.05, 0.45) }),
    noise("lowpass", 400, 0.4, 0.12, { at: 0.18, f2: 900, env: env(0.05, 0.35) }),
  ] }),
  veh_exit: () => ({ layers: [
    noise("highpass", 2400, 0.03, 0.15),
    tone("sine", 140, 0.12, 0.45, { at: 0.05, f2: 60, glide: 0.1 }),
    noise("lowpass", 800, 0.1, 0.28, { at: 0.05 }),
  ] }),
  veh_wreck: () => ({ room: 1.3, layers: [
    noise("lowpass", 1800, 0.9, 0.4, { f2: 400, env: env(0.15, 0.75) }),
    noise("bandpass", 600, 1.1, 0.25, { q: 0.6, env: env(0.3, 0.8) }),
    tone("sine", 70, 0.6, 0.35, { f2: 45, glide: 0.5, env: env(0.1, 0.5) }),
  ] }),
  horn: () => ({ layers: [
    // Two detuned reeds a minor third apart.
    tone("sawtooth", 392, 0.45, 0.22, { lp: 1800, env: env(0.01, 0.12, 0.3) }),
    tone("sawtooth", 466, 0.45, 0.2, { lp: 1800, env: env(0.01, 0.12, 0.3) }),
    tone("square", 196, 0.45, 0.08, { lp: 900, env: env(0.01, 0.12, 0.3) }),
  ] }),
  siren_on: () => ({ layers: [
    tone("square", 600, 0.7, 0.14, { f2: 1300, glide: 0.5, lp: 3200, env: env(0.02, 0.4, 0.3) }),
    tone("sine", 600, 0.7, 0.1, { f2: 1300, glide: 0.5, env: env(0.02, 0.4, 0.3) }),
  ] }),
  siren_off: () => ({ layers: [
    tone("square", 1100, 0.5, 0.1, { f2: 450, glide: 0.45, lp: 2600, env: env(0.01, 0.5) }),
  ] }),
  skid: () => ({ layers: [
    noise("bandpass", 2300, 0.55, 0.32, { f2: 1700, q: 6, env: env(0.03, 0.4, 0.15) }),
    noise("bandpass", 3400, 0.5, 0.16, { q: 9, env: env(0.05, 0.35, 0.1) }),
  ] }),
  crash: (p) => {
    const s = 0.5 + 0.5 * (p.strength ?? 0.5);
    return { room: 1.2, layers: [
      tone("sine", 90, 0.3 * s + 0.1, 0.7 * s, { f2: 40, glide: 0.25 }),
      noise("lowpass", 2600, 0.35 * s, 0.6 * s, { f2: 300 }),
      noise("bandpass", 3200, 0.25, 0.3 * s, { q: 2, at: 0.03 }),
      fm(820, 2.3, 4, 0.4, 0.08 * s, { at: 0.04 }),
      noise("highpass", 5000, 0.15, 0.15 * s, { at: 0.08 }),
      ...(s >= CRASH_GLASS_AT ? crashGlass(s) : []),
    ] };
  },

  /* crime */
  wanted_up: (p) => ({ room: 1.2, layers: [
    ...arp(p, [-12, -6, 0], 0.07, "main", 0.25, 0.12, { lp: 2400 }),
    tone("square", 880, 0.5, 0.08, { at: 0.22, f2: 1320, glide: 0.25, lp: 3000, env: env(0.02, 0.45) }),
    tone("sine", 90, 0.3, 0.35, { f2: 60, glide: 0.25 }),
  ] }),
  wanted_down: (p) => ({ layers: [...arp(p, [7, 4, 0], 0.08, "main", 0.25, 0.09, { lp: 2400 }), ...bells(p, [12], 0, 0.5, 0.05, 0.24)] }),
  crime: (p) => ({ layers: [
    tone("main", hz(p, -18), 0.35, 0.12, { lp: 1200, env: env(0.01, 0.35) }),
    tone("main", hz(p, -17), 0.35, 0.1, { lp: 1200, env: env(0.01, 0.35) }),
    noise("lowpass", 500, 0.2, 0.12),
  ] }),

  /* guns */
  gunshot: (p) => ({ room: 1.3, layers: bang(0.4 + 0.6 * (p.strength ?? 0.5)) }),
  gun_auto: () => ({ layers: bang(0.3, 0.12) }),
  gun_spray: () => ({ layers: [
    noise("bandpass", 700, 0.35, 0.45, { f2: 1400, q: 0.5, env: env(0.03, 0.3) }),
    noise("lowpass", 400, 0.35, 0.3, { env: env(0.02, 0.33) }),
    noise("highpass", 3000, 0.15, 0.08),
  ] }),
  weapon_switch: () => ({ layers: [
    noise("highpass", 3800, 0.025, 0.35),
    noise("bandpass", 1600, 0.04, 0.25, { q: 3, at: 0.06 }),
    tone("square", 900, 0.03, 0.05, { at: 0.06, lp: 4000 }),
  ] }),
  reload: () => ({ layers: [
    noise("bandpass", 1400, 0.05, 0.3, { q: 4 }),
    noise("bandpass", 900, 0.06, 0.3, { q: 3, at: 0.18 }),
    tone("sine", 300, 0.05, 0.12, { at: 0.18, f2: 200, glide: 0.04 }),
  ] }),
  reloaded: () => ({ layers: [
    noise("bandpass", 2200, 0.05, 0.32, { q: 3, f2: 1500 }),
    noise("bandpass", 1500, 0.06, 0.36, { q: 3, at: 0.09, f2: 2400 }),
    tone("square", 1400, 0.025, 0.05, { at: 0.12, lp: 5000 }),
  ] }),
  gun_empty: () => ({ layers: [noise("highpass", 3000, 0.02, 0.35), tone("square", 2100, 0.015, 0.06, { lp: 6000 })] }),

  /* economy and factions */
  cash_in: (p) => ({ layers: [
    noise("highpass", 5000, 0.06, 0.2),
    fm(hz(p, 24), 3.01, 2, 0.35, 0.1, { at: 0.04 }),
    fm(hz(p, 31), 3.01, 2, 0.45, 0.09, { at: 0.1 }),
    tone("sine", hz(p, 19), 0.2, 0.05, { at: 0.1 }),
  ] }),
  cash_out: (p) => ({ layers: [
    tone("main", hz(p, 7), 0.12, 0.08, { lp: 2400 }),
    tone("main", hz(p, 0), 0.18, 0.08, { at: 0.08, lp: 2000 }),
    noise("bandpass", 2600, 0.05, 0.1, { q: 3 }),
  ] }),
  rep_up: (p) => ({ layers: bells(p, [0, 4, 7], 0.07, 0.35, 0.07) }),
  rep_down: (p) => ({ layers: [...arp(p, [0, -5], 0.1, "main", 0.3, 0.09, { lp: 1600 }), tone("sine", 110, 0.3, 0.2, { f2: 80, glide: 0.25 })] }),

  /* missions */
  mission_offer: (p) => ({ room: 1.3, layers: [...bells(p, [7, 12], 0.12, 0.5, 0.08), noise("bandpass", 1500, 0.3, 0.04, { f2: 4000, env: env(0.1, 0.25) })] }),
  mission_start: (p) => ({ room: 1.2, layers: [
    ...arp(p, [-12, -5, 0], 0.09, "main", 0.3, 0.12, { lp: 2200 }),
    tone("sine", hz(p, -24), 0.6, 0.18, { env: env(0.02, 0.6) }),
  ] }),
  mission_pass: (p) => ({ room: 1.5, layers: [
    ...arp(p, [0, 4, 7, 12], 0.09, "main", 0.2, 0.12, { lp: 2800 }),
    tone("main", hz(p, 16), 1.2, 0.12, { at: 0.38, lp: 2800, vib: [5, 12], env: env(0.02, 1.2, 0.2) }),
    ...arp(p, [-12, -5, 0, 4], 0, "sine", 1.4, 0.05, { env: env(0.1, 1.4) }, 0.38),
    noise("highpass", 6000, 0.8, 0.03, { at: 0.38, env: env(0.2, 0.6) }),
  ] }),
  mission_fail: (p) => ({ room: 1.4, layers: [
    tone("main", hz(p, 0), 0.3, 0.11, { lp: 1600 }),
    tone("main", hz(p, -2), 0.3, 0.11, { at: 0.28, lp: 1500 }),
    tone("main", hz(p, -5), 1.1, 0.11, { at: 0.56, lp: 1300, vib: [4.5, 25], env: env(0.02, 1.1) }),
    tone("sine", hz(p, -29), 1.2, 0.2, { at: 0.56, env: env(0.1, 1.1) }),
  ] }),
  mission_retry: () => ({ layers: [
    noise("bandpass", 2400, 0.35, 0.18, { f2: 600, q: 1.2, env: env(0.05, 0.3) }),
    tone("sine", 900, 0.3, 0.08, { f2: 300, glide: 0.28 }),
  ] }),
  race_gate: (p) => {
    // Climbs with progress through the race (strength = i / of).
    const step = Math.round(7 * (p.strength ?? 0));
    return { layers: [fm(hz(p, 12 + step), 2, 1.4, 0.3, 0.1), tone("main", hz(p, 19 + step), 0.12, 0.08, { at: 0.05, lp: 4000 })] };
  },
  race_finish: (p) => ({ room: 1.4, layers: [
    ...arp(p, [12, 16, 19, 24], 0.06, "main", 0.3, 0.1, { lp: 3600 }),
    ...bells(p, [24, 28], 0.1, 0.8, 0.06, 0.24),
    noise("highpass", 4000, 0.5, 0.06, { at: 0.24, env: env(0.05, 0.45) }),
  ] }),

  /* the clock and the map */
  clock_dawn: (p) => ({ room: 1.4, layers: [
    fm(hz(p, 24), 1.5, 1.5, 0.12, 0.05, { f2: hz(p, 31) }),
    fm(hz(p, 28), 1.5, 1.5, 0.12, 0.04, { at: 0.15, f2: hz(p, 26) }),
    fm(hz(p, 31), 1.5, 1.5, 0.1, 0.04, { at: 0.28, f2: hz(p, 36) }),
    tone("sine", hz(p, -12), 1.2, 0.08, { env: env(0.4, 0.8) }),
  ] }),
  clock_day: (p) => ({ layers: bells(p, [12, 19], 0.15, 0.6, 0.05) }),
  clock_dusk: (p) => ({ room: 1.5, layers: [
    tone("sine", hz(p, -5), 1.4, 0.1, { env: env(0.4, 1) }),
    tone("sine", hz(p, -12), 1.4, 0.08, { env: env(0.4, 1) }),
    fm(hz(p, 7), 2, 1, 0.9, 0.04, { at: 0.4 }),
  ] }),
  clock_night: (p) => ({ room: 1.8, layers: [
    tone("main", hz(p, -24), 1.8, 0.1, { lp: 600, env: env(0.6, 1.2) }),
    tone("main", hz(p, -21), 1.8, 0.07, { lp: 600, env: env(0.6, 1.2) }),
    noise("bandpass", 4200, 1.2, 0.03, { q: 8, at: 0.5, env: env(0.3, 0.9) }),
  ] }),
  discover: (p) => ({ room: 1.4, layers: [
    ...bells(p, [12, 16, 19], 0.06, 0.6, 0.07),
    noise("bandpass", 2000, 0.5, 0.04, { f2: 6000, env: env(0.1, 0.4) }),
  ] }),
  save: (p) => ({ layers: [fm(hz(p, 19), 2, 1, 0.3, 0.06), tone("sine", hz(p, 12), 0.25, 0.05, { at: 0.08 })] }),

  /* blocks and crafting */
  block_hit: (p) => ({ layers: material(p, 0.7 + 0.3 * (p.strength ?? 0.5)) }),
  block_break: (p) => ({ room: 1.2, layers: [
    ...material(p, 1),
    noise("lowpass", p.material === "soft" ? 700 : 1600, 0.35, 0.35, { at: 0.05, f2: 250, env: env(0.01, 0.33) }),
    noise("bandpass", p.material === "wood" ? 900 : 2000, 0.08, 0.2, { at: 0.14, q: 2 }),
  ] }),
  block_place: (p) => ({ layers: [
    tone("sine", p.material === "metal" ? 260 : 150, 0.1, 0.45, { f2: 80, glide: 0.08 }),
    noise("lowpass", p.material === "soft" ? 600 : 1200, 0.08, 0.28),
  ] }),
  craft: (p) => ({ room: 1.2, layers: [
    noise("bandpass", 1800, 0.05, 0.3, { q: 2 }),
    noise("bandpass", 1700, 0.05, 0.28, { q: 2, at: 0.12 }),
    noise("bandpass", 1900, 0.05, 0.3, { q: 2, at: 0.24 }),
    ...bells(p, [12, 19], 0.06, 0.4, 0.07, 0.34),
  ] }),

  /* pickups of the open-world item kinds */
  pickup_tool: () => ({ layers: [fm(700, 3.5, 3, 0.3, 0.12), noise("highpass", 4000, 0.08, 0.12), tone("sine", 350, 0.1, 0.1, { f2: 520, glide: 0.08 })] }),
  pickup_block: () => ({ layers: [tone("sine", 180, 0.08, 0.3, { f2: 260, glide: 0.06 }), noise("lowpass", 900, 0.06, 0.15)] }),
  pickup_material: () => ({ layers: [tone("sine", 420, 0.07, 0.16, { f2: 620, glide: 0.05 }), noise("bandpass", 1200, 0.05, 0.12, { q: 2 })] }),
  pickup_ammo: () => ({ layers: [
    noise("bandpass", 3000, 0.03, 0.25, { q: 5 }),
    noise("bandpass", 2600, 0.03, 0.2, { q: 5, at: 0.05 }),
    noise("bandpass", 3400, 0.03, 0.2, { q: 5, at: 0.09 }),
  ] }),
  pickup_vehicle: (p) => ({ layers: [fm(hz(p, 24), 4.1, 2, 0.2, 0.08), fm(hz(p, 26), 4.1, 2, 0.2, 0.07, { at: 0.06 }), fm(hz(p, 24), 4.1, 2, 0.2, 0.06, { at: 0.12 })] }),
  pickup_blueprint: (p) => ({ layers: [noise("bandpass", 3000, 0.15, 0.12, { f2: 1500, q: 1, env: env(0.03, 0.12) }), ...bells(p, [7, 14], 0.08, 0.4, 0.07, 0.08)] }),
};
