/**
 * The four SFX kits from SFX_KITS. A kit does not pick different sounds; it
 * changes how every sound is rendered: oscillator shapes, envelope lengths,
 * noise colour, saturation, pitch stepping and room. So a game's whole sound
 * palette shifts together.
 */
import type { SfxKit } from "@gen/spec";

export interface Kit {
  /** Replaces the "main" waveform in recipes: the kit's characteristic tone. */
  main: OscillatorType;
  /** Replaces the "soft" waveform: rounder support tones. */
  soft: OscillatorType;
  /** Multiplies decay times. */
  decay: number;
  /** Multiplies attack times (floored at 1 ms). */
  attack: number;
  /** Multiplies noise filter frequencies. */
  noiseShift: number;
  noiseVol: number;
  toneVol: number;
  /** 0 clean; above 0 a tanh saturator after the voice. */
  drive: number;
  /** Chiptune: glides become semitone staircases and noise is periodic. */
  quantize: boolean;
  /** Eerie: a resonant band-pass blended in for a hollow tone. */
  hollow: number;
  /** Reverb send. */
  reverb: number;
  /** Cents of detune for a doubled oscillator, 0 for none. */
  detune: number;
  fmIndex: number;
  /** Multiplies tone low-pass cutoffs. */
  bright: number;
  /** Overall trim so kits sit at the same loudness (measured offline with dev-audio/render.mjs). */
  gain: number;
}

export const KITS: Record<SfxKit, Kit> = {
  soft: {
    main: "triangle", soft: "sine", decay: 1, attack: 1.3, noiseShift: 0.7, noiseVol: 0.85, toneVol: 1,
    drive: 0, quantize: false, hollow: 0, reverb: 0.14, detune: 5, fmIndex: 0.8, bright: 0.75, gain: 2.05,
  },
  crunchy: {
    main: "sawtooth", soft: "triangle", decay: 0.75, attack: 0.5, noiseShift: 1.3, noiseVol: 1.15, toneVol: 0.9,
    drive: 0.7, quantize: false, hollow: 0, reverb: 0.07, detune: 14, fmIndex: 1.3, bright: 1.4, gain: 1.12,
  },
  chiptune: {
    main: "square", soft: "triangle", decay: 0.85, attack: 0.3, noiseShift: 1, noiseVol: 0.8, toneVol: 0.75,
    drive: 0, quantize: true, hollow: 0, reverb: 0.04, detune: 0, fmIndex: 0, bright: 3, gain: 2.8,
  },
  eerie: {
    main: "sine", soft: "sine", decay: 1.7, attack: 2, noiseShift: 0.6, noiseVol: 0.9, toneVol: 1.1,
    drive: 0, quantize: false, hollow: 0.6, reverb: 0.45, detune: 9, fmIndex: 1.4, bright: 0.7, gain: 1.9,
  },
};
