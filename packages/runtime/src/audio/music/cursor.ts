import type { MusicMood } from "@gen/spec";
import { composeSong, type NoteEvent, type Song } from "./compose";

export interface TimedNote extends NoteEvent {
  time: number;
  seconds: number;
  pass: number;
}

const PASS_VARIATIONS = 3;

export class SongCursor {
  readonly mood: MusicMood;
  readonly secPerBeat: number;
  readonly beatsPerBar: number;
  readonly lengthBeats: number;
  private songs = new Map<number, Song>();
  private anchor: number;
  private pass = 0;
  private index = 0;

  constructor(mood: MusicMood, private seed: number, startTime: number, startBeat = 0) {
    this.mood = mood;
    const first = this.song(0);
    this.secPerBeat = 60 / first.bpm;
    this.beatsPerBar = first.beatsPerBar;
    this.lengthBeats = first.lengthBeats;
    this.anchor = startTime - startBeat * this.secPerBeat;
    this.seekBeat(startBeat);
  }

  song(pass: number): Song {
    const key = pass % PASS_VARIATIONS;
    let s = this.songs.get(key);
    if (!s) {
      s = composeSong(this.mood, this.seed, key);
      this.songs.set(key, s);
    }
    return s;
  }

  private seekBeat(absBeat: number) {
    this.pass = Math.floor(absBeat / this.lengthBeats);
    const local = absBeat - this.pass * this.lengthBeats;
    const events = this.song(this.pass).events;
    this.index = events.findIndex((e) => e.beat >= local - 1e-9);
    if (this.index < 0) { this.pass++; this.index = 0; }
  }

  beatAt(time: number): number {
    return (time - this.anchor) / this.secPerBeat;
  }

  timeOfBeat(absBeat: number): number {
    return this.anchor + absBeat * this.secPerBeat;
  }

  nextBarTime(time: number): number {
    const bar = Math.ceil(this.beatAt(time) / this.beatsPerBar - 1e-9);
    return this.timeOfBeat(bar * this.beatsPerBar);
  }

  nextBeatTime(time: number): number {
    return this.timeOfBeat(Math.ceil(this.beatAt(time) - 1e-9));
  }

  sectionStartBeat(time: number): number {
    const beat = Math.max(0, this.beatAt(time));
    const sectionBeats = 8 * this.beatsPerBar;
    return Math.floor(beat / sectionBeats) * sectionBeats;
  }

  take(until: number): TimedNote[] {
    const out: TimedNote[] = [];
    for (;;) {
      const events = this.song(this.pass).events;
      if (this.index >= events.length) { this.pass++; this.index = 0; continue; }
      const e = events[this.index]!;
      const absBeat = this.pass * this.lengthBeats + e.beat;
      const time = this.timeOfBeat(absBeat);
      if (time >= until) break;
      out.push({ ...e, time, seconds: e.dur * this.secPerBeat, pass: this.pass });
      this.index++;
    }
    return out;
  }

  skipUntil(time: number) {
    this.take(time);
  }

  reanchor(time: number, beat: number) {
    this.anchor = time - beat * this.secPerBeat;
    this.seekBeat(beat);
  }
}
