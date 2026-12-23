import type { SfxKit } from "@gen/spec";

export interface Kit {
  main: OscillatorType;
  soft: OscillatorType;
  decay: number;
  attack: number;
  noiseShift: number;
  noiseVol: number;
  toneVol: number;
  drive: number;
  quantize: boolean;
  hollow: number;
  reverb: number;
  detune: number;
  fmIndex: number;
  bright: number;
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
