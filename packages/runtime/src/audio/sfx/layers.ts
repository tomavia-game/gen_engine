/**
 * Builders for sound layers, shared by the classic recipes (sounds.ts) and the
 * open-world ones (openSounds.ts). Pure data.
 */
import { midiToFreq } from "../theory";
import type { Env, FmLayer, NoiseLayer, SoundParams, ToneLayer, Wave } from "./sounds";

export const tone = (wave: Wave, f: number, d: number, vol: number, o: Partial<ToneLayer> = {}): ToneLayer =>
  ({ k: "tone", wave, f, vol, env: { a: 0.002, d }, ...o });
export const noise = (filter: BiquadFilterType, f: number, d: number, vol: number, o: Partial<NoiseLayer> = {}): NoiseLayer =>
  ({ k: "noise", filter, f, vol, env: { a: 0.001, d }, ...o });
export const fm = (f: number, ratio: number, index: number, d: number, vol: number, o: Partial<FmLayer> = {}): FmLayer =>
  ({ k: "fm", f, ratio, index, vol, env: { a: 0.002, d }, ...o });
export const env = (a: number, d: number, h = 0): Env => ({ a, d, h });

/** Jingle register: the music's tonic placed in octave 5. */
export const keyBase = (p: SoundParams) => 72 + (((p.key ?? 60) % 12) + 12) % 12;
export const hz = (p: SoundParams, semis: number) => midiToFreq(keyBase(p) + semis);

/** An arpeggio of notes from the key, as tone layers. */
export function arp(p: SoundParams, semis: number[], spacing: number, wave: Wave, d: number, vol: number, o: Partial<ToneLayer> = {}, at = 0): ToneLayer[] {
  return semis.map((s, i) => tone(wave, hz(p, s), d, vol, { at: at + i * spacing, lp: 4000, ...o }));
}
export function bells(p: SoundParams, semis: number[], spacing: number, d: number, vol: number, at = 0): FmLayer[] {
  return semis.map((s, i) => fm(hz(p, s), 2, 1.2, d, vol, { at: at + i * spacing }));
}
