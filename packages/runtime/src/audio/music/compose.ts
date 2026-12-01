/**
 * Turns a mood's material and a seed into a song: a list of note events in
 * beats. Pure and deterministic, so the same game always plays the same tune
 * and the output can be unit-tested without Web Audio.
 *
 * Form: A A' B A'' (32 bars). Each eight-bar section is two four-bar phrases:
 * an antecedent ending on an open chord tone and a consequent that resolves.
 * Melodies are built from motifs (a one-bar rhythm plus a contour of scale
 * steps) that repeat, are sequenced over the next chord, and vary on reprise.
 */
import type { MusicMood } from "@gen/spec";
import { Rng, hashString, mixSeed } from "../rng";
import { SCALES, chordPcs, localScale, nearestWithPc, notesInRange, parseChord, pc, voiceChord } from "../theory";
import { MOODS, type DrumPatterns, type DrumVoice, type MoodDef } from "./moods";

export type Part = "bass" | "pad" | "arp" | "lead";
export type Voice = Part | DrumVoice;

export interface NoteEvent {
  voice: Voice;
  /** Start in beats from the start of the song. */
  beat: number;
  /** Length in beats. */
  dur: number;
  /** MIDI note. Drums use it as a pitch hint (toms). */
  midi: number;
  /** 0..1. */
  vel: number;
}

export interface ChordSlot {
  bar: number;
  /** Start in beats from the start of the song. */
  beat: number;
  beats: number;
  symbol: string;
  pcs: number[];
  voicing: number[];
}

export interface Section {
  name: "A" | "B";
  variation: number;
  bar: number;
  bars: number;
}

export interface Song {
  mood: MusicMood;
  bpm: number;
  beatsPerBar: number;
  bars: number;
  lengthBeats: number;
  tonic: number;
  sections: Section[];
  chords: ChordSlot[];
  events: NoteEvent[];
}

const FORM: { name: "A" | "B"; variation: number }[] = [
  { name: "A", variation: 0 },
  { name: "A", variation: 1 },
  { name: "B", variation: 0 },
  { name: "A", variation: 2 },
];
const SECTION_BARS = 8;
const LEGATO = 0.92;

interface Motif {
  /** Steps of each element; negative are rests. */
  rhythm: number[];
  /** Movement in local-scale steps between consecutive sounding notes. */
  moves: number[];
}

/** Seed for a mood in a game: per-game and per-mood, stable across plays. */
export function songSeed(gameSeed: number, mood: MusicMood): number {
  return mixSeed(gameSeed, hashString(mood));
}

/**
 * Compose one pass through the song. `pass` (0, 1, 2...) varies fills and
 * ornaments on repeats while keeping the themes, so a long loop does not tire.
 */
export function composeSong(mood: MusicMood, seed: number, pass = 0): Song {
  const def = MOODS[mood];
  const stepsPerBar = def.beatsPerBar * 4;
  const scale = SCALES[def.scale].map((s) => pc(def.tonic + s));
  const tonicPc = pc(def.tonic);

  // Chord timeline and voicings.
  const chords: ChordSlot[] = [];
  const sections: Section[] = [];
  let prevVoicing: number[] | null = null;
  FORM.forEach((f, si) => {
    const startBar = si * SECTION_BARS;
    sections.push({ name: f.name, variation: f.variation, bar: startBar, bars: SECTION_BARS });
    const prog = f.name === "A" ? def.progA : def.progB;
    for (let b = 0; b < SECTION_BARS; b++) {
      const symbols = prog[b]!.split(/\s+/);
      const beats = def.beatsPerBar / symbols.length;
      symbols.forEach((sym, k) => {
        const chord = parseChord(sym);
        const pcs = chordPcs(chord, tonicPc);
        const voicing = voiceChord(pcs, prevVoicing, def.tonic + def.pad.lo, def.tonic + def.pad.hi, 4);
        prevVoicing = voicing;
        chords.push({ bar: startBar + b, beat: (startBar + b) * def.beatsPerBar + k * beats, beats, symbol: sym, pcs, voicing });
      });
    }
  });

  const bars = FORM.length * SECTION_BARS;
  const lengthBeats = bars * def.beatsPerBar;
  const chordAt = (beat: number): ChordSlot => {
    let c = chords[0]!;
    for (const s of chords) if (s.beat <= beat + 1e-9) c = s; else break;
    return c;
  };
  const nextChord = (slot: ChordSlot): ChordSlot => chords[chords.indexOf(slot) + 1] ?? chords[0]!;

  const events: NoteEvent[] = [];
  const humanRng = new Rng(mixSeed(seed, 77, pass));
  const vel = (v: number) => Math.max(0.05, Math.min(1, v + humanRng.range(-0.05, 0.05)));

  writePad(def, chords, stepsPerBar, events, vel);
  writeBass(def, chords, sections, stepsPerBar, chordAt, nextChord, events, vel);
  writeArp(def, chords, sections, stepsPerBar, chordAt, events, vel);
  writeDrums(def, sections, stepsPerBar, seed, pass, events, vel);
  writeLead(def, sections, stepsPerBar, scale, tonicPc, chordAt, seed, pass, events);

  // Swing: delay off-beat eighths. Applied last so everything swings together.
  if (def.swing > 0) {
    for (const e of events) {
      if (Math.abs((e.beat % 1) - 0.5) < 1e-9) {
        const shift = def.swing / 6;
        e.beat += shift;
        e.dur = Math.max(0.05, e.dur - shift);
      }
    }
  }
  events.sort((a, b) => a.beat - b.beat || a.voice.localeCompare(b.voice) || a.midi - b.midi);
  return { mood, bpm: def.bpm, beatsPerBar: def.beatsPerBar, bars, lengthBeats, tonic: def.tonic, sections, chords, events };
}

/* ------------------------------------------------------------------- parts */

function writePad(def: MoodDef, chords: ChordSlot[], stepsPerBar: number, out: NoteEvent[], vel: (v: number) => number) {
  if (def.pad.style === "sustain") {
    for (const c of chords) {
      for (const m of c.voicing) out.push({ voice: "pad", beat: c.beat, dur: c.beats + 0.05, midi: m, vel: vel(0.55) });
    }
    return;
  }
  if (def.pad.style === "pulse") {
    for (const c of chords) {
      for (let b = 0; b < c.beats; b += 0.5) {
        for (const m of c.voicing) out.push({ voice: "pad", beat: c.beat + b, dur: 0.4, midi: m, vel: vel(b % 1 === 0 ? 0.55 : 0.4) });
      }
    }
    return;
  }
  const pattern = def.pad.stabs ?? "x...x...x...x...";
  const bars = Math.max(...chords.map((c) => c.bar)) + 1;
  for (let bar = 0; bar < bars; bar++) {
    const hits = hitSteps(pattern);
    hits.forEach((step, i) => {
      const beat = bar * def.beatsPerBar + step / 4;
      const len = ((hits[i + 1] ?? stepsPerBar) - step) / 4;
      const c = chords.filter((s) => s.beat <= beat + 1e-9).pop()!;
      for (const m of c.voicing) out.push({ voice: "pad", beat, dur: Math.min(len * 0.85, 1.5), midi: m, vel: vel(i === 0 ? 0.6 : 0.48) });
    });
  }
}

function writeBass(
  def: MoodDef, chords: ChordSlot[], sections: Section[], stepsPerBar: number,
  chordAt: (b: number) => ChordSlot, nextChord: (c: ChordSlot) => ChordSlot,
  out: NoteEvent[], vel: (v: number) => number,
) {
  const lo = def.tonic - 26;
  const bassRoot = (c: ChordSlot) => {
    let m = nearestWithPc(c.pcs[0]!, def.tonic - 20);
    if (m < lo) m += 12;
    return m;
  };
  for (const s of sections) {
    const pattern = s.name === "B" && def.bass.B ? def.bass.B : def.bass.A;
    for (let b = 0; b < s.bars; b++) {
      const bar = s.bar + b;
      let last: NoteEvent | null = null;
      for (let step = 0; step < stepsPerBar; step++) {
        const ch = pattern[step % pattern.length]!;
        const beat = bar * def.beatsPerBar + step / 4;
        if (ch === "-") { if (last) last.dur += 0.25; continue; }
        if (last) { last.dur *= LEGATO; last = null; }
        if (ch === ".") continue;
        const c = chordAt(beat);
        const root = bassRoot(c);
        const iv = parseChord(c.symbol).intervals;
        let midi = root;
        switch (ch) {
          case "3": midi = root + iv[1]!; break;
          case "5": midi = root + (iv[2] ?? 7); break;
          case "7": midi = root + (iv.find((i) => i === 10 || i === 11) ?? 10); break;
          case "8": midi = root + 12; break;
          case "a": {
            const target = bassRoot(nextChord(c));
            midi = target + (target > root ? -1 : 1);
            break;
          }
        }
        last = { voice: "bass", beat, dur: 0.25, midi, vel: vel(step === 0 ? 0.85 : step % 4 === 0 ? 0.72 : 0.6) };
        out.push(last);
      }
      if (last) last.dur *= LEGATO;
    }
  }
  void chords;
}

function writeArp(
  def: MoodDef, chords: ChordSlot[], sections: Section[], stepsPerBar: number,
  chordAt: (b: number) => ChordSlot, out: NoteEvent[], vel: (v: number) => number,
) {
  const arp = def.arp;
  if (!arp) return;
  for (const s of sections) {
    const pattern = s.name === "B" ? arp.B : arp.A;
    if (!pattern) continue;
    let k = 0;
    for (let b = 0; b < s.bars; b++) {
      const bar = s.bar + b;
      const hits = hitSteps(pattern);
      hits.forEach((step, i) => {
        const beat = bar * def.beatsPerBar + step / 4;
        const c = chordAt(beat);
        const v = [...c.voicing].sort((x, y) => x - y);
        const idx = arp.order[k++ % arp.order.length]!;
        const midi = (idx < v.length ? v[idx]! : v[idx - v.length]! + 12) + arp.octave;
        const len = Math.min(((hits[i + 1] ?? stepsPerBar) - step) / 4, 1);
        out.push({ voice: "arp", beat, dur: len * 0.9, midi, vel: vel(step % 4 === 0 ? 0.6 : 0.45) });
      });
    }
  }
  void chords;
}

function writeDrums(
  def: MoodDef, sections: Section[], stepsPerBar: number, seed: number, pass: number,
  out: NoteEvent[], vel: (v: number) => number,
) {
  const d = def.drums;
  if (!d) return;
  sections.forEach((s, si) => {
    const pats: DrumPatterns = s.name === "B" && d.B ? d.B : d.A;
    const rng = new Rng(mixSeed(seed, 31, pass, si));
    for (let b = 0; b < s.bars; b++) {
      const bar = s.bar + b;
      const isFillBar = d.fills && b === s.bars - 1;
      const fillFrom = stepsPerBar - 4;
      for (const [voice, pattern] of Object.entries(pats) as [DrumVoice, string][]) {
        for (let step = 0; step < stepsPerBar; step++) {
          if (isFillBar && step >= fillFrom && (voice === "snare" || voice === "tom" || voice === "clap")) continue;
          const ch = pattern[step % pattern.length]!;
          if (ch === ".") continue;
          const v = ch === "X" ? 1 : ch === "g" ? 0.35 : 0.75;
          out.push({ voice, beat: bar * def.beatsPerBar + step / 4, dur: 0.25, midi: 45, vel: vel(v) });
        }
      }
      if (isFillBar) {
        const base = bar * def.beatsPerBar + fillFrom / 4;
        const kind = rng.int(0, 2);
        if (kind === 0) {
          // Snare roll swelling into the downbeat.
          [0, 1, 2, 3].forEach((i) => out.push({ voice: "snare", beat: base + i / 4, dur: 0.25, midi: 45, vel: vel(0.45 + i * 0.15) }));
        } else if (kind === 1) {
          // Tom run downward.
          [50, 47, 45, 43].forEach((m, i) => out.push({ voice: "tom", beat: base + i / 4, dur: 0.25, midi: m, vel: vel(0.6 + i * 0.1) }));
        } else {
          out.push({ voice: "snare", beat: base, dur: 0.25, midi: 45, vel: vel(0.7) });
          out.push({ voice: "tom", beat: base + 0.5, dur: 0.25, midi: 47, vel: vel(0.75) });
          out.push({ voice: "tom", beat: base + 0.75, dur: 0.25, midi: 43, vel: vel(0.85) });
        }
      }
    }
  });
}

/* ------------------------------------------------------------------ melody */

function writeLead(
  def: MoodDef, sections: Section[], stepsPerBar: number, scale: number[], tonicPc: number,
  chordAt: (b: number) => ChordSlot, seed: number, pass: number, out: NoteEvent[],
) {
  const lo = def.tonic + def.lead.lo;
  const hi = def.tonic + def.lead.hi;
  const themeRng = new Rng(mixSeed(seed, 101));
  const cells = def.lead.cells;
  const longEnding = cells.filter((c) => c[c.length - 1]! >= 6);
  const cadenceCells = longEnding.length ? longEnding : [[4, 4, 8].map((x) => (x * stepsPerBar) / 16)];

  const makeMotif = (rng: Rng, climb = false): Motif => {
    const rhythm = rng.pick(cells);
    const n = rhythm.filter((r) => r > 0).length;
    return { rhythm, moves: genMoves(n, rng, def.lead.leap, climb) };
  };
  // Themes come from the seed alone: the same in every section and pass.
  const themes = {
    A: { m1: makeMotif(themeRng), m2: makeMotif(themeRng), m3: makeMotif(themeRng, true), c1: themeRng.pick(cadenceCells), c2: themeRng.pick(cadenceCells) },
    B: { m1: makeMotif(themeRng), m2: makeMotif(themeRng), m3: makeMotif(themeRng, true), c1: themeRng.pick(cadenceCells), c2: themeRng.pick(cadenceCells) },
  };

  const ctx: LeadCtx = { def, stepsPerBar, scale, lo, hi, chordAt };
  sections.forEach((s, si) => {
    const t = themes[s.name];
    const vrng = new Rng(mixSeed(seed, 211, si, s.variation, pass));
    const startTarget = s.name === "B" ? def.tonic + 7 : def.tonic + 2;
    const playBar = (b: number) => b === 3 || b === 7 || !def.lead.bars || def.lead.bars[b] !== ".";
    const barBeat = (b: number) => (s.bar + b) * def.beatsPerBar;

    const varied = (m: Motif): Motif => (s.variation > 0 ? varyMotif(m, vrng) : m);
    let last = startTarget;
    const plan: [number, () => void][] = [
      [0, () => { last = realize(ctx, t.m1, barBeat(0), last, out); }],
      [1, () => { last = realize(ctx, t.m1, barBeat(1), firstNoteOf(out, barBeat(0), last) + 2, out); }],
      [2, () => { last = realize(ctx, t.m2, barBeat(2), last, out); }],
      [3, () => { last = cadence(ctx, t.c1, barBeat(3), last, "half", tonicPc, out); }],
      [4, () => { last = realize(ctx, s.variation === 2 ? varied(t.m1) : t.m1, barBeat(4), firstNoteOf(out, barBeat(0), startTarget), out); }],
      [5, () => { last = realize(ctx, varied(t.m1), barBeat(5), firstNoteOf(out, barBeat(4), last) + 2, out); }],
      [6, () => { last = realize(ctx, varied(t.m3), barBeat(6), last, out); }],
      [7, () => {
        const kind = s.name === "B" ? "half" : def.cadence === "tonic" ? "full" : "open";
        last = cadence(ctx, t.c2, barBeat(7), last, kind, tonicPc, out);
      }],
    ];
    for (const [b, fn] of plan) {
      if (playBar(b)) fn();
    }
    // Phrase dynamics: swell toward the third bar of each phrase.
    for (const e of out) {
      if (e.voice !== "lead" || e.beat < barBeat(0) || e.beat >= barBeat(8)) continue;
      const inPhrase = ((e.beat - barBeat(0)) / def.beatsPerBar) % 4;
      e.vel = Math.min(1, e.vel * (0.85 + 0.1 * Math.sin((inPhrase / 4) * Math.PI)));
    }
  });
}

interface LeadCtx {
  def: MoodDef;
  stepsPerBar: number;
  scale: number[];
  lo: number;
  hi: number;
  chordAt: (beat: number) => ChordSlot;
}

function genMoves(n: number, rng: Rng, leap: number, climb: boolean): number[] {
  const moves: number[] = [0];
  let pendingRecover = 0;
  for (let i = 1; i < n; i++) {
    if (pendingRecover) { moves.push(pendingRecover); pendingRecover = 0; continue; }
    const dir = climb ? (rng.chance(0.8) ? 1 : -1) : rng.chance(0.5) ? 1 : -1;
    const kind = rng.weighted([["step", 55], ["same", 8], ["skip", 22], ["leap", 15]] as const);
    if (kind === "same") moves.push(0);
    else if (kind === "step") moves.push(dir);
    else if (kind === "skip") moves.push(dir * 2);
    else {
      const size = rng.int(3, Math.max(3, leap));
      moves.push(dir * size);
      // Fill the gap after a leap by stepping back the other way.
      pendingRecover = -dir;
    }
  }
  return moves;
}

/** A light variation: split a long note, or nudge one interval. */
function varyMotif(m: Motif, rng: Rng): Motif {
  const rhythm = [...m.rhythm];
  const moves = [...m.moves];
  if (rng.chance(0.5)) {
    const longIdx = rhythm.findIndex((r) => r >= 4 && r % 2 === 0);
    if (longIdx >= 0) {
      const half = rhythm[longIdx]! / 2;
      rhythm.splice(longIdx, 1, half, half);
      const soundingBefore = rhythm.slice(0, longIdx).filter((r) => r > 0).length;
      moves.splice(soundingBefore + 1, 0, rng.chance(0.5) ? 1 : -1);
    }
  } else if (moves.length > 2) {
    const i = rng.int(1, moves.length - 1);
    moves[i] = moves[i]! + (rng.chance(0.5) ? 1 : -1);
  }
  return { rhythm, moves };
}

function allowedNotes(ctx: LeadCtx, c: ChordSlot): number[] {
  return notesInRange(localScale(ctx.scale, c.pcs), ctx.lo, ctx.hi);
}

function nearestIndex(list: number[], midi: number): number {
  let best = 0;
  for (let i = 1; i < list.length; i++) if (Math.abs(list[i]! - midi) < Math.abs(list[best]! - midi)) best = i;
  return best;
}

function nearestChordTone(ctx: LeadCtx, c: ChordSlot, midi: number, prefer = 0): number {
  const tones = notesInRange(c.pcs, ctx.lo, ctx.hi);
  let best = tones[0]!;
  for (const t of tones) {
    const d = Math.abs(t - midi) - Math.abs(best - midi);
    if (d < 0 || (d === 0 && Math.sign(t - midi) === prefer)) best = t;
  }
  return best;
}

function isStrong(step: number, ctx: LeadCtx): boolean {
  return ctx.def.beatsPerBar === 3 ? step === 0 : step % 8 === 0;
}

/** Write a motif into the bar starting at `barStart`; returns the last pitch. */
function realize(ctx: LeadCtx, m: Motif, barStart: number, from: number, out: NoteEvent[]): number {
  let step = 0;
  let prev = from;
  let k = 0;
  for (const r of m.rhythm) {
    const len = Math.abs(r);
    if (r > 0) {
      const beat = barStart + step / 4;
      const c = ctx.chordAt(beat);
      const allowed = allowedNotes(ctx, c);
      let midi: number;
      if (k === 0) midi = nearestChordTone(ctx, c, prev);
      else {
        let idx = nearestIndex(allowed, prev) + m.moves[k]!;
        // Reflect off the range edges rather than clamping into a drone.
        if (idx < 0) idx = Math.min(allowed.length - 1, -idx);
        if (idx >= allowed.length) idx = Math.max(0, 2 * (allowed.length - 1) - idx);
        midi = allowed[idx]!;
        if (isStrong(step, ctx) || len >= 6) midi = nearestChordTone(ctx, c, midi, Math.sign(m.moves[k]!));
      }
      out.push({ voice: "lead", beat, dur: (len / 4) * LEGATO, midi, vel: isStrong(step, ctx) ? 0.8 : 0.68 });
      prev = midi;
      k++;
    }
    step += len;
  }
  return prev;
}

/**
 * A cadence bar: approach the goal by step and hold it. "full" lands on the
 * tonic, "half" on a non-root chord tone (a question), "open" on the chord root.
 */
function cadence(
  ctx: LeadCtx, rhythm: number[], barStart: number, from: number,
  kind: "full" | "half" | "open", tonicPc: number, out: NoteEvent[],
): number {
  const sounding = rhythm.filter((r) => r > 0).length;
  const lastStep = rhythm.slice(0, -1).reduce((a, r) => a + Math.abs(r), 0);
  const endChord = ctx.chordAt(barStart + lastStep / 4);
  let goalPc: number;
  if (kind === "full" && endChord.pcs.includes(tonicPc)) goalPc = tonicPc;
  else if (kind === "half") goalPc = endChord.pcs[1] ?? endChord.pcs[0]!;
  else goalPc = endChord.pcs[0]!;
  const goalCands = notesInRange([goalPc], ctx.lo, ctx.hi);
  const goal = goalCands[nearestIndex(goalCands, from)]!;
  const allowedEnd = allowedNotes(ctx, endChord);
  const gi = nearestIndex(allowedEnd, goal);
  // Approach from the side we are coming from, unless that runs out of range.
  let approachDir = from >= goal ? 1 : -1;
  const fits = (dir: number) => gi + dir * (sounding - 1) >= 0 && gi + dir * (sounding - 1) < allowedEnd.length;
  if (!fits(approachDir) && fits(-approachDir)) approachDir = -approachDir;
  let step = 0;
  let k = 0;
  let prev = from;
  for (const r of rhythm) {
    const len = Math.abs(r);
    if (r > 0) {
      const beat = barStart + step / 4;
      const toGo = sounding - 1 - k;
      let midi: number;
      if (toGo === 0) midi = goal;
      else {
        const c = ctx.chordAt(beat);
        const allowed = allowedNotes(ctx, c);
        const target = allowedEnd[Math.max(0, Math.min(allowedEnd.length - 1, gi + approachDir * toGo))]!;
        midi = allowed[nearestIndex(allowed, target)]!;
        if (isStrong(step, ctx)) midi = nearestChordTone(ctx, c, midi, -approachDir);
      }
      out.push({ voice: "lead", beat, dur: toGo === 0 ? (len / 4) * 0.98 : (len / 4) * LEGATO, midi, vel: toGo === 0 ? 0.75 : 0.7 });
      prev = midi;
      k++;
    }
    step += len;
  }
  return prev;
}

function firstNoteOf(out: NoteEvent[], barStart: number, fallback = 0): number {
  for (const e of out) if (e.voice === "lead" && e.beat >= barStart - 1e-9 && e.beat < barStart + 4) return e.midi;
  return fallback || out.filter((e) => e.voice === "lead").pop()?.midi || 0;
}

function hitSteps(pattern: string): number[] {
  const hits: number[] = [];
  for (let i = 0; i < pattern.length; i++) if (pattern[i] !== ".") hits.push(i);
  return hits;
}
