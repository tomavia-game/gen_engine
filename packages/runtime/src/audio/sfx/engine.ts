/**
 * Plays sound calls: applies seeded pitch and timing variation, asks the voice
 * allocator for room, renders the sound with the game's kit, and routes it
 * through a stereo panner into the SFX bus and its room reverb.
 */
import type { SfxKit } from "@gen/spec";
import { makeReverb, type NoiseBank } from "../dsp";
import { Rng } from "../rng";
import { KITS, type Kit } from "./kits";
import type { SfxCall } from "./mapping";
import { renderSound } from "./render";
import { soundDef, soundLength, type SoundName } from "./sounds";
import { VoiceAllocator } from "./voices";
import { Ducker } from "./duck";

/** Semitones of random detune per play, by sound. Musical cues stay in tune. */
const PITCH_SPREAD: Partial<Record<SoundName, number>> = {
  hit: 1.2, crit: 0.8, kill: 0.8, step: 2, land: 1, jump: 0.6, swing: 0.8, thrust: 0.8, spin: 0.6, shot: 1,
  enemy_shot: 1, enemy_attack: 1, explosion: 1, blocked: 1, obj_break: 1.2, enemy_death: 1.2, splash: 1,
  dash: 0.8, ground_pound: 0.6, auto_shot: 1, orbit: 1, blip: 1.5, player_hurt: 0.5, spawn: 1, bounce: 0.5,
};
const DEFAULT_SPREAD = 0;
/** Upper bound of random start offset, seconds. Keeps rapid repeats from phasing. */
const MAX_JITTER = 0.006;

export class SfxEngine {
  readonly out: GainNode;
  private kit: Kit;
  private rng: Rng;
  private voices = new VoiceAllocator();
  private live = new Map<number, { gain: GainNode; end: number }>();
  private reverbSend: GainNode;
  /** Every voice but a ducking one goes through this bus, so a blast can turn the rest down. */
  private bus: GainNode;
  private ducker: Ducker;

  constructor(private ctx: BaseAudioContext, private noise: NoiseBank, kit: SfxKit, seed: number) {
    this.kit = KITS[kit] ?? KITS.soft;
    this.rng = new Rng(seed);
    this.out = ctx.createGain();
    this.out.gain.value = this.kit.gain;
    this.bus = ctx.createGain();
    this.bus.connect(this.out);
    this.ducker = new Ducker(this.bus.gain);
    const rev = makeReverb(ctx, kit === "eerie" ? 2.6 : 1.3, seed ^ 0x5f, 0.5);
    this.reverbSend = rev.input;
    rev.output.connect(this.out);
  }

  setKit(kit: SfxKit) {
    this.kit = KITS[kit] ?? KITS.soft;
    this.out.gain.value = this.kit.gain;
  }

  /** Play a call at audio time `when`. Returns false when merged or dropped by the voice limiter. */
  play(c: SfxCall, when: number): boolean {
    const def = soundDef(c.sound, c.params);
    const t = when + (c.delay ?? 0) + this.rng.range(0, MAX_JITTER);
    const len = soundLength(def) * this.kit.decay + 0.1;
    const verdict = this.voices.request(c.sound, c.priority, t, t + len);
    for (const s of verdict.steal) this.fade(s.id, when);
    if (!verdict.ok) return false;

    const spread = PITCH_SPREAD[c.sound] ?? DEFAULT_SPREAD;
    const pitch = Math.pow(2, this.rng.range(-spread, spread) / 12);
    const v = renderSound(this.ctx, def, this.kit, this.noise, t, pitch, this.rng);
    v.out.gain.value = c.vol * verdict.gain * (1 + this.rng.range(-0.06, 0.06));
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, c.pan));
    v.out.connect(pan).connect(c.duck ? this.out : this.bus);
    if (c.duck) this.ducker.duck(t, c.duck.db, c.duck.s);
    const send = this.ctx.createGain();
    send.gain.value = Math.min(0.9, this.kit.reverb * (def.room ?? 1));
    pan.connect(send).connect(this.reverbSend);
    // Handles for stealing; finished ones are dropped lazily. Nodes free themselves after stop().
    for (const [id, l] of this.live) if (l.end < when) this.live.delete(id);
    this.live.set(verdict.id, { gain: v.out, end: v.end });
    return true;
  }

  private fade(id: number, at: number) {
    const l = this.live.get(id);
    if (!l) return;
    l.gain.gain.cancelScheduledValues(at);
    l.gain.gain.setTargetAtTime(0, at, 0.012);
    this.live.delete(id);
  }

  stopAll(at: number) {
    for (const id of [...this.live.keys()]) this.fade(id, at);
    this.voices.clear();
  }
}
