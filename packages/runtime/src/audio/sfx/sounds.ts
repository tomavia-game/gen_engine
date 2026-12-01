/**
 * Sound recipes: every effect described as plain data layers (tones, filtered
 * noise, FM bells). Pure, so tests check every sound is defined and finite;
 * `render.ts` turns layers into Web Audio nodes, applying the kit.
 *
 * Frequencies are in Hz before the per-play pitch variation. Musical cues
 * (jingles, chimes) are built from `key`, the tonic of the music playing, so
 * they sit in tune with the score.
 */
import { midiToFreq } from "../theory";

export type Wave = "main" | "soft" | OscillatorType;

export interface Env {
  /** Attack seconds. */
  a: number;
  /** Hold at peak, seconds. */
  h?: number;
  /** Decay to silence, seconds. */
  d: number;
}

interface LayerBase {
  /** Start offset in seconds. */
  at?: number;
  env: Env;
  vol: number;
}
export interface ToneLayer extends LayerBase {
  k: "tone";
  wave: Wave;
  f: number;
  /** Glide target and time. */
  f2?: number;
  glide?: number;
  /** Vibrato: rate Hz, depth cents. */
  vib?: [number, number];
  /** Low-pass cutoff and optional sweep target. */
  lp?: number;
  lp2?: number;
  q?: number;
}
export interface NoiseLayer extends LayerBase {
  k: "noise";
  filter: BiquadFilterType;
  f: number;
  f2?: number;
  q?: number;
}
export interface FmLayer extends LayerBase {
  k: "fm";
  f: number;
  ratio: number;
  index: number;
  f2?: number;
}
export type Layer = ToneLayer | NoiseLayer | FmLayer;

export interface SoundParams {
  element?: string;
  /** 0..1, how big the moment is (damage, radius). */
  strength?: number;
  combo?: number;
  /** Currency streak count: climbs in pitch. */
  streak?: number;
  /** Tonic MIDI note of the current music, for jingles. */
  key?: number;
}

export interface SoundDef {
  layers: Layer[];
  /** Reverb send multiplier relative to the kit's. */
  room?: number;
}

export const SOUND_NAMES = [
  "hit", "crit", "kill", "player_hurt", "blocked", "enemy_death", "player_death", "spawn",
  "jump", "double_jump", "land", "dash", "wall_jump", "step", "ground_pound", "splash", "bounce",
  "swing", "thrust", "spin", "shot", "charge_shot", "bomb_throw", "boomerang", "orbit", "aura", "auto_shot", "heal_pulse",
  "enemy_attack", "enemy_shot", "tell", "boss_tell", "explosion",
  "pickup_currency", "pickup_heal", "pickup_key", "pickup_item", "pickup_quest", "pickup_ability", "pickup_upgrade",
  "pickup_weapon", "pickup_collectible",
  "obj_open", "obj_close", "obj_on", "obj_off", "obj_break", "obj_use",
  "checkpoint", "quest_start", "quest_advance", "quest_done", "toast", "banner", "hint",
  "dialogue_open", "dialogue_node", "dialogue_close",
  "boss_intro", "boss_phase", "boss_defeat", "wave_start", "wave_clear", "ability", "levelup", "upgrade",
  "area", "respawn", "win", "lose", "heartbeat",
  "ui_move", "ui_select", "ui_back", "pause", "blip",
] as const;
export type SoundName = (typeof SOUND_NAMES)[number];

/* ------------------------------------------------------------------ helpers */

const tone = (wave: Wave, f: number, d: number, vol: number, o: Partial<ToneLayer> = {}): ToneLayer =>
  ({ k: "tone", wave, f, vol, env: { a: 0.002, d }, ...o });
const noise = (filter: BiquadFilterType, f: number, d: number, vol: number, o: Partial<NoiseLayer> = {}): NoiseLayer =>
  ({ k: "noise", filter, f, vol, env: { a: 0.001, d }, ...o });
const fm = (f: number, ratio: number, index: number, d: number, vol: number, o: Partial<FmLayer> = {}): FmLayer =>
  ({ k: "fm", f, ratio, index, vol, env: { a: 0.002, d }, ...o });
const env = (a: number, d: number, h = 0): Env => ({ a, d, h });

/** Jingle register: the music's tonic placed in octave 5. */
const keyBase = (p: SoundParams) => 72 + (((p.key ?? 60) % 12) + 12) % 12;
const hz = (p: SoundParams, semis: number) => midiToFreq(keyBase(p) + semis);

/** An arpeggio of notes from the key, as tone layers. */
function arp(p: SoundParams, semis: number[], spacing: number, wave: Wave, d: number, vol: number, o: Partial<ToneLayer> = {}, at = 0): ToneLayer[] {
  return semis.map((s, i) => tone(wave, hz(p, s), d, vol, { at: at + i * spacing, lp: 4000, ...o }));
}
function bells(p: SoundParams, semis: number[], spacing: number, d: number, vol: number, at = 0): FmLayer[] {
  return semis.map((s, i) => fm(hz(p, s), 2, 1.2, d, vol, { at: at + i * spacing }));
}

const STREAK_STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];

function elementLayers(element: string | undefined, s: number): Layer[] {
  switch (element) {
    case "fire": return [noise("lowpass", 2200, 0.28, 0.28 * s, { f2: 500, env: env(0.005, 0.28) }), noise("highpass", 4000, 0.12, 0.08, { at: 0.03 })];
    case "ice": return [fm(1760, 2.76, 2.2, 0.3, 0.13), fm(2637, 2.76, 1.5, 0.22, 0.07, { at: 0.03 })];
    case "poison": return [tone("sine", 320, 0.22, 0.16, { f2: 180, glide: 0.2, vib: [16, 90] })];
    case "electric": return [noise("highpass", 3500, 0.12, 0.2), tone("sawtooth", 1400, 0.1, 0.07, { f2: 300, glide: 0.1, vib: [55, 400], lp: 5000 })];
    case "arcane": return [fm(880, 1.5, 2.5, 0.3, 0.14, { f2: 1320 })];
    default: return [];
  }
}

/* ------------------------------------------------------------------ recipes */

type Recipe = (p: SoundParams) => SoundDef;

const RECIPES: Record<SoundName, Recipe> = {
  hit: (p) => {
    const s = 0.7 + 0.3 * (p.strength ?? 0.5);
    return { layers: [
      tone("sine", 190, 0.12, 0.55 * s, { f2: 70, glide: 0.08 }),
      noise("bandpass", 2600, 0.06, 0.45 * s, { f2: 1200, q: 1 }),
      tone("main", 440, 0.05, 0.18, { f2: 180, glide: 0.05, lp: 3000 }),
      ...elementLayers(p.element, s),
    ] };
  },
  crit: (p) => ({ layers: [
    tone("sine", 220, 0.16, 0.65, { f2: 60, glide: 0.1 }),
    noise("bandpass", 3000, 0.08, 0.5, { f2: 1400, q: 0.9 }),
    tone("main", 900, 0.14, 0.14, { f2: 1500, glide: 0.04, lp: 5000 }),
    fm(2400, 2.01, 1, 0.18, 0.07, { at: 0.02 }),
    ...elementLayers(p.element, 1),
  ] }),
  kill: () => ({ layers: [
    tone("sine", 130, 0.26, 0.45, { f2: 40, glide: 0.22 }),
    noise("lowpass", 1100, 0.3, 0.3, { f2: 200 }),
    tone("soft", 1320, 0.14, 0.1, { at: 0.04, f2: 1760, glide: 0.05 }),
  ] }),
  player_hurt: () => ({ layers: [
    tone("main", 540, 0.2, 0.32, { f2: 210, glide: 0.14, lp: 2200 }),
    tone("sine", 150, 0.16, 0.5, { f2: 60, glide: 0.12 }),
    noise("bandpass", 1500, 0.1, 0.35, { q: 0.8 }),
  ] }),
  blocked: () => ({ layers: [
    fm(640, 3.1, 4, 0.18, 0.3),
    noise("highpass", 4200, 0.04, 0.25),
    tone("square", 1280, 0.05, 0.05, { lp: 6000 }),
  ] }),
  enemy_death: () => ({ layers: [
    noise("bandpass", 1300, 0.35, 0.32, { f2: 380, q: 0.7, env: env(0.005, 0.35) }),
    tone("sine", 320, 0.2, 0.22, { f2: 110, glide: 0.18 }),
  ] }),
  player_death: () => ({ room: 1.5, layers: [
    tone("main", 440, 1, 0.32, { f2: 110, glide: 0.9, lp: 1800, lp2: 500, env: env(0.01, 1) }),
    tone("sine", 90, 0.7, 0.45, { f2: 38, glide: 0.6 }),
    noise("lowpass", 700, 0.8, 0.2, { f2: 150 }),
  ] }),
  spawn: () => ({ layers: [
    noise("bandpass", 400, 0.2, 0.14, { f2: 1600, q: 1.5, env: env(0.08, 0.16) }),
    tone("sine", 300, 0.12, 0.07, { f2: 600, glide: 0.12, env: env(0.05, 0.1) }),
  ] }),

  jump: () => ({ layers: [
    tone("main", 260, 0.11, 0.16, { f2: 540, glide: 0.09, lp: 2500 }),
    tone("sine", 260, 0.1, 0.2, { f2: 540, glide: 0.09 }),
    noise("highpass", 2200, 0.04, 0.05),
  ] }),
  double_jump: () => ({ layers: [
    tone("main", 400, 0.12, 0.15, { f2: 800, glide: 0.08, lp: 3200 }),
    tone("sine", 400, 0.1, 0.16, { f2: 800, glide: 0.08 }),
    fm(1600, 2, 0.8, 0.1, 0.05, { at: 0.04 }),
  ] }),
  land: () => ({ layers: [
    tone("sine", 140, 0.08, 0.35, { f2: 60, glide: 0.06 }),
    noise("lowpass", 800, 0.07, 0.24),
  ] }),
  dash: () => ({ layers: [
    noise("bandpass", 600, 0.17, 0.34, { f2: 2800, q: 1.2, env: env(0.01, 0.16) }),
    tone("sine", 200, 0.1, 0.1, { f2: 420, glide: 0.1 }),
  ] }),
  wall_jump: () => ({ layers: [
    tone("main", 300, 0.1, 0.15, { f2: 620, glide: 0.09, lp: 2500 }),
    noise("bandpass", 1800, 0.06, 0.16, { q: 2 }),
  ] }),
  step: () => ({ layers: [
    noise("lowpass", 550, 0.035, 0.13),
    tone("sine", 115, 0.03, 0.08),
  ] }),
  ground_pound: () => ({ layers: [
    tone("sine", 120, 0.36, 0.7, { f2: 34, glide: 0.3 }),
    noise("lowpass", 1000, 0.35, 0.45, { f2: 150 }),
    tone("main", 82, 0.2, 0.16, { lp: 400 }),
  ] }),
  splash: () => ({ layers: [
    noise("bandpass", 2400, 0.3, 0.32, { f2: 700, q: 0.8, env: env(0.005, 0.3) }),
    noise("highpass", 5000, 0.2, 0.1),
    tone("sine", 600, 0.06, 0.08, { f2: 1400, glide: 0.05, at: 0.05 }),
    tone("sine", 750, 0.06, 0.06, { f2: 1600, glide: 0.05, at: 0.11 }),
  ] }),
  bounce: () => ({ layers: [
    tone("sine", 200, 0.22, 0.32, { f2: 900, glide: 0.15, vib: [12, 30] }),
    tone("main", 200, 0.18, 0.09, { f2: 900, glide: 0.15, lp: 2500 }),
  ] }),

  swing: (p) => {
    const c = Math.min(2, p.combo ?? 0);
    return { layers: [
      noise("bandpass", 900 + 400 * c, 0.13 + 0.03 * c, 0.34, { f2: 2600 + 700 * c, q: 1.4, env: env(0.015, 0.12 + 0.03 * c) }),
      tone("sine", 170 + 45 * c, 0.05, 0.08),
    ] };
  },
  thrust: () => ({ layers: [
    noise("bandpass", 2100, 0.08, 0.3, { f2: 1200, q: 2, env: env(0.005, 0.08) }),
    tone("main", 620, 0.06, 0.08, { f2: 300, glide: 0.06, lp: 2500 }),
  ] }),
  spin: () => ({ layers: [
    noise("bandpass", 900, 0.12, 0.28, { f2: 2400, q: 1.3, env: env(0.02, 0.1) }),
    noise("bandpass", 1300, 0.14, 0.28, { f2: 2900, q: 1.3, at: 0.09, env: env(0.02, 0.12) }),
  ] }),
  shot: () => ({ layers: [
    tone("main", 950, 0.1, 0.16, { f2: 300, glide: 0.1, lp: 3200 }),
    noise("highpass", 3000, 0.03, 0.12),
    tone("sine", 150, 0.05, 0.2, { f2: 80, glide: 0.05 }),
  ] }),
  charge_shot: () => ({ layers: [
    tone("sine", 170, 0.3, 0.5, { f2: 48, glide: 0.25 }),
    tone("main", 1300, 0.25, 0.2, { f2: 200, glide: 0.22, lp: 3500 }),
    noise("bandpass", 1500, 0.2, 0.25),
  ] }),
  bomb_throw: () => ({ layers: [
    noise("bandpass", 500, 0.2, 0.2, { f2: 1200, env: env(0.03, 0.18) }),
    tone("soft", 300, 0.1, 0.08, { f2: 500, glide: 0.1 }),
  ] }),
  boomerang: () => ({ layers: [
    tone("sine", 520, 0.35, 0.1, { vib: [14, 120], env: env(0.05, 0.3) }),
    noise("bandpass", 1500, 0.3, 0.12, { q: 3, env: env(0.05, 0.25) }),
  ] }),
  orbit: () => ({ layers: [fm(1400, 2, 1, 0.05, 0.07)] }),
  aura: () => ({ layers: [
    tone("sine", 220, 0.3, 0.18, { f2: 330, glide: 0.25, env: env(0.05, 0.28) }),
    noise("lowpass", 800, 0.3, 0.09, { env: env(0.05, 0.28) }),
  ] }),
  auto_shot: () => ({ layers: [tone("main", 1250, 0.05, 0.1, { f2: 620, glide: 0.05, lp: 4000 })] }),
  heal_pulse: (p) => ({ room: 1.4, layers: [
    ...arp(p, [0, 4, 7, 12], 0.06, "sine", 0.4, 0.12),
    noise("highpass", 6000, 0.4, 0.035, { env: env(0.1, 0.35) }),
  ] }),

  enemy_attack: () => ({ layers: [
    noise("bandpass", 700, 0.12, 0.22, { f2: 1400, q: 1, env: env(0.02, 0.11) }),
    tone("main", 160, 0.1, 0.1, { f2: 90, glide: 0.1, lp: 1200 }),
  ] }),
  enemy_shot: () => ({ layers: [
    tone("main", 520, 0.12, 0.12, { f2: 220, glide: 0.12, lp: 1800 }),
    noise("bandpass", 1500, 0.05, 0.07),
  ] }),
  tell: () => ({ layers: [
    tone("main", 420, 0.18, 0.13, { f2: 940, glide: 0.34, lp: 2200, env: env(0.03, 0.18, 0.2) }),
    tone("main", 424, 0.18, 0.1, { f2: 950, glide: 0.34, lp: 2200, env: env(0.03, 0.18, 0.2) }),
  ] }),
  boss_tell: () => ({ room: 1.3, layers: [
    tone("main", 200, 0.25, 0.16, { f2: 520, glide: 0.5, lp: 1600, env: env(0.04, 0.25, 0.3) }),
    tone("sine", 100, 0.25, 0.3, { f2: 260, glide: 0.5, env: env(0.04, 0.25, 0.3) }),
    noise("bandpass", 300, 0.5, 0.1, { f2: 1200, q: 2, env: env(0.2, 0.35) }),
  ] }),
  explosion: (p) => {
    const s = 0.6 + 0.4 * (p.strength ?? 0.5);
    const el: Layer[] = p.element === "ice" ? [fm(1500, 2.76, 3, 0.5, 0.1, { at: 0.02 })]
      : p.element === "electric" ? [noise("highpass", 3500, 0.3, 0.14)]
      : p.element === "poison" ? [tone("sine", 260, 0.4, 0.12, { vib: [14, 150] })]
      : p.element === "fire" ? [noise("highpass", 2500, 0.5, 0.1, { at: 0.05 })]
      : [];
    return { room: 1.3, layers: [
      tone("sine", 95, 0.6 * s + 0.1, 0.75, { f2: 30, glide: 0.5 }),
      noise("lowpass", 3200, 0.7 * s, 0.62, { f2: 180 }),
      noise("bandpass", 380, s, 0.24, { q: 0.5 }),
      noise("highpass", 3000, 0.3, 0.08, { at: 0.05 }),
      ...el,
    ] };
  },

  pickup_currency: (p) => {
    const step = STREAK_STEPS[Math.min(STREAK_STEPS.length - 1, p.streak ?? 0)]!;
    return { layers: [
      tone("main", hz(p, 12 + step), 0.08, 0.11, { lp: 5000 }),
      tone("main", hz(p, 19 + step), 0.16, 0.11, { at: 0.05, lp: 5000 }),
      tone("sine", hz(p, 31 + step), 0.12, 0.04, { at: 0.05 }),
    ] };
  },
  pickup_heal: (p) => ({ room: 1.3, layers: [
    ...arp(p, [0, 4, 7], 0.07, "sine", 0.3, 0.15),
    noise("highpass", 5000, 0.25, 0.03, { env: env(0.05, 0.2) }),
  ] }),
  pickup_key: (p) => ({ layers: [
    fm(hz(p, 16), 3.5, 1.5, 0.5, 0.12),
    fm(hz(p, 19), 3.5, 1.5, 0.5, 0.1, { at: 0.08 }),
    noise("highpass", 6000, 0.15, 0.05),
  ] }),
  pickup_item: () => ({ layers: [
    tone("sine", 600, 0.09, 0.18, { f2: 900, glide: 0.06 }),
    tone("main", 900, 0.1, 0.06, { lp: 3000 }),
  ] }),
  pickup_quest: (p) => ({ room: 1.3, layers: bells(p, [7, 12], 0.12, 0.6, 0.12) }),
  pickup_ability: (p) => ({ room: 1.3, layers: [...bells(p, [0, 7, 12, 16], 0.07, 0.6, 0.09), noise("bandpass", 2000, 0.4, 0.05, { f2: 6000, env: env(0.15, 0.3) })] }),
  pickup_upgrade: (p) => ({ layers: arp(p, [0, 4, 7, 12], 0.06, "main", 0.2, 0.1) }),
  pickup_weapon: () => ({ room: 1.2, layers: [
    fm(900, 3.01, 5, 0.5, 0.15),
    noise("highpass", 5000, 0.3, 0.1, { env: env(0.01, 0.3) }),
    tone("main", 300, 0.2, 0.06, { f2: 900, glide: 0.18, lp: 3000 }),
  ] }),
  pickup_collectible: (p) => ({ room: 1.4, layers: [fm(hz(p, 24), 2, 1.5, 0.4, 0.1), fm(hz(p, 28), 2, 1.5, 0.4, 0.08, { at: 0.07 })] }),

  obj_open: () => ({ layers: [
    noise("highpass", 3500, 0.02, 0.18),
    noise("bandpass", 500, 0.35, 0.16, { f2: 900, q: 4, env: env(0.05, 0.3) }),
    tone("soft", 180, 0.3, 0.07, { f2: 240, glide: 0.3, env: env(0.05, 0.25) }),
  ] }),
  obj_close: () => ({ layers: [
    tone("sine", 125, 0.15, 0.45, { f2: 60, glide: 0.12 }),
    noise("lowpass", 650, 0.1, 0.24),
  ] }),
  obj_on: () => ({ layers: [
    noise("highpass", 3000, 0.015, 0.28),
    tone("square", 1800, 0.02, 0.05, { lp: 5000 }),
    tone("main", 500, 0.1, 0.1, { at: 0.05, f2: 800, glide: 0.06, lp: 2500 }),
  ] }),
  obj_off: () => ({ layers: [
    noise("highpass", 3000, 0.015, 0.28),
    tone("square", 1500, 0.02, 0.05, { lp: 5000 }),
    tone("main", 800, 0.1, 0.1, { at: 0.05, f2: 480, glide: 0.06, lp: 2500 }),
  ] }),
  obj_break: () => ({ layers: [
    noise("bandpass", 1800, 0.25, 0.42, { q: 0.6 }),
    tone("sine", 160, 0.15, 0.32, { f2: 60, glide: 0.12 }),
    noise("highpass", 2500, 0.05, 0.2, { at: 0.04 }),
    noise("highpass", 3000, 0.05, 0.16, { at: 0.08 }),
    noise("bandpass", 2200, 0.06, 0.14, { at: 0.13, q: 2 }),
  ] }),
  obj_use: (p) => ({ layers: [fm(hz(p, 12), 2, 1, 0.3, 0.1), noise("lowpass", 1200, 0.15, 0.08, { env: env(0.02, 0.13) })] }),

  checkpoint: (p) => ({ room: 1.5, layers: [
    ...arp(p, [-12, -5, 0, 4], 0.04, "sine", 1, 0.08, { env: env(0.05, 1) }),
    fm(hz(p, 12), 2, 1.2, 0.8, 0.08, { at: 0.12 }),
  ] }),
  quest_start: (p) => ({ layers: arp(p, [-5, 0], 0.13, "main", 0.32, 0.12, { lp: 2000 }) }),
  quest_advance: (p) => ({ layers: bells(p, [7, 12], 0.09, 0.35, 0.08) }),
  quest_done: (p) => ({ room: 1.3, layers: [
    ...arp(p, [0, 4, 7], 0.1, "main", 0.16, 0.11, { lp: 2600 }),
    tone("main", hz(p, 12), 0.8, 0.12, { at: 0.32, lp: 2600, vib: [5, 10] }),
    ...arp(p, [-12, -8, -5], 0, "sine", 1, 0.05, { env: env(0.05, 1) }, 0.32),
  ] }),
  toast: (p) => ({ layers: bells(p, [12, 19], 0.07, 0.22, 0.07) }),
  banner: (p) => ({ room: 1.6, layers: [
    noise("lowpass", 300, 0.6, 0.1, { f2: 1200, env: env(0.4, 0.6) }),
    tone("sine", hz(p, -24), 1, 0.2, { env: env(0.3, 1) }),
    fm(hz(p, 7), 2, 1, 0.8, 0.07, { at: 0.45 }),
  ] }),
  hint: (p) => ({ layers: arp(p, [7, 4], 0.1, "sine", 0.25, 0.09) }),
  dialogue_open: (p) => ({ layers: [
    noise("bandpass", 800, 0.15, 0.07, { f2: 2000, env: env(0.05, 0.12) }),
    tone("sine", hz(p, 12), 0.12, 0.07, { at: 0.04 }),
  ] }),
  dialogue_node: () => ({ layers: [noise("bandpass", 3000, 0.02, 0.06, { q: 1.5 })] }),
  dialogue_close: (p) => ({ layers: [
    noise("bandpass", 2000, 0.15, 0.06, { f2: 800, env: env(0.03, 0.12) }),
    tone("sine", hz(p, 7), 0.1, 0.06),
  ] }),

  boss_intro: (p) => ({ room: 1.6, layers: [
    tone("sine", 62, 2, 0.65, { f2: 34, glide: 1.6 }),
    noise("lowpass", 420, 1.5, 0.34, { env: env(0.01, 1.5) }),
    ...[0, 1, 6].map((s) => tone("main", hz(p, s - 36), 1.8, 0.07, { lp: 900, lp2: 2400, env: env(0.5, 1.4) })),
    fm(hz(p, 1), 3.5, 2, 1.2, 0.08, { at: 0.9 }),
  ] }),
  boss_phase: () => ({ room: 1.3, layers: [
    tone("main", 110, 0.8, 0.15, { f2: 70, glide: 0.7, lp: 800, vib: [6, 40], env: env(0.05, 0.8) }),
    tone("main", 116, 0.8, 0.12, { f2: 72, glide: 0.7, lp: 800, env: env(0.05, 0.8) }),
    noise("bandpass", 500, 0.6, 0.2, { q: 0.8 }),
    tone("sine", 80, 0.4, 0.45, { f2: 40, glide: 0.3 }),
  ] }),
  boss_defeat: (p) => ({ room: 1.6, layers: [
    tone("sine", 72, 2.4, 0.65, { f2: 26, glide: 2 }),
    noise("lowpass", 2200, 2, 0.55, { f2: 100 }),
    ...arp(p, [-12, -8, -5, 0], 0.05, "main", 2, 0.06, { lp: 1800, env: env(0.3, 2) }, 0.8),
    ...arp(p, [-12, -5, 0], 0, "sine", 2, 0.06, { env: env(0.3, 2) }, 0.8),
  ] }),
  wave_start: (p) => ({ room: 1.2, layers: [
    tone("main", hz(p, -12), 0.7, 0.13, { lp: 1200, env: env(0.08, 0.7) }),
    tone("main", hz(p, -5), 0.7, 0.1, { lp: 1200, env: env(0.08, 0.7) }),
    tone("sine", 100, 0.3, 0.45, { f2: 50, glide: 0.25 }),
  ] }),
  wave_clear: (p) => ({ room: 1.2, layers: [...arp(p, [0, 4, 7, 12], 0.07, "main", 0.25, 0.1, { lp: 2800 }), ...bells(p, [24], 0, 0.6, 0.06, 0.3)] }),
  ability: (p) => ({ room: 1.5, layers: [
    ...arp(p, [0, 4, 7, 11, 14], 0.08, "main", 0.3, 0.09, { lp: 3000 }),
    ...arp(p, [-12, -5, 0, 4], 0, "sine", 1.2, 0.05, { env: env(0.2, 1.2) }, 0.4),
    noise("bandpass", 1500, 0.8, 0.06, { f2: 6000, env: env(0.3, 0.6) }),
  ] }),
  levelup: (p) => ({ room: 1.3, layers: [
    ...arp(p, [0, 4, 7, 12, 16, 19, 24], 0.05, "main", 0.2, 0.09, { lp: 3500 }),
    ...arp(p, [0, 4, 7, 12], 0, "sine", 0.9, 0.05, { env: env(0.02, 0.9) }, 0.35),
  ] }),
  upgrade: (p) => ({ layers: [...arp(p, [7, 12, 16], 0.06, "main", 0.2, 0.1, { lp: 3000 }), ...bells(p, [19], 0, 0.4, 0.05, 0.18)] }),
  area: (p) => ({ room: 1.5, layers: [
    noise("bandpass", 300, 1, 0.1, { f2: 900, q: 0.7, env: env(0.4, 0.6) }),
    tone("sine", hz(p, -24), 0.8, 0.12, { env: env(0.3, 0.8) }),
  ] }),
  respawn: (p) => ({ room: 1.4, layers: [
    tone("sine", 300, 0.5, 0.12, { f2: 900, glide: 0.6, env: env(0.1, 0.5) }),
    fm(hz(p, 12), 2, 1, 0.6, 0.08, { at: 0.5 }),
  ] }),
  win: (p) => ({ room: 1.4, layers: [
    ...arp(p, [0, 0, 0], 0.11, "main", 0.12, 0.12, { lp: 2600 }),
    tone("main", hz(p, 5), 0.3, 0.12, { at: 0.36, lp: 2600 }),
    tone("main", hz(p, 4), 0.3, 0.12, { at: 0.62, lp: 2600 }),
    tone("main", hz(p, 7), 1.6, 0.13, { at: 0.88, lp: 2600, vib: [5, 12], env: env(0.02, 1.6, 0.3) }),
    ...arp(p, [-12, -8, -5, 0], 0, "sine", 1.8, 0.05, { env: env(0.1, 1.8) }, 0.88),
  ] }),
  lose: (p) => ({ room: 1.5, layers: [
    tone("main", hz(p, -5), 0.45, 0.11, { lp: 1600, env: env(0.02, 0.45) }),
    tone("main", hz(p, -6), 0.45, 0.11, { at: 0.45, lp: 1600, env: env(0.02, 0.45) }),
    tone("main", hz(p, -7), 1.6, 0.11, { at: 0.9, lp: 1400, vib: [4.5, 30], env: env(0.02, 1.6, 0.2) }),
    ...arp(p, [-24, -21, -17], 0, "sine", 1.8, 0.06, { env: env(0.2, 1.8) }, 0.9),
  ] }),
  heartbeat: () => ({ layers: [
    tone("sine", 72, 0.13, 0.5, { f2: 45, glide: 0.1 }),
    noise("lowpass", 220, 0.08, 0.12),
    tone("sine", 62, 0.15, 0.38, { at: 0.17, f2: 40, glide: 0.12 }),
  ] }),

  ui_move: () => ({ layers: [tone("main", 1400, 0.03, 0.06, { lp: 4000 }), tone("sine", 1400, 0.03, 0.05)] }),
  ui_select: (p) => ({ layers: arp(p, [12, 19], 0.06, "main", 0.09, 0.09, { lp: 4000 }) }),
  ui_back: (p) => ({ layers: arp(p, [7, 0], 0.06, "main", 0.09, 0.08, { lp: 3000 }) }),
  pause: (p) => ({ layers: [...arp(p, [12, 7], 0.08, "sine", 0.15, 0.1), noise("bandpass", 1500, 0.12, 0.04, { f2: 600 })] }),
  blip: () => ({ layers: [tone("main", 880, 0.025, 0.045, { lp: 3000 })] }),
};

export function soundDef(name: SoundName, params: SoundParams = {}): SoundDef {
  return RECIPES[name](params);
}

/** Seconds until every layer of a sound has decayed (before kit scaling). */
export function soundLength(def: SoundDef): number {
  let end = 0;
  for (const l of def.layers) end = Math.max(end, (l.at ?? 0) + l.env.a + (l.env.h ?? 0) + l.env.d);
  return end;
}
