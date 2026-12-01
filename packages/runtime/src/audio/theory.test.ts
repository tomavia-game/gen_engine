import { describe, expect, it } from "vitest";
import { chordPcs, localScale, nearestWithPc, noteName, parseChord, pc, voiceChord, SCALES } from "./theory";
import { Rng, hashString, mixSeed } from "./rng";

const names = (tonic: number, sym: string) => chordPcs(parseChord(sym), pc(tonic)).map((p) => noteName(60 + p).replace(/\d+$/, ""));

describe("parseChord", () => {
  it("builds diatonic and borrowed triads relative to the tonic", () => {
    expect(names(60, "I")).toEqual(["C", "E", "G"]);
    expect(names(60, "vi")).toEqual(["A", "C", "E"]);
    expect(names(57, "bVI")).toEqual(["F", "A", "C"]);
    expect(names(57, "bVII")).toEqual(["G", "B", "D"]);
    expect(names(62, "bIII")).toEqual(["F", "A", "C"]);
    expect(names(61, "bII")).toEqual(["D", "F#", "A"]);
    expect(names(57, "viidim")).toEqual(["Ab", "B", "D"]); // G# spelled flat
  });

  it("handles sevenths, sixths, suspensions and added ninths", () => {
    expect(names(60, "V7")).toEqual(["G", "B", "D", "F"]);
    expect(names(60, "ii7")).toEqual(["D", "F", "A", "C"]);
    expect(names(65, "Imaj7")).toEqual(["F", "A", "C", "E"]);
    expect(names(65, "iv6")).toEqual(["Bb", "C#", "F", "G"]);
    expect(names(62, "Vsus4")).toEqual(["A", "D", "E"]);
    expect(names(63, "Iadd9")).toEqual(["Eb", "G", "Bb", "F"]);
  });

  it("rejects typos", () => {
    expect(() => parseChord("X")).toThrow();
    expect(() => parseChord("Imaj9x")).toThrow();
  });
});

describe("voiceChord", () => {
  it("contains every chord tone of a four-note chord and stays in range", () => {
    const pcs = chordPcs(parseChord("V7"), 0);
    const v = voiceChord(pcs, null, 52, 72);
    expect(new Set(v.map(pc))).toEqual(new Set(pcs));
    for (const m of v) expect(m).toBeGreaterThanOrEqual(52);
    expect([...v].sort((a, b) => a - b)).toEqual(v);
  });

  it("moves each voice by small steps between neighbouring chords", () => {
    let prev: number[] | null = null;
    for (const sym of ["I", "V", "vi", "IV", "ii7", "V7", "I"]) {
      const v = voiceChord(chordPcs(parseChord(sym), 2), prev, 54, 72);
      if (prev) {
        const moves = v.map((m, i) => Math.abs(m - prev![i]!));
        expect(Math.max(...moves)).toBeLessThanOrEqual(5);
        expect(moves.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(9);
      }
      prev = v;
    }
  });
});

describe("localScale", () => {
  it("drops avoid notes over diatonic chords", () => {
    const cMajor = SCALES.major.map((s) => s);
    // F over C major is the classic avoid note.
    expect(localScale(cMajor, [0, 4, 7])).not.toContain(5);
    expect(localScale(cMajor, [0, 4, 7])).toEqual(expect.arrayContaining([0, 2, 4, 7, 9]));
  });

  it("keeps melodies off semitone clashes over borrowed chords", () => {
    const cMajor = SCALES.major.map((s) => s);
    // Ab major in C: no A, D, E or G natural rubbing against Ab, C, Eb.
    const ls = localScale(cMajor, [8, 0, 3]);
    expect(ls).toEqual(expect.arrayContaining([8, 0, 3]));
    for (const bad of [9, 2, 4, 7]) expect(ls).not.toContain(bad);
  });
});

describe("helpers", () => {
  it("nearestWithPc finds the closest octave", () => {
    expect(nearestWithPc(0, 65)).toBe(60);
    expect(nearestWithPc(7, 65)).toBe(67);
  });

  it("rng is deterministic and seeds mix", () => {
    const a = new Rng(5), b = new Rng(5);
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
    expect(new Rng(5).next()).not.toBe(new Rng(6).next());
    expect(mixSeed(1, 2)).not.toBe(mixSeed(2, 1));
    expect(hashString("cozy")).toBe(hashString("cozy"));
  });
});
