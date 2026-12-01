/**
 * Synth voices for the score. Every pitched voice is a filtered or FM
 * oscillator pair with an envelope and gentle detune; nothing is a raw,
 * unfiltered saw or square. Drums are short synthesised hits from noise and
 * pitched sines.
 */
import { envelope, noteEnvelope, type NoiseBank } from "../dsp";
import { midiToFreq } from "../theory";
import type { TimedNote } from "./cursor";
import type { ArpInst, BassInst, DrumKit, LeadInst, PadInst } from "./moods";

export interface Inst {
  ctx: BaseAudioContext;
  dest: AudioNode;
  noise: NoiseBank;
}

const curveVel = (v: number) => Math.pow(v, 1.4);

function osc(ctx: BaseAudioContext, type: OscillatorType, freq: number, t: number, stop: number, detune = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.detune.value = detune;
  o.start(t);
  o.stop(stop);
  return o;
}

function lowpass(ctx: BaseAudioContext, f: number, q = 0.7): BiquadFilterNode {
  const b = ctx.createBiquadFilter();
  b.type = "lowpass";
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

function vibrato(ctx: BaseAudioContext, targets: OscillatorNode[], t: number, stop: number, rate: number, cents: number, delay: number) {
  const lfo = osc(ctx, "sine", rate, t, stop);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(cents, t + delay + 0.2);
  lfo.connect(g);
  for (const o of targets) g.connect(o.detune);
}

/* -------------------------------------------------------------------- lead */

export function playLead(i: Inst, n: TimedNote, inst: LeadInst) {
  const { ctx } = i;
  const f = midiToFreq(n.midi);
  const t = n.time;
  const len = Math.max(0.06, n.seconds);
  const v = curveVel(n.vel);
  const amp = ctx.createGain();
  amp.connect(i.dest);
  switch (inst) {
    case "flute": {
      const stop = t + len + 0.4;
      const a = osc(ctx, "triangle", f, t, stop);
      const b = osc(ctx, "sine", f * 2, t, stop);
      const bg = ctx.createGain();
      bg.gain.value = 0.18;
      const lp = lowpass(ctx, 3800);
      a.connect(lp);
      b.connect(bg).connect(lp);
      lp.connect(amp);
      vibrato(ctx, [a, b], t, stop, 5.2, 9, Math.min(0.3, len * 0.5));
      noteEnvelope(amp.gain, t, 0.3 * v, 0.06, 0.8, len, 0.25);
      // Breath at the onset.
      const nz = ctx.createBufferSource();
      nz.buffer = i.noise.white;
      nz.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f * 2;
      bp.Q.value = 1.5;
      const ng = ctx.createGain();
      envelope(ng.gain, t, 0.025 * v, 0.03, 0, 0.12);
      nz.connect(bp).connect(ng).connect(i.dest);
      nz.start(t, (n.midi * 0.013) % 1.5);
      nz.stop(t + 0.25);
      break;
    }
    case "brass": {
      const stop = t + len + 0.4;
      const lp = lowpass(ctx, 600, 1.2);
      for (const d of [-6, 6]) osc(ctx, "sawtooth", f, t, stop, d).connect(lp);
      lp.frequency.setValueAtTime(500, t);
      lp.frequency.linearRampToValueAtTime(1200 + 2400 * v, t + 0.06);
      lp.frequency.setTargetAtTime(1500 + 700 * v, t + 0.08, 0.15);
      lp.connect(amp);
      noteEnvelope(amp.gain, t, 0.16 * v, 0.04, 0.8, len, 0.2);
      break;
    }
    case "bell":
      fmBell(ctx, amp, f, t, len, 0.22 * v, 3.5, 2.2);
      break;
    case "marimba":
      marimba(ctx, amp, f, t, 0.36 * v);
      break;
    case "square": {
      const stop = t + len + 0.3;
      const lp = lowpass(ctx, 3000, 0.8);
      const a = osc(ctx, "square", f, t, stop, -5);
      const b = osc(ctx, "square", f, t, stop, 5);
      a.connect(lp);
      b.connect(lp);
      lp.connect(amp);
      vibrato(ctx, [a, b], t, stop, 5.5, 7, 0.15);
      noteEnvelope(amp.gain, t, 0.07 * v, 0.01, 0.7, len, 0.1);
      break;
    }
    case "glass": {
      const stop = t + len + 0.8;
      const a = osc(ctx, "sine", f, t, stop);
      const b = osc(ctx, "triangle", f * 2.005, t, stop);
      const bg = ctx.createGain();
      bg.gain.value = 0.3;
      a.connect(amp);
      b.connect(bg).connect(amp);
      noteEnvelope(amp.gain, t, 0.24 * v, Math.min(0.15, len * 0.3), 0.8, len, 0.6);
      break;
    }
  }
}

function fmBell(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, len: number, peak: number, ratio: number, index: number) {
  const ring = Math.max(len, 0.6) + 1.2;
  const stop = t + ring + 0.1;
  const car = osc(ctx, "sine", f, t, stop);
  const mod = osc(ctx, "sine", f * ratio, t, stop);
  const mg = ctx.createGain();
  mg.gain.setValueAtTime(f * index, t);
  mg.gain.setTargetAtTime(f * 0.15, t, 0.25);
  mod.connect(mg).connect(car.frequency);
  // A pure partial an octave up gives the bell a clear pitch.
  const oct = osc(ctx, "sine", f * 2, t, stop);
  const og = ctx.createGain();
  og.gain.value = 0.25;
  oct.connect(og);
  const g = ctx.createGain();
  car.connect(g);
  og.connect(g);
  envelope(g.gain, t, peak, 0.004, 0, ring);
  g.connect(dest);
}

function marimba(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, peak: number) {
  const stop = t + 0.9;
  const a = osc(ctx, "sine", f, t, stop);
  const ga = ctx.createGain();
  envelope(ga.gain, t, peak, 0.003, 0, 0.6);
  a.connect(ga).connect(dest);
  const b = osc(ctx, "sine", f * 3.99, t, stop);
  const gb = ctx.createGain();
  envelope(gb.gain, t, peak * 0.22, 0.002, 0, 0.08);
  b.connect(gb).connect(dest);
}

/* --------------------------------------------------------------------- pad */

export function playPad(i: Inst, n: TimedNote, inst: PadInst) {
  const { ctx } = i;
  const f = midiToFreq(n.midi);
  const t = n.time;
  const len = Math.max(0.1, n.seconds);
  const v = curveVel(n.vel);
  const amp = ctx.createGain();
  amp.connect(i.dest);
  switch (inst) {
    case "strings": {
      const stop = t + len + 1;
      const lp = lowpass(ctx, 2400, 0.5);
      for (const d of [-9, 0, 9]) osc(ctx, "sawtooth", f, t, stop, d).connect(lp);
      lp.connect(amp);
      noteEnvelope(amp.gain, t, 0.045 * v, Math.min(0.4, len * 0.4), 0.9, len, 0.7);
      break;
    }
    case "warm": {
      const stop = t + len + 1;
      const lp = lowpass(ctx, 1400, 0.6);
      osc(ctx, "sawtooth", f, t, stop, -7).connect(lp);
      osc(ctx, "triangle", f, t, stop, 7).connect(lp);
      lp.connect(amp);
      noteEnvelope(amp.gain, t, 0.07 * v, Math.min(0.5, len * 0.4), 0.9, len, 0.8);
      break;
    }
    case "glass": {
      const stop = t + len + 1.5;
      osc(ctx, "sine", f, t, stop, -4).connect(amp);
      const b = osc(ctx, "triangle", f * 2, t, stop, 4);
      const bg = ctx.createGain();
      bg.gain.value = 0.25;
      b.connect(bg).connect(amp);
      noteEnvelope(amp.gain, t, 0.07 * v, Math.min(0.9, len * 0.5), 0.85, len, 1.2);
      break;
    }
    case "dark": {
      const stop = t + len + 1.2;
      const lp = lowpass(ctx, 800, 1.4);
      osc(ctx, "sawtooth", f, t, stop, -6).connect(lp);
      osc(ctx, "sawtooth", f, t, stop, 6).connect(lp);
      lp.connect(amp);
      const sub = osc(ctx, "sine", f, t, stop);
      const sg = ctx.createGain();
      sg.gain.value = 0.5;
      sub.connect(sg).connect(amp);
      noteEnvelope(amp.gain, t, 0.08 * v, Math.min(0.6, len * 0.4), 0.9, len, 1);
      break;
    }
    case "epiano": {
      const ring = Math.min(len, 1.6);
      const stop = t + ring + 0.6;
      const car = osc(ctx, "sine", f, t, stop);
      const mod = osc(ctx, "sine", f, t, stop);
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(f * 1.3, t);
      mg.gain.setTargetAtTime(f * 0.1, t, 0.18);
      mod.connect(mg).connect(car.frequency);
      const tine = osc(ctx, "sine", f * 4, t, stop);
      const tg = ctx.createGain();
      envelope(tg.gain, t, 0.12, 0.002, 0, 0.12);
      tine.connect(tg).connect(amp);
      car.connect(amp);
      noteEnvelope(amp.gain, t, 0.11 * v, 0.005, 0.55, ring, 0.3);
      break;
    }
  }
}

/* -------------------------------------------------------------------- bass */

export function playBass(i: Inst, n: TimedNote, inst: BassInst) {
  const { ctx } = i;
  const f = midiToFreq(n.midi);
  const t = n.time;
  const len = Math.max(0.05, n.seconds);
  const v = curveVel(n.vel);
  const amp = ctx.createGain();
  amp.connect(i.dest);
  switch (inst) {
    case "round": {
      const stop = t + len + 0.3;
      const lp = lowpass(ctx, 520);
      osc(ctx, "sine", f, t, stop).connect(lp);
      const tri = osc(ctx, "triangle", f, t, stop);
      const tg = ctx.createGain();
      tg.gain.value = 0.45;
      tri.connect(tg).connect(lp);
      lp.connect(amp);
      noteEnvelope(amp.gain, t, 0.42 * v, 0.012, 0.85, len, 0.1);
      break;
    }
    case "pluck": {
      const stop = t + len + 0.3;
      const lp = lowpass(ctx, 1500, 2);
      lp.frequency.setValueAtTime(1500 + 600 * v, t);
      lp.frequency.setTargetAtTime(260, t, 0.08);
      osc(ctx, "sawtooth", f, t, stop).connect(lp);
      lp.connect(amp);
      const sub = osc(ctx, "sine", f, t, stop);
      const sg = ctx.createGain();
      sg.gain.value = 0.9;
      sub.connect(sg).connect(amp);
      noteEnvelope(amp.gain, t, 0.3 * v, 0.006, 0.6, len, 0.08);
      break;
    }
    case "synth": {
      const stop = t + len + 0.3;
      const lp = lowpass(ctx, 1800, 4);
      lp.frequency.setValueAtTime(1800 * v + 300, t);
      lp.frequency.setTargetAtTime(380, t, 0.06);
      osc(ctx, "square", f, t, stop, -4).connect(lp);
      osc(ctx, "sawtooth", f, t, stop, 4).connect(lp);
      lp.connect(amp);
      const sub = osc(ctx, "sine", f, t, stop);
      const sg = ctx.createGain();
      sg.gain.value = 0.8;
      sub.connect(sg).connect(amp);
      noteEnvelope(amp.gain, t, 0.22 * v, 0.005, 0.7, len, 0.06);
      break;
    }
    case "drone": {
      const stop = t + len + 2;
      const lp = lowpass(ctx, 300, 1.2);
      osc(ctx, "sawtooth", f, t, stop, -5).connect(lp);
      osc(ctx, "sine", f, t, stop, 5).connect(lp);
      // Slow filter drift keeps a held drone alive.
      const lfo = osc(ctx, "sine", 0.13, t, stop);
      const lg = ctx.createGain();
      lg.gain.value = 140;
      lfo.connect(lg).connect(lp.frequency);
      lp.connect(amp);
      noteEnvelope(amp.gain, t, 0.18 * v, Math.min(1.2, len * 0.4), 0.9, len, 1.6);
      break;
    }
  }
}

/* --------------------------------------------------------------------- arp */

export function playArp(i: Inst, n: TimedNote, inst: ArpInst) {
  const { ctx } = i;
  const f = midiToFreq(n.midi);
  const t = n.time;
  const len = Math.max(0.05, n.seconds);
  const v = curveVel(n.vel);
  const amp = ctx.createGain();
  amp.connect(i.dest);
  switch (inst) {
    case "pluck": {
      const stop = t + len + 0.4;
      const lp = lowpass(ctx, 3000, 1);
      lp.frequency.setValueAtTime(2600 + 1200 * v, t);
      lp.frequency.setTargetAtTime(900, t, 0.08);
      osc(ctx, "triangle", f, t, stop).connect(lp);
      const s = osc(ctx, "sawtooth", f, t, stop, 7);
      const sg = ctx.createGain();
      sg.gain.value = 0.4;
      s.connect(sg).connect(lp);
      lp.connect(amp);
      envelope(amp.gain, t, 0.17 * v, 0.004, 0, Math.min(0.45, len + 0.25));
      break;
    }
    case "bell":
      fmBell(ctx, amp, f, t, Math.min(len, 0.3), 0.13 * v, 2, 1.2);
      break;
    case "square": {
      const stop = t + len + 0.2;
      const lp = lowpass(ctx, 2400, 0.8);
      osc(ctx, "square", f, t, stop).connect(lp);
      lp.connect(amp);
      envelope(amp.gain, t, 0.05 * v, 0.004, 0, Math.min(0.25, len + 0.1));
      break;
    }
    case "marimba":
      marimba(ctx, amp, f, t, 0.22 * v);
      break;
  }
}

/* ------------------------------------------------------------------- drums */

interface KitShape {
  kick: [number, number, number, number];
  snare: [number, number, number];
  level: number;
}
/** kick: start Hz, end Hz, decay s, gain. snare: band Hz, decay s, tone mix. */
const DRUM_KITS: Record<DrumKit, KitShape> = {
  acoustic: { kick: [150, 50, 0.32, 0.9], snare: [1800, 0.17, 0.5], level: 1 },
  soft: { kick: [120, 50, 0.24, 0.7], snare: [2200, 0.12, 0.3], level: 0.75 },
  brush: { kick: [110, 48, 0.22, 0.65], snare: [3500, 0.2, 0.1], level: 0.6 },
  machine: { kick: [180, 42, 0.42, 1], snare: [1500, 0.14, 0.6], level: 0.95 },
  epic: { kick: [120, 38, 0.55, 1], snare: [1400, 0.25, 0.6], level: 1 },
  eerie: { kick: [90, 35, 0.6, 0.7], snare: [1200, 0.3, 0.2], level: 0.7 },
};

function noiseHit(i: Inst, t: number, type: BiquadFilterType, f: number, q: number, peak: number, a: number, d: number, seed: number) {
  const { ctx } = i;
  const src = ctx.createBufferSource();
  src.buffer = i.noise.white;
  src.loop = true;
  const flt = ctx.createBiquadFilter();
  flt.type = type;
  flt.frequency.value = f;
  flt.Q.value = q;
  const g = ctx.createGain();
  envelope(g.gain, t, peak, a, 0, d);
  src.connect(flt).connect(g).connect(i.dest);
  src.start(t, (seed * 0.137) % 1.8);
  src.stop(t + a + d + 0.05);
}

export function playDrum(i: Inst, n: TimedNote, kit: DrumKit) {
  const { ctx } = i;
  const k = DRUM_KITS[kit];
  const t = n.time;
  const v = curveVel(n.vel) * k.level;
  const seed = Math.floor(t * 1000);
  switch (n.voice) {
    case "kick": {
      const [f0, f1, d, gain] = k.kick;
      const o = osc(ctx, "sine", f0, t, t + d + 0.1);
      o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.3);
      const g = ctx.createGain();
      envelope(g.gain, t, gain * v, 0.002, 0.02, d);
      o.connect(g).connect(i.dest);
      noiseHit(i, t, "lowpass", 3000, 0.7, 0.08 * v, 0.001, 0.012, seed);
      break;
    }
    case "snare": {
      const [band, d, mix] = k.snare;
      noiseHit(i, t, "bandpass", band, 0.7, 0.4 * v, kit === "brush" ? 0.012 : 0.001, d, seed);
      if (mix > 0) {
        const o = osc(ctx, "triangle", 190, t, t + 0.15);
        o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
        const g = ctx.createGain();
        envelope(g.gain, t, 0.3 * mix * v, 0.001, 0, 0.08);
        o.connect(g).connect(i.dest);
      }
      break;
    }
    case "clap":
      for (let r = 0; r < 3; r++) noiseHit(i, t + r * 0.011, "bandpass", 1200, 1.2, 0.3 * v, 0.001, 0.012, seed + r);
      noiseHit(i, t + 0.033, "bandpass", 1200, 1, 0.26 * v, 0.001, 0.15, seed + 9);
      break;
    case "hat":
      noiseHit(i, t, "highpass", 7500, 0.7, 0.32 * v, 0.001, n.vel > 0.9 ? 0.06 : 0.035, seed);
      break;
    case "ohat":
      noiseHit(i, t, "highpass", 7000, 0.7, 0.22 * v, 0.002, 0.25, seed);
      break;
    case "shaker":
      noiseHit(i, t, "bandpass", 6000, 1, 0.3 * v, 0.015, 0.06, seed);
      break;
    case "rim": {
      const o = osc(ctx, "triangle", 1700, t, t + 0.06);
      const g = ctx.createGain();
      envelope(g.gain, t, 0.14 * v, 0.001, 0, 0.03);
      o.connect(g).connect(i.dest);
      noiseHit(i, t, "bandpass", 2500, 2, 0.1 * v, 0.001, 0.02, seed);
      break;
    }
    case "tom": {
      const f = midiToFreq(n.midi);
      const o = osc(ctx, "sine", f * 1.3, t, t + 0.45);
      o.frequency.exponentialRampToValueAtTime(f * 0.9, t + 0.2);
      const g = ctx.createGain();
      envelope(g.gain, t, 0.6 * v, 0.002, 0, 0.35);
      o.connect(g).connect(i.dest);
      noiseHit(i, t, "lowpass", 1200, 0.7, 0.08 * v, 0.001, 0.05, seed);
      break;
    }
    case "metal": {
      const car = osc(ctx, "sine", 540, t, t + 0.2);
      const mod = osc(ctx, "sine", 540 * 1.41, t, t + 0.2);
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(1600, t);
      mg.gain.setTargetAtTime(100, t, 0.04);
      mod.connect(mg).connect(car.frequency);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1200;
      const g = ctx.createGain();
      envelope(g.gain, t, 0.12 * v, 0.001, 0, 0.12);
      car.connect(hp).connect(g).connect(i.dest);
      break;
    }
    case "boom": {
      const o = osc(ctx, "sine", 58, t, t + 1.8);
      o.frequency.exponentialRampToValueAtTime(32, t + 1.2);
      const g = ctx.createGain();
      envelope(g.gain, t, 0.7 * v, 0.01, 0, 1.5);
      o.connect(g).connect(i.dest);
      noiseHit(i, t, "lowpass", 160, 0.7, 0.25 * v, 0.02, 1, seed);
      break;
    }
  }
}
