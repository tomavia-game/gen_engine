import { describe, expect, it } from "vitest";
import { MUSIC_MOODS, type MusicMood } from "@gen/spec";
import { chordPcs, parseChord, pc } from "../theory";
import { composeSong, songSeed, type NoteEvent, type Song } from "./compose";
import { SongCursor } from "./cursor";
import { MOODS } from "./moods";

const moods = Object.keys(MUSIC_MOODS) as MusicMood[];
const lead = (s: Song) => s.events.filter((e) => e.voice === "lead");
const barOf = (s: Song, e: NoteEvent) => Math.floor(e.beat / s.beatsPerBar + 1e-9);
const unswing = (s: Song, beat: number) => {
  const sw = MOODS[s.mood].swing / 6;
  const frac = beat % 1;
  return sw > 0 && Math.abs(frac - 0.5 - sw) < 1e-9 ? beat - sw : beat;
};

describe("mood material", () => {
  it.each(moods)("%s has valid progressions, patterns and cells", (mood) => {
    const d = MOODS[mood];
    const steps = d.beatsPerBar * 4;
    expect(d.progA).toHaveLength(8);
    expect(d.progB).toHaveLength(8);
    for (const bar of [...d.progA, ...d.progB]) for (const sym of bar.split(" ")) expect(() => parseChord(sym)).not.toThrow();
    for (const cell of d.lead.cells) expect(cell.reduce((a, b) => a + Math.abs(b), 0)).toBe(steps);
    for (const p of [d.bass.A, d.bass.B, d.arp?.A, d.arp?.B, d.pad.stabs]) if (p) expect(p).toHaveLength(steps);
    for (const set of [d.drums?.A, d.drums?.B]) for (const p of Object.values(set ?? {})) expect(p).toHaveLength(steps);
  });
});

describe("composeSong", () => {
  it.each(moods)("%s: notes are in range, on the grid and inside the song", (mood) => {
    const s = composeSong(mood, songSeed(1207, mood));
    expect(s.bars).toBe(32);
    expect(s.sections.map((x) => x.name).join("")).toBe("AABA");
    expect(s.events.length).toBeGreaterThan(100);
    for (const e of s.events) {
      expect(e.beat).toBeGreaterThanOrEqual(0);
      expect(e.beat).toBeLessThan(s.lengthBeats);
      expect(e.dur).toBeGreaterThan(0);
      expect(e.vel).toBeGreaterThan(0);
      expect(e.vel).toBeLessThanOrEqual(1);
      expect(Number.isFinite(e.midi)).toBe(true);
      // Every onset is on the sixteenth grid once swing is taken out.
      const steps = unswing(s, e.beat) * 4;
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6);
    }
    for (let i = 1; i < s.events.length; i++) expect(s.events[i]!.beat).toBeGreaterThanOrEqual(s.events[i - 1]!.beat);
    const d = MOODS[mood];
    for (const e of lead(s)) {
      expect(e.midi).toBeGreaterThanOrEqual(d.tonic + d.lead.lo);
      expect(e.midi).toBeLessThanOrEqual(d.tonic + d.lead.hi);
    }
  });

  it.each(moods)("%s: chords are the intended notes and pads voice them", (mood) => {
    const s = composeSong(mood, 1);
    const d = MOODS[mood];
    const written = [...d.progA, ...d.progA, ...d.progB, ...d.progA].flatMap((b) => b.split(" "));
    expect(s.chords.map((c) => c.symbol)).toEqual(written);
    for (const c of s.chords) {
      const want = chordPcs(parseChord(c.symbol), pc(d.tonic));
      expect(c.pcs).toEqual(want);
      // A four-voice pad holds every chord tone (a five-note chord drops its fifth).
      const have = new Set(c.voicing.map(pc));
      for (const p of want.length > 4 ? want.filter((_, i) => i !== 2) : want) expect(have.has(p)).toBe(true);
      for (const m of c.voicing) expect(want).toContain(pc(m));
    }
    // Pad notes sound the voicing of the chord at their onset.
    const pads = s.events.filter((e) => e.voice === "pad");
    for (const e of pads) {
      const c = s.chords.filter((x) => x.beat <= unswing(s, e.beat) + 1e-9).pop()!;
      expect(c.voicing).toContain(e.midi);
    }
  });

  it.each(moods)("%s: smooth voice leading between chords", (mood) => {
    const s = composeSong(mood, 3);
    let total = 0;
    for (let i = 1; i < s.chords.length; i++) {
      const a = s.chords[i - 1]!.voicing, b = s.chords[i]!.voicing;
      const moves = b.map((m, k) => Math.abs(m - a[k]!));
      expect(Math.max(...moves)).toBeLessThanOrEqual(7);
      total += moves.reduce((x, y) => x + y, 0) / moves.length;
    }
    expect(total / (s.chords.length - 1)).toBeLessThan(2.5);
  });

  it.each(moods)("%s: melody lands on chord tones on strong beats", (mood) => {
    const s = composeSong(mood, 9);
    const strong = lead(s).filter((e) => {
      const inBar = unswing(s, e.beat) - barOf(s, e) * s.beatsPerBar;
      return s.beatsPerBar === 3 ? inBar === 0 : inBar % 2 === 0;
    });
    expect(strong.length).toBeGreaterThan(0);
    for (const e of strong) {
      const c = s.chords.filter((x) => x.beat <= e.beat + 1e-9).pop()!;
      expect(c.pcs).toContain(pc(e.midi));
    }
  });

  it.each(moods.filter((m) => MOODS[m].cadence === "tonic"))("%s: the A section resolves to the tonic", (mood) => {
    const s = composeSong(mood, 11);
    for (const sec of s.sections.filter((x) => x.name === "A")) {
      const inSec = lead(s).filter((e) => barOf(s, e) >= sec.bar && barOf(s, e) < sec.bar + sec.bars);
      const last = inSec[inSec.length - 1]!;
      expect(pc(last.midi)).toBe(pc(MOODS[mood].tonic));
      expect(barOf(s, last)).toBe(sec.bar + 7);
    }
  });

  it("repeats its motif: phrase two opens with the rhythm of phrase one", () => {
    for (const mood of moods) {
      const d = MOODS[mood];
      if (d.lead.bars && (d.lead.bars[0] === "." || d.lead.bars[4] === ".")) continue;
      const s = composeSong(mood, 21);
      const rhythm = (bar: number) => lead(s).filter((e) => barOf(s, e) === bar).map((e) => +(e.beat - bar * s.beatsPerBar).toFixed(3));
      expect(rhythm(4), mood).toEqual(rhythm(0));
    }
  });

  it("is the same tune every time for a seed, and a different tune for another seed", () => {
    const a = composeSong("adventurous", songSeed(1207, "adventurous"));
    const b = composeSong("adventurous", songSeed(1207, "adventurous"));
    const c = composeSong("adventurous", songSeed(4481, "adventurous"));
    expect(a.events).toEqual(b.events);
    expect(lead(a).map((e) => e.midi)).not.toEqual(lead(c).map((e) => e.midi));
  });

  it("varies on repeat passes but keeps the theme", () => {
    const p0 = composeSong("epic", 5, 0), p1 = composeSong("epic", 5, 1);
    expect(lead(p0).filter((e) => e.beat < 16)).toEqual(lead(p1).filter((e) => e.beat < 16));
    expect(p0.events).not.toEqual(p1.events);
  });
});

describe("SongCursor", () => {
  it("returns notes at beat * secPerBeat from its anchor, in order, without drift across loops", () => {
    const cur = new SongCursor("frantic", 7, 10);
    const song = composeSong("frantic", 7, 0);
    const spb = 60 / song.bpm;
    const loopSec = song.lengthBeats * spb;
    const all = [] as ReturnType<SongCursor["take"]>;
    // Uneven chunks, like a timer firing irregularly.
    let t = 10;
    for (let i = 0; t < 10 + loopSec * 2.5; i++) { t += 0.017 + (i % 7) * 0.031; all.push(...cur.take(t)); }
    for (let i = 1; i < all.length; i++) expect(all[i]!.time).toBeGreaterThanOrEqual(all[i - 1]!.time);
    const first = all.filter((n) => n.pass === 0);
    expect(first.length).toBe(song.events.length);
    first.forEach((n, i) => expect(n.time).toBeCloseTo(10 + song.events[i]!.beat * spb, 9));
    // Second pass starts exactly one loop later.
    const second = all.filter((n) => n.pass === 1);
    expect(second[0]!.time).toBeCloseTo(10 + loopSec + composeSong("frantic", 7, 1).events[0]!.beat * spb, 9);
    expect(all.filter((n) => n.pass === 2).length).toBeGreaterThan(0);
  });

  it("chunk size does not change what is scheduled", () => {
    const a = new SongCursor("cozy", 3, 0), b = new SongCursor("cozy", 3, 0);
    const big = a.take(30);
    const small: typeof big = [];
    for (let t = 0.05; t <= 30 + 1e-9; t += 0.05) small.push(...b.take(Math.min(t, 30)));
    expect(small.map((n) => n.time)).toEqual(big.map((n) => n.time));
  });

  it("finds bar lines and resumes at a section start", () => {
    const cur = new SongCursor("adventurous", 1, 2);
    const bar = (60 / 112) * 4;
    expect(cur.nextBarTime(2 + 0.1)).toBeCloseTo(2 + bar, 9);
    expect(cur.nextBarTime(2)).toBeCloseTo(2, 9);
    expect(cur.sectionStartBeat(2 + bar * 9.5)).toBe(32);
    const resumed = new SongCursor("adventurous", 1, 100, 32);
    expect(resumed.take(100.001)[0]!.beat).toBe(32);
  });

  it("reanchor continues from a beat at a new time (pause and resume)", () => {
    const cur = new SongCursor("playful", 1, 0);
    cur.take(5);
    cur.reanchor(50, 8);
    const next = cur.take(51);
    expect(next[0]!.time).toBeCloseTo(50, 9);
    expect(next[0]!.beat).toBe(8);
  });
});
