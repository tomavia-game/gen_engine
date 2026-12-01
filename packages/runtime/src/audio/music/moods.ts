/**
 * Musical material for the twelve moods in MUSIC_MOODS.
 *
 * Each mood is a small piece of hand-written music: tempo, key, scale, an
 * eight-bar A progression and an eight-bar B progression, plus rhythm patterns
 * for bass, pads, arpeggio and drums, and the rhythm cells a lead melody is
 * built from. `compose.ts` turns this into note events; the melody itself is
 * generated from the game's seed, so every game has its own tune over these
 * changes.
 *
 * Pattern strings have one character per sixteenth note (16 per 4/4 bar, 12 per
 * 3/4 bar).
 *   bass:  R root, 3 third, 5 fifth, 7 seventh, 8 octave, a approach to the next
 *          chord's root, - hold the previous note, . rest
 *   drums: X accent, x normal, g ghost, . rest
 *   arp/pad stabs: x play, . rest
 * Progressions are roman numerals relative to the tonic (see theory.parseChord);
 * a bar holding "IV V" splits evenly between two chords.
 * Lead `cells` are whole-bar rhythms in sixteenths; negative values are rests.
 */
import type { MusicMood } from "@gen/spec";
import type { ScaleName } from "../theory";

export type LeadInst = "flute" | "brass" | "bell" | "marimba" | "square" | "glass";
export type PadInst = "strings" | "warm" | "glass" | "dark" | "epiano";
export type BassInst = "round" | "pluck" | "synth" | "drone";
export type ArpInst = "pluck" | "bell" | "square" | "marimba";
export type DrumKit = "acoustic" | "soft" | "brush" | "machine" | "epic" | "eerie";
export type DrumVoice = "kick" | "snare" | "clap" | "hat" | "ohat" | "shaker" | "rim" | "tom" | "metal" | "boom";
export const DRUM_VOICES: readonly DrumVoice[] = ["kick", "snare", "clap", "hat", "ohat", "shaker", "rim", "tom", "metal", "boom"];

export type DrumPatterns = Partial<Record<DrumVoice, string>>;

export interface MoodDef {
  bpm: number;
  beatsPerBar: 3 | 4;
  /** MIDI note of the tonic in the lead's octave. */
  tonic: number;
  /** Scale melodies draw passing tones from. */
  scale: ScaleName;
  /** 0 straight, 1 full triplet swing on off-beat eighths. */
  swing: number;
  progA: string[];
  progB: string[];
  /** Where the A section's closing phrase lands: on the tonic, or left open on the chord root. */
  cadence: "tonic" | "open";
  bass: { inst: BassInst; A: string; B?: string };
  pad: { inst: PadInst; style: "sustain" | "pulse" | "stabs"; stabs?: string; lo: number; hi: number };
  arp: { inst: ArpInst; A: string | null; B: string | null; order: number[]; octave: number } | null;
  lead: {
    inst: LeadInst;
    cells: number[][];
    /** Semitones relative to the tonic. */
    lo: number;
    hi: number;
    /** Largest melodic leap in scale steps. */
    leap: number;
    /** Per bar of each eight-bar section: x plays, . rests. Cadence bars always play. */
    bars?: string;
  };
  drums: { kit: DrumKit; A: DrumPatterns; B?: DrumPatterns; fills: boolean } | null;
  /** Reverb and delay send, 0..1. */
  space: number;
  echo: number;
  /** Output trim so moods sit at the same loudness (measured offline). */
  gain: number;
}

export const MOODS: Record<MusicMood, MoodDef> = {
  adventurous: {
    bpm: 112, beatsPerBar: 4, tonic: 62, scale: "major", swing: 0,
    progA: ["I", "V", "vi", "IV", "I", "V", "IV V", "I"],
    progB: ["vi", "IV", "I", "V", "vi", "IV", "bVI bVII", "Vsus4 V"],
    cadence: "tonic",
    bass: { inst: "pluck", A: "R..R..R.R..R.5..", B: "R.R.R.R.R.R.R.5." },
    pad: { inst: "strings", style: "sustain", lo: -8, hi: 9 },
    arp: { inst: "pluck", A: "x.x.x.x.x.x.x.x.", B: "x.x.x.x.x.x.x.x.", order: [0, 1, 2, 3, 2, 1], octave: 0 },
    lead: {
      inst: "brass", lo: -3, hi: 14, leap: 4,
      cells: [[4, 2, 2, 4, 4], [2, 2, 2, 2, 8], [6, 2, 4, 4], [4, 4, 8], [3, 3, 2, 4, 4], [2, 2, 4, 2, 2, 4]],
    },
    drums: {
      kit: "acoustic", fills: true,
      A: { kick: "x.....x.x.......", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." },
      B: { kick: "x.....x.x.....x.", snare: "....x.......x..g", hat: "x.xxx.x.x.xxx.x.", ohat: "..............x." },
    },
    space: 0.25, echo: 0.12, gain: 1.02,
  },

  mysterious: {
    bpm: 84, beatsPerBar: 4, tonic: 64, scale: "minor", swing: 0,
    progA: ["i", "bVImaj7", "i", "bVII", "iv7", "bVImaj7", "bVII", "i"],
    progB: ["iv7", "iv7", "bIImaj7", "bIImaj7", "bVImaj7", "bVII", "iv7", "V7"],
    cadence: "tonic",
    bass: { inst: "round", A: "R.......R...5...", B: "R.....R.R...5..." },
    pad: { inst: "glass", style: "sustain", lo: -9, hi: 7 },
    arp: { inst: "bell", A: "x..x..x.x..x..x.", B: "x..x..x.x..x..x.", order: [0, 2, 1, 3, 2, 4], octave: 12 },
    lead: {
      inst: "bell", lo: -2, hi: 12, leap: 4, bars: "xx.xx.xx",
      cells: [[4, -4, 4, -4], [6, 2, -8], [8, -4, 4], [2, 2, -4, 8], [-4, 4, 8], [4, 4, -8]],
    },
    drums: {
      kit: "soft", fills: false,
      A: { kick: "x.........x.....", rim: "........x.......", shaker: "..x...x...x...x." },
      B: { kick: "x.........x.....", rim: "....x.......x...", shaker: "..x.x.x...x.x.x." },
    },
    space: 0.45, echo: 0.25, gain: 1.33,
  },

  cozy: {
    bpm: 76, beatsPerBar: 4, tonic: 65, scale: "major", swing: 0.5,
    progA: ["Imaj7", "vi7", "ii7", "V7", "Imaj7", "IVmaj7", "ii7 V7", "I6"],
    progB: ["IVmaj7", "iii7", "vi7", "I7", "IVmaj7", "iv6", "iii7 vi7", "ii7 V7"],
    cadence: "tonic",
    bass: { inst: "round", A: "R.......5.....3.", B: "R...5...R...a..." },
    pad: { inst: "epiano", style: "stabs", stabs: "x.....x...x.....", lo: -10, hi: 5 },
    arp: null,
    lead: {
      inst: "flute", lo: -1, hi: 12, leap: 3,
      cells: [[4, 2, 2, 8], [3, 1, 4, 8], [2, 2, 2, 2, 4, 4], [6, 2, 8], [4, 4, 4, 4], [4, 4, 8]],
    },
    drums: {
      kit: "brush", fills: false,
      A: { kick: "x.......x.......", snare: "....x.......x...", shaker: "x.x.x.x.x.x.x.x." },
      B: { kick: "x.......x.....x.", snare: "....x.......x..g", shaker: "x.x.x.x.x.x.x.x." },
    },
    space: 0.3, echo: 0.1, gain: 1.04,
  },

  tense: {
    bpm: 126, beatsPerBar: 4, tonic: 60, scale: "harmonicMinor", swing: 0,
    progA: ["i", "i", "bVI", "bVI", "iv", "iv", "V", "V"],
    progB: ["bVI", "bVII", "i", "i", "bVI", "bII", "V", "V"],
    cadence: "open",
    bass: { inst: "synth", A: "R.R.R.R.R.R.R.R.", B: "RRR.RRR.RRR.RR8." },
    pad: { inst: "dark", style: "sustain", lo: -9, hi: 7 },
    arp: { inst: "pluck", A: "x.x.x.x.x.x.x.x.", B: "xxxxxxxxxxxxxxxx", order: [0, 1, 2, 1], octave: 12 },
    lead: {
      inst: "glass", lo: -2, hi: 13, leap: 3, bars: "x.x.x.xx",
      cells: [[8, 8], [12, 4], [4, 4, 8], [-4, 4, 8], [16]],
    },
    drums: {
      kit: "machine", fills: true,
      A: { kick: "x...x...x...x...", hat: "..x...x...x...x.", clap: "....x.......x..." },
      B: { kick: "x...x...x...x.x.", hat: "gxgxgxgxgxgxgxgx", clap: "....x.......x..." },
    },
    space: 0.2, echo: 0.15, gain: 0.80,
  },

  eerie: {
    bpm: 58, beatsPerBar: 4, tonic: 61, scale: "phrygian", swing: 0,
    progA: ["i", "i", "bII", "bII", "viidim", "viidim", "i", "i"],
    progB: ["bVI", "bVI", "iv", "iv", "bII", "bII", "V", "V"],
    cadence: "tonic",
    bass: { inst: "drone", A: "R---------------" },
    pad: { inst: "dark", style: "sustain", lo: -10, hi: 6 },
    arp: { inst: "bell", A: "x.......x.......", B: "x...x...x...x...", order: [3, 1, 2, 0], octave: 12 },
    lead: {
      inst: "bell", lo: 0, hi: 15, leap: 5, bars: "x.x..x.x",
      cells: [[4, -12], [-8, 8], [2, -6, 8], [12, -4], [-4, 4, -8], [6, -2, 8]],
    },
    drums: {
      kit: "eerie", fills: false,
      A: { boom: "x...............", rim: "........x......." },
      B: { boom: "x.......x.......", rim: "x...x...x...x..." },
    },
    space: 0.6, echo: 0.3, gain: 1.53,
  },

  playful: {
    bpm: 120, beatsPerBar: 4, tonic: 67, scale: "major", swing: 0.35,
    progA: ["I", "IV", "I", "V7", "I", "IV", "ii V7", "I"],
    progB: ["vi", "ii", "V7", "I", "IV", "iv", "I V7", "V7"],
    cadence: "tonic",
    bass: { inst: "pluck", A: "R...5...R...5...", B: "R...5...R.3.5..." },
    pad: { inst: "epiano", style: "stabs", stabs: "..x...x...x...x.", lo: -12, hi: 2 },
    arp: null,
    lead: {
      inst: "marimba", lo: -3, hi: 12, leap: 4,
      cells: [[2, 2, 4, 2, 2, 4], [2, 2, 2, 2, 8], [4, 2, 2, 4, -4], [3, 3, 2, 8], [2, -2, 2, -2, 4, 4], [4, 4, 4, 4]],
    },
    drums: {
      kit: "soft", fills: true,
      A: { kick: "x.......x.......", rim: "....x.......x...", shaker: "..x...x...x...x." },
      B: { kick: "x.......x.x.....", rim: "....x.......x...", shaker: "x.x.x.x.x.x.x.x.", clap: "............x..." },
    },
    space: 0.15, echo: 0.1, gain: 1.43,
  },

  melancholy: {
    bpm: 72, beatsPerBar: 3, tonic: 69, scale: "minor", swing: 0,
    progA: ["i", "bVI", "bIII", "bVII", "iv", "bVI", "V7", "i"],
    progB: ["bVI", "bVII", "i", "i", "iv", "bVII", "bIIImaj7", "V7"],
    cadence: "tonic",
    bass: { inst: "round", A: "R.......5...", B: "R...5...8..." },
    pad: { inst: "strings", style: "sustain", lo: -14, hi: 2 },
    arp: { inst: "pluck", A: "x.x.x.x.x.x.", B: "x.x.x.x.x.x.", order: [0, 1, 2, 3, 2, 1], octave: 0 },
    lead: {
      inst: "flute", lo: -5, hi: 10, leap: 4,
      cells: [[6, 2, 4], [4, 4, 4], [8, 4], [2, 2, 2, 6], [4, 8], [6, 6]],
    },
    drums: null,
    space: 0.45, echo: 0.15, gain: 0.95,
  },

  epic: {
    bpm: 140, beatsPerBar: 4, tonic: 62, scale: "minor", swing: 0,
    progA: ["i", "bVI", "bIII", "bVII", "i", "bVI", "iv", "V"],
    progB: ["bVI", "bVII", "i", "i", "bVI", "bVII", "Vsus4", "V"],
    cadence: "open",
    bass: { inst: "pluck", A: "R.8.R.8.R.8.R.8.", B: "R.RRR.RRR.RRR.RR" },
    pad: { inst: "strings", style: "sustain", lo: -10, hi: 7 },
    arp: { inst: "pluck", A: "xxxxxxxxxxxxxxxx", B: "xxxxxxxxxxxxxxxx", order: [0, 1, 2, 1], octave: 0 },
    lead: {
      inst: "brass", lo: -3, hi: 14, leap: 4,
      cells: [[8, 4, 4], [4, 4, 8], [12, 4], [6, 2, 8], [4, 4, 4, 4], [3, 3, 2, 8]],
    },
    drums: {
      kit: "epic", fills: true,
      A: { kick: "x.....x...x.....", snare: "....X.......X...", hat: "x.x.x.x.x.x.x.x." },
      B: { kick: "x.....x...x...x.", snare: "....X.......X...", tom: "x..x..x...x.x.x.", hat: "x.x.x.x.x.x.x.x." },
    },
    space: 0.35, echo: 0.1, gain: 0.86,
  },

  frantic: {
    bpm: 164, beatsPerBar: 4, tonic: 64, scale: "minor", swing: 0,
    progA: ["i", "i", "bVII", "bVII", "bVI", "bVI", "V", "V"],
    progB: ["iv", "iv", "i", "i", "bII", "bII", "V", "V7"],
    cadence: "open",
    bass: { inst: "synth", A: "R.RR.RR.R.RR.RR.", B: "RRRRRRRRRRRRRRRR" },
    pad: { inst: "dark", style: "sustain", lo: -9, hi: 7 },
    arp: { inst: "square", A: "xxxxxxxxxxxxxxxx", B: "xxxxxxxxxxxxxxxx", order: [0, 1, 2, 3], octave: 12 },
    lead: {
      inst: "square", lo: -2, hi: 12, leap: 3,
      cells: [[2, 2, 2, 2, 4, 4], [4, 4, 4, 4], [2, 2, 4, 2, 2, 4], [8, 8], [4, 2, 2, 8]],
    },
    drums: {
      kit: "machine", fills: true,
      A: { kick: "x...x...x...x...", snare: "....x.......x...", hat: "XxxxXxxxXxxxXxxx" },
      B: { kick: "x...x...x...x.x.", snare: "....x..x....x...", hat: "XxxxXxxxXxxxXxxx", ohat: "..x...x...x...x." },
    },
    space: 0.15, echo: 0.08, gain: 0.87,
  },

  serene: {
    bpm: 64, beatsPerBar: 4, tonic: 63, scale: "majorPentatonic", swing: 0,
    progA: ["Iadd9", "Iadd9", "IVmaj7", "IVmaj7", "vi7", "iii7", "IVmaj7", "Iadd9"],
    progB: ["II", "II", "Imaj7", "Imaj7", "vi7", "vi7", "IVmaj7", "Vsus4"],
    cadence: "tonic",
    bass: { inst: "round", A: "R---------------", B: "R-------5-------" },
    pad: { inst: "glass", style: "sustain", lo: -10, hi: 7 },
    arp: { inst: "bell", A: "x..x..x...x..x..", B: "x..x..x...x..x..", order: [0, 2, 1, 3], octave: 12 },
    lead: {
      inst: "flute", lo: -1, hi: 14, leap: 4, bars: "x.xx.x.x",
      cells: [[8, 8], [12, 4], [4, 12], [-8, 8], [6, 2, 8]],
    },
    drums: null,
    space: 0.6, echo: 0.3, gain: 0.88,
  },

  triumphant: {
    bpm: 108, beatsPerBar: 4, tonic: 60, scale: "major", swing: 0,
    progA: ["I", "IV", "I", "V", "I", "IV", "bVI bVII", "I"],
    progB: ["IV", "V", "iii", "vi", "ii", "V", "IV", "Vsus4 V"],
    cadence: "tonic",
    bass: { inst: "pluck", A: "R.....R.R...5...", B: "R.R.R.R.R.R.R.5." },
    pad: { inst: "strings", style: "sustain", lo: -8, hi: 9 },
    arp: { inst: "pluck", A: null, B: "x.x.x.x.x.x.x.x.", order: [0, 1, 2, 1], octave: 12 },
    lead: {
      inst: "brass", lo: -1, hi: 16, leap: 5,
      cells: [[3, 1, 4, 8], [4, 2, 2, 8], [2, 2, 4, 4, 4], [8, 4, 4], [3, 1, 3, 1, 8], [4, 4, 4, 4]],
    },
    drums: {
      kit: "acoustic", fills: true,
      A: { kick: "x.......x.......", snare: "X.gxx.x.X.gxx.x." },
      B: { kick: "x.......x.......", snare: "X.x.X.x.X.xxX.x.", ohat: "x.......x......." },
    },
    space: 0.3, echo: 0.1, gain: 1.27,
  },

  mechanical: {
    bpm: 116, beatsPerBar: 4, tonic: 60, scale: "phrygian", swing: 0,
    progA: ["i", "i", "bII", "i", "i", "i", "bVII", "bII"],
    progB: ["iv", "iv", "bVI", "bVI", "i", "i", "bII", "V"],
    cadence: "open",
    bass: { inst: "synth", A: "RR.RR.R.RR.RR.R8", B: "R.RRR.RRR.RRR.R8" },
    pad: { inst: "dark", style: "stabs", stabs: "x.....x.....x...", lo: -9, hi: 6 },
    arp: { inst: "square", A: "x.xxx.xxx.xxx.xx", B: "x.xxx.xxx.xxx.xx", order: [0, 1, 0, 2], octave: 12 },
    lead: {
      inst: "square", lo: -2, hi: 12, leap: 3, bars: "x.x.x.xx",
      cells: [[2, 2, -4, 2, 2, -4], [4, -4, 4, -4], [2, -2, 2, -2, 8], [4, 4, -8]],
    },
    drums: {
      kit: "machine", fills: true,
      A: { kick: "x..x..x...x..x..", clap: "....x.......x...", hat: "x.xx.xx.x.xx.xx.", metal: "..x.......x....." },
      B: { kick: "x..x..x...x..x..", clap: "....x.......x...", hat: "x.xx.xx.x.xx.xx.", metal: "..x...x...x...x." },
    },
    space: 0.2, echo: 0.2, gain: 0.93,
  },
};
