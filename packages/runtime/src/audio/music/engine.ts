/**
 * Real-time scheduler for the generative score. A look-ahead pump turns the
 * cursor's note events into synth voices slightly ahead of the audio clock.
 * Mood changes start the new mood on the current mood's next bar line and
 * cross-fade the two; a mood re-entered later resumes at the start of the
 * section it left, so explore music does not restart from bar one after every
 * fight.
 */
import type { MusicMood } from "@gen/spec";
import { makePingPong, makeReverb, type NoiseBank, type PingPong, type Reverb } from "../dsp";
import { SongCursor, type TimedNote } from "./cursor";
import { songSeed, type Part } from "./compose";
import { playArp, playBass, playDrum, playLead, playPad, type Inst } from "./instruments";
import { MOODS, type MoodDef } from "./moods";

/** Seconds of notes scheduled ahead of the clock. */
export const LOOKAHEAD = 0.3;
export const FADE_OUT = 1.6;
export const FADE_IN = 1.1;
/** Wait at most this long for a bar line before switching on a beat instead. */
const MAX_BAR_WAIT = 2.2;

type Channel = Part | "drums";
/** Level, reverb send (times mood space) and delay send (times mood echo) per part. */
const MIX: Record<Channel, [number, number, number]> = {
  bass: [0.4, 0.1, 0],
  pad: [1.15, 1, 0.15],
  arp: [2.4, 0.7, 0.8],
  lead: [1.25, 0.75, 1],
  drums: [0.75, 0.25, 0],
};

class MoodPlayer {
  readonly def: MoodDef;
  readonly cursor: SongCursor;
  readonly fader: GainNode;
  private chans = {} as Record<Channel, Inst>;
  stopAt = Infinity;

  constructor(
    private engine: MusicEngine, readonly mood: MusicMood, seed: number, start: number, startBeat: number,
  ) {
    const ctx = engine.ctx;
    this.def = MOODS[mood];
    this.cursor = new SongCursor(mood, seed, start, startBeat);
    // Three faders move together: the dry mix and this mood's reverb and delay
    // sends, so a cross-fade fades the wet signal with the dry one.
    this.fader = this.makeFader(engine.bus);
    const revFader = this.makeFader(engine.reverb.input);
    const dlyFader = this.makeFader(engine.delay.input);
    for (const ch of Object.keys(MIX) as Channel[]) {
      const [level, revAmt, dlyAmt] = MIX[ch];
      const strip = ctx.createGain();
      strip.gain.value = level * this.def.gain;
      strip.connect(this.fader);
      const rs = ctx.createGain();
      rs.gain.value = revAmt * this.def.space;
      strip.connect(rs).connect(revFader);
      const ds = ctx.createGain();
      ds.gain.value = dlyAmt * this.def.echo;
      strip.connect(ds).connect(dlyFader);
      this.chans[ch] = { ctx, dest: strip, noise: engine.noise };
    }
  }

  private faders: GainNode[] = [];
  private makeFader(dest: AudioNode): GainNode {
    const g = this.engine.ctx.createGain();
    g.gain.value = 0;
    g.connect(dest);
    this.faders.push(g);
    return g;
  }

  private ramp(from: number, to: number, at: number, dur: number) {
    for (const g of this.faders) {
      g.gain.cancelScheduledValues(at);
      g.gain.setValueAtTime(from, at);
      g.gain.linearRampToValueAtTime(to, at + dur);
    }
  }

  fadeIn(at: number, dur: number) {
    this.ramp(0, 1, at, dur);
  }

  fadeOut(at: number, dur: number) {
    this.ramp(1, 0, at, dur);
    this.stopAt = at + dur;
  }

  /** Jump straight to full level (used when resuming from pause). */
  settle(at: number) {
    this.ramp(1, 1, at, 0.01);
  }

  schedule(now: number, until: number) {
    const notes = this.cursor.take(Math.min(until, this.stopAt));
    for (const n of notes) {
      // After a stall (background tab), drop what should already have sounded.
      if (n.time < now - 0.02) continue;
      this.play(n);
    }
  }

  private play(n: TimedNote) {
    const d = this.def;
    const solo = this.engine.solo;
    if (solo && !solo.includes(n.voice === "bass" || n.voice === "pad" || n.voice === "arp" || n.voice === "lead" ? n.voice : "drums")) return;
    switch (n.voice) {
      case "bass": playBass(this.chans.bass, n, d.bass.inst); break;
      case "pad": playPad(this.chans.pad, n, d.pad.inst); break;
      case "arp": if (d.arp) playArp(this.chans.arp, n, d.arp.inst); break;
      case "lead": playLead(this.chans.lead, n, d.lead.inst); break;
      default: if (d.drums) playDrum(this.chans.drums, n, d.drums.kit);
    }
  }

  disconnect() {
    // An offline context renders after every call has been made, so a
    // disconnect would silence this player for the whole render. Its faders
    // are already at zero; leave it connected there.
    if (typeof OfflineAudioContext !== "undefined" && this.engine.ctx instanceof OfflineAudioContext) return;
    for (const g of this.faders) g.disconnect();
  }
}

export class MusicEngine {
  /** Music output, before volume, ducking and the master bus. */
  readonly out: GainNode;
  /** Where players and effect returns mix, before the tone shelf. */
  readonly bus: GainNode;
  readonly reverb: Reverb;
  readonly delay: PingPong;
  private players: MoodPlayer[] = [];
  private current: MoodPlayer | null = null;
  private target: MusicMood | null = null;
  private resumeAt = new Map<MusicMood, number>();
  private holdUntil = 0;
  private pausedAt: number | null = null;
  /** Dev bench only: play just these parts ("bass", "pad", "arp", "lead", "drums"). */
  solo: string[] | null = null;

  constructor(readonly ctx: BaseAudioContext, readonly noise: NoiseBank, private gameSeed: number) {
    this.out = ctx.createGain();
    this.reverb = makeReverb(ctx, 2.8, gameSeed ^ 0x2a, 0.75);
    this.delay = makePingPong(ctx, 0.4, 0.32);
    // A gentle lift above 4 kHz: the filtered voices are warm but can turn dull.
    this.bus = ctx.createGain();
    const air = ctx.createBiquadFilter();
    air.type = "highshelf";
    air.frequency.value = 4000;
    air.gain.value = 4;
    this.bus.connect(air).connect(this.out);
    this.reverb.output.connect(this.bus);
    this.delay.output.connect(this.bus);
  }

  get mood(): MusicMood | null {
    return this.target;
  }

  /** Tonic MIDI note of what is playing, for in-key jingles. */
  get tonic(): number {
    return this.current ? this.current.def.tonic : 60;
  }

  setMood(mood: MusicMood | null, now: number) {
    if (mood === this.target) return;
    this.target = mood;
    if (this.pausedAt !== null) return;
    const old = this.current;
    let start = now + 0.05;
    if (old) {
      const bar = old.cursor.nextBarTime(start);
      start = bar - now <= MAX_BAR_WAIT ? bar : old.cursor.nextBeatTime(start);
    }
    start = Math.max(start, this.holdUntil);
    if (old) {
      this.resumeAt.set(old.mood, old.cursor.sectionStartBeat(start));
      old.fadeOut(start, FADE_OUT);
    }
    if (!mood) { this.current = null; return; }
    const startBeat = this.resumeAt.get(mood) ?? 0;
    const p = new MoodPlayer(this, mood, songSeed(this.gameSeed, mood), start, startBeat);
    p.fadeIn(start, old ? FADE_IN : 0.4);
    this.delay.setTime(p.cursor.secPerBeat * 0.75, start);
    this.players.push(p);
    this.current = p;
  }

  /** Silence the score for `seconds` (for a stinger); the next setMood starts after it. */
  hush(now: number, seconds: number) {
    if (this.current) {
      this.resumeAt.set(this.current.mood, this.current.cursor.sectionStartBeat(now));
      this.current.fadeOut(now, 0.5);
    }
    this.current = null;
    this.target = null;
    this.holdUntil = now + seconds;
  }

  /** Schedule notes up to now + LOOKAHEAD. Call often (every frame and on a timer). */
  pump(now: number, lookahead = LOOKAHEAD) {
    if (this.pausedAt !== null) return;
    for (const p of this.players) p.schedule(now, now + lookahead);
    // Let tails ring before disconnecting a faded player.
    const done = this.players.filter((p) => p.stopAt + 3 < now);
    for (const p of done) p.disconnect();
    if (done.length) this.players = this.players.filter((p) => !done.includes(p));
  }

  pause(now: number) {
    if (this.pausedAt !== null) return;
    this.pausedAt = now;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(0, now + 0.15);
    // Finish any cross-fade so resuming has one clean player.
    for (const p of this.players) if (p !== this.current) p.disconnect();
    this.players = this.current ? [this.current] : [];
  }

  resume(now: number) {
    if (this.pausedAt === null) return;
    const pausedAt = this.pausedAt;
    this.pausedAt = null;
    const start = now + 0.1;
    if (this.current) {
      // Continue from the beat where we paused; notes scheduled into the fade are replayed.
      const beat = Math.max(0, Math.ceil(this.current.cursor.beatAt(pausedAt) - 1e-6));
      this.current.cursor.reanchor(start, beat);
      this.current.settle(start);
      this.current.stopAt = Infinity;
    }
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(0, now);
    this.out.gain.linearRampToValueAtTime(1, start + 0.3);
    // A mood requested while paused starts now.
    if (this.target && this.target !== this.current?.mood) {
      const want = this.target;
      this.target = this.current?.mood ?? null;
      this.setMood(want, start);
    }
  }

  stop(now: number) {
    for (const p of this.players) p.fadeOut(now, 0.2);
    this.current = null;
    this.target = null;
  }
}
