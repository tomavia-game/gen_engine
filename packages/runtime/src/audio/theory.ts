/**
 * Pitch, scale and chord helpers. Pure functions on MIDI numbers so the
 * composition can be unit-tested without Web Audio.
 */

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  majorPentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
} as const;
export type ScaleName = keyof typeof SCALES;

export const pc = (midi: number): number => ((midi % 12) + 12) % 12;
export const midiToFreq = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

const NOTE_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const noteName = (midi: number): string => `${NOTE_NAMES[pc(midi)]}${Math.floor(midi / 12) - 1}`;

export interface Chord {
  symbol: string;
  /** Semitones from the key's tonic to the chord root. */
  root: number;
  /** Semitones above the chord root, ascending, root first. */
  intervals: number[];
}

const NUMERALS: [string, number][] = [
  ["VII", 11], ["VI", 9], ["IV", 5], ["V", 7], ["III", 4], ["II", 2], ["I", 0],
];

/**
 * Parse a roman-numeral chord relative to the tonic: "I", "vi7", "bVImaj7",
 * "Vsus4", "IV6", "Iadd9", "viidim", "V7sus4". Uppercase is major, lowercase
 * minor; "b"/"#" shift the root. Throws on anything else so typos in mood
 * data fail tests instead of sounding wrong.
 */
export function parseChord(symbol: string): Chord {
  let s = symbol;
  let shift = 0;
  if (s.startsWith("b")) { shift = -1; s = s.slice(1); }
  else if (s.startsWith("#")) { shift = 1; s = s.slice(1); }
  let root = -1;
  let minor = false;
  for (const [num, semis] of NUMERALS) {
    if (s.startsWith(num)) { root = semis; s = s.slice(num.length); break; }
    const lower = num.toLowerCase();
    if (s.startsWith(lower)) { root = semis; minor = true; s = s.slice(lower.length); break; }
  }
  if (root < 0) throw new Error(`bad chord symbol: ${symbol}`);
  let third = minor ? 3 : 4;
  let fifth = 7;
  const extra: number[] = [];
  while (s.length) {
    const m = /^(maj7|dim|aug|sus2|sus4|add9|7|6|9)/.exec(s);
    if (!m) throw new Error(`bad chord suffix in ${symbol}`);
    switch (m[1]) {
      case "maj7": extra.push(11); break;
      case "7": extra.push(10); break;
      case "6": extra.push(9); break;
      case "9": extra.push(10, 14); break;
      case "add9": extra.push(14); break;
      case "dim": third = 3; fifth = 6; break;
      case "aug": third = 4; fifth = 8; break;
      case "sus2": third = 2; break;
      case "sus4": third = 5; break;
    }
    s = s.slice(m[1]!.length);
  }
  const intervals = [...new Set([0, third, fifth, ...extra])].sort((a, b) => a - b);
  return { symbol, root: (root + shift + 12) % 12, intervals };
}

/** Pitch classes of a chord in a key whose tonic has pitch class `tonicPc`. */
export function chordPcs(chord: Chord, tonicPc: number): number[] {
  return chord.intervals.map((i) => pc(tonicPc + chord.root + i));
}

/** All MIDI notes in [lo, hi] whose pitch class is in `pcs`, ascending. */
export function notesInRange(pcs: readonly number[], lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let m = lo; m <= hi; m++) if (pcs.includes(pc(m))) out.push(m);
  return out;
}

/**
 * Choose a voicing of `n` notes for the chord inside [lo, hi] that moves as
 * little as possible from `prev` (smooth voice leading). Every chord tone is
 * present when n allows; with more tones than voices, the fifth is dropped
 * first. Brute force over ascending combinations: the ranges are small.
 */
export function voiceChord(
  chordTones: readonly number[],
  prev: readonly number[] | null,
  lo: number,
  hi: number,
  n = 4,
): number[] {
  const rootPc = chordTones[0]!;
  // Which pitch classes must appear: all when they fit, else drop the fifth.
  let required = [...chordTones];
  if (required.length > n) required = required.filter((_, i) => i !== 2).slice(0, n);
  let pool = notesInRange(chordTones, lo, hi);
  // A narrow range may not hold enough distinct chord tones; widen upward.
  while (pool.length < n + 1 && hi - lo < 36) {
    hi += 2;
    pool = notesInRange(chordTones, lo, hi);
  }
  const center = prev && prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : (lo + hi) / 2;
  let best: number[] | null = null;
  let bestCost = Infinity;
  const pick: number[] = [];
  const rec = (start: number) => {
    if (pick.length === n) {
      const pcsHere = pick.map(pc);
      if (!required.every((r) => pcsHere.includes(r))) return;
      let cost = 0;
      if (prev && prev.length === n) {
        for (let i = 0; i < n; i++) cost += Math.abs(pick[i]! - prev[i]!);
      } else {
        const mean = pick.reduce((a, b) => a + b, 0) / n;
        cost += Math.abs(mean - center) * 2;
      }
      // Muddy close intervals low down, and doubled thirds, sound worse.
      for (let i = 1; i < n; i++) {
        const gap = pick[i]! - pick[i - 1]!;
        if (gap < 3 && pick[i - 1]! < 60) cost += 4;
        if (gap > 9) cost += (gap - 9) * 0.5;
        if (gap === 0) cost += 100;
      }
      const doubled = pcsHere.filter((p) => p !== rootPc && pcsHere.indexOf(p) !== pcsHere.lastIndexOf(p));
      cost += doubled.length * 1.5;
      if (cost < bestCost) { bestCost = cost; best = [...pick]; }
      return;
    }
    for (let i = start; i < pool.length; i++) {
      pick.push(pool[i]!);
      rec(i + 1);
      pick.pop();
    }
  };
  rec(0);
  if (!best) throw new Error(`cannot voice chord ${chordTones.join(",")} in ${lo}..${hi}`);
  return best;
}

/** The MIDI note with pitch class `p` closest to `target` (ties go down). */
export function nearestWithPc(p: number, target: number): number {
  const base = target - pc(target) + pc(p);
  const cands = [base - 12, base, base + 12];
  let best = cands[0]!;
  for (const c of cands) if (Math.abs(c - target) < Math.abs(best - target)) best = c;
  return best;
}

/**
 * Scale tones usable over a chord: the key's scale with chord tones added and
 * scale tones that clash with the chord removed (a semitone above any chord
 * tone, or a semitone either side of its third). This lets melodies pass over
 * borrowed chords such as bVI in a major key without sour notes.
 */
export function localScale(scalePcs: readonly number[], chordPcsList: readonly number[]): number[] {
  const third = chordPcsList[1]!;
  const set = new Set<number>(chordPcsList);
  // Over a borrowed chord the key's scale is unreliable: keep only tones that
  // sit at least a whole step from every chord tone.
  const borrowed = chordPcsList.some((c) => !scalePcs.includes(c));
  for (const s of scalePcs) {
    if (set.has(s)) continue;
    const semitoneFromAny = chordPcsList.some((c) => pc(s - c) === 1 || pc(c - s) === 1);
    if (borrowed && semitoneFromAny) continue;
    const clashAbove = chordPcsList.some((c) => pc(s - c) === 1);
    const nearThird = pc(s - third) === 1 || pc(third - s) === 1;
    if (!clashAbove && !nearThird) set.add(s);
  }
  return [...set].sort((a, b) => a - b);
}
