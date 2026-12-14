/**
 * Continuous open-world sounds that follow the state rather than events
 * (docs/OPENWORLD.md, R2): the engine of the vehicle the player drives (pitch by
 * speed through the gears, voiced by vehicle kind), the nearest siren (a wail
 * panned and faded by distance), and night ambience (crickets outdoors at night).
 *
 * The pure halves (`engineTone`, `nearestSiren`, `nightLevel`) are tested; the
 * `OpenLoops` class only keeps a few long-lived Web Audio nodes and steers their
 * parameters with short glides, so nothing clicks.
 */
import { Flag, vehicleVisualState, type EntityView, type SimState } from "@gen/spec";
import type { NoiseBank } from "../dsp";
import { PAN_MAX, PAN_SPAN } from "../sfx/mapping";

export interface EngineTone {
  /** Fundamental in Hz. */
  freq: number;
  /** Output level 0..1 before the loop bus. */
  gain: number;
  /** Low-pass cutoff in Hz: opens with revs. */
  lp: number;
  wave: OscillatorType;
  /** Share of filtered noise (rumble, hiss, water) 0..1. */
  noise: number;
  /** Amplitude wobble rate in Hz (a boat's burble, a mount's gait), 0 for none. */
  wobble: number;
}

interface EngineVoice {
  /** Idle frequency and the rise across one gear, Hz. */
  idle: number;
  rise: number;
  gears: number;
  wave: OscillatorType;
  noise: number;
  wobble: number;
  gain: number;
}

/** Engine voices by VEHICLE_KINDS id. Mounts and carts have no engine: hooves and wheels. */
const VOICES: Record<string, EngineVoice> = {
  car: { idle: 42, rise: 46, gears: 4, wave: "sawtooth", noise: 0.25, wobble: 0, gain: 0.5 },
  fast_car: { idle: 50, rise: 70, gears: 5, wave: "sawtooth", noise: 0.2, wobble: 0, gain: 0.55 },
  heavy: { idle: 30, rise: 30, gears: 5, wave: "square", noise: 0.35, wobble: 0, gain: 0.55 },
  bike: { idle: 68, rise: 90, gears: 4, wave: "square", noise: 0.2, wobble: 0, gain: 0.45 },
  boat: { idle: 38, rise: 40, gears: 1, wave: "sawtooth", noise: 0.5, wobble: 7, gain: 0.5 },
  hover: { idle: 160, rise: 260, gears: 1, wave: "triangle", noise: 0.3, wobble: 0, gain: 0.35 },
  mount: { idle: 70, rise: 30, gears: 1, wave: "sine", noise: 0.7, wobble: 2.5, gain: 0.3 },
  cart: { idle: 55, rise: 25, gears: 1, wave: "sine", noise: 0.8, wobble: 5, gain: 0.25 },
};

/** The engine at a speed (0..1 of top speed). Unknown kinds sound like a car. */
export function engineTone(kind: string, speedFrac: number): EngineTone {
  const v = VOICES[kind] ?? VOICES.car!;
  const s = Math.max(0, Math.min(1, Number.isFinite(speedFrac) ? speedFrac : 0));
  // Revs climb through each gear and drop a little at every change.
  const g = s * v.gears;
  const inGear = v.gears > 1 ? (g - Math.floor(Math.min(g, v.gears - 1e-6))) : s;
  const gear = Math.min(v.gears - 1, Math.floor(g));
  const rev = v.gears > 1 ? 0.25 + 0.75 * inGear + 0.1 * gear : s;
  const freq = v.idle + v.rise * rev;
  const wobble = v.wobble ? v.wobble * (0.6 + 0.8 * s) : 0;
  return { freq, gain: v.gain * (0.55 + 0.45 * s), lp: 300 + 2200 * rev, wave: v.wave, noise: v.noise, wobble };
}

/** The nearest vehicle with its siren on, as pan and level, or null when none is in earshot. */
export function nearestSiren(state: SimState, range = 40): { pan: number; vol: number } | null {
  const cam = state.camera;
  let best: { d: number; dx: number } | null = null;
  for (const e of state.entities) {
    if (!(e.flags & Flag.Siren)) continue;
    const dx = e.x - cam.x, dy = e.y - cam.y;
    const d = Math.hypot(dx, dy);
    if (d < range && (!best || d < best.d)) best = { d, dx };
  }
  if (!best) return null;
  const pan = Math.max(-1, Math.min(1, best.dx / PAN_SPAN)) * PAN_MAX;
  return { pan, vol: Math.max(0, Math.min(1, 1.15 - best.d / range)) };
}

/**
 * The engine is at the smoking stage (stream C's `damageStage`: hp <= 30%). Read today
 * through `vehicleVisualState`, which calls that stage "critical" (or "smoking" after its
 * pending rename). The one place to swap for `damageStage(e) === "smoking"` when it lands.
 */
export function smokingStage(e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">): boolean {
  const s: string = vehicleVisualState(e);
  return s === "critical" || s === "smoking";
}

/** The vehicle the player drives sputters: its engine is at the smoking stage. */
export function engineSputters(state: SimState): boolean {
  const v = state.open?.vehicle;
  if (!v) return false;
  const e = state.entities.find((x) => x.id === v.entity);
  return smokingStage(e ?? { hp: v.hp, maxHp: v.maxHp, flags: 0, anim: "idle" });
}

/** Night ambience level 0..1 from the clock: fades in through dusk, out through dawn, silent indoors. */
export function nightLevel(state: SimState): number {
  const o = state.open;
  if (!o || state.lighting === "interior") return 0;
  const h = o.clock.hour;
  // Full from 21:00 to 04:00, ramps 19-21 and 4-6.
  if (h >= 21 || h < 4) return 1;
  if (h >= 19) return (h - 19) / 2;
  if (h < 6) return (6 - h) / 2;
  return 0;
}

/** Loudness of each loop relative to the SFX bus. */
const LEVEL = { engine: 0.32, siren: 0.16, night: 0.05 } as const;

export class OpenLoops {
  private engine: {
    osc: OscillatorNode; sub: OscillatorNode; src: AudioBufferSourceNode; lp: BiquadFilterNode; noise: GainNode; wob: OscillatorNode; wobDepth: GainNode; out: GainNode;
    /** Sputter: two square LFOs at rates that never line up, cutting the engine in and out. */
    cough: GainNode; coughA: OscillatorNode; coughB: OscillatorNode; depthA: GainNode; depthB: GainNode;
  } | null = null;
  private siren: { osc: OscillatorNode; lfo: OscillatorNode; out: GainNode; pan: StereoPannerNode } | null = null;
  private night: { src: AudioBufferSourceNode; out: GainNode; nodes: AudioScheduledSourceNode[] } | null = null;
  private engineKind = "";
  private muted = false;

  constructor(private ctx: BaseAudioContext, private bank: NoiseBank, private dest: AudioNode) {}

  update(state: SimState, now: number, vehicleKind: (ref: string) => string): void {
    const playing = !this.muted && (state.mode === "playing" || state.mode === "offer");
    const v = state.open?.vehicle ?? null;
    // Engine.
    if (v && playing) {
      const kind = vehicleKind(v.ref);
      const t = engineTone(kind, v.maxSpeed > 0 ? v.speed / v.maxSpeed : 0);
      if (!this.engine || this.engineKind !== kind) {
        this.stopEngine(now);
        this.engine = this.makeEngine(t, now);
        this.engineKind = kind;
      }
      const e = this.engine;
      e.osc.frequency.setTargetAtTime(t.freq, now, 0.06);
      e.sub.frequency.setTargetAtTime(t.freq / 2, now, 0.06);
      e.lp.frequency.setTargetAtTime(t.lp, now, 0.08);
      e.noise.gain.setTargetAtTime(t.noise * 0.6, now, 0.1);
      if (t.wobble) e.wob.frequency.setTargetAtTime(t.wobble, now, 0.1);
      e.out.gain.setTargetAtTime(t.gain * LEVEL.engine, now, 0.08);
      // Smoking stage: the engine misses. Base 0.55 with dips to about 0.1 and surges to 1.
      const sp = engineSputters(state);
      e.cough.gain.setTargetAtTime(sp ? 0.55 : 1, now, 0.1);
      e.depthA.gain.setTargetAtTime(sp ? 0.25 : 0, now, 0.1);
      e.depthB.gain.setTargetAtTime(sp ? 0.2 : 0, now, 0.1);
    } else if (this.engine) {
      this.engine.out.gain.setTargetAtTime(0, now, 0.12);
    }
    // Siren.
    const s = playing ? nearestSiren(state) : null;
    if (s) {
      if (!this.siren) this.siren = this.makeSiren(now);
      this.siren.pan.pan.setTargetAtTime(s.pan, now, 0.1);
      this.siren.out.gain.setTargetAtTime(s.vol * LEVEL.siren, now, 0.15);
    } else if (this.siren) {
      this.siren.out.gain.setTargetAtTime(0, now, 0.2);
    }
    // Night.
    const n = playing ? nightLevel(state) : 0;
    if (n > 0 && !this.night) this.night = this.makeNight(now);
    if (this.night) this.night.out.gain.setTargetAtTime(n * LEVEL.night, now, 0.8);
  }

  /** Pause or resume: every loop fades out and comes back on the next update. */
  setMuted(muted: boolean, now: number): void {
    this.muted = muted;
    if (!muted) return;
    for (const g of [this.engine?.out, this.siren?.out, this.night?.out]) g?.gain.setTargetAtTime(0, now, 0.05);
  }

  stop(now: number): void {
    this.stopEngine(now);
    for (const n of [this.siren?.osc, this.siren?.lfo]) n?.stop(now + 0.3);
    this.siren?.out.gain.setTargetAtTime(0, now, 0.05);
    this.siren = null;
    if (this.night) {
      this.night.out.gain.setTargetAtTime(0, now, 0.05);
      for (const n of this.night.nodes) n.stop(now + 0.3);
    }
    this.night = null;
  }

  private stopEngine(now: number): void {
    if (!this.engine) return;
    const e = this.engine;
    e.out.gain.setTargetAtTime(0, now, 0.05);
    for (const n of [e.osc, e.sub, e.src, e.wob, e.coughA, e.coughB]) n.stop(now + 0.3);
    this.engine = null;
  }

  private makeEngine(t: EngineTone, now: number) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = t.lp;
    lp.Q.value = 1.2;
    const osc = ctx.createOscillator();
    osc.type = t.wave;
    osc.frequency.value = t.freq;
    const sub = ctx.createOscillator();
    sub.type = "square";
    sub.frequency.value = t.freq / 2;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;
    // Filtered noise: rumble for engines, splash for boats, hooves and wheels for mounts and carts.
    const src = ctx.createBufferSource();
    src.buffer = this.bank.white;
    src.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = "bandpass";
    nf.frequency.value = 500;
    nf.Q.value = 0.8;
    const noise = ctx.createGain();
    noise.gain.value = t.noise * 0.6;
    // Wobble: an LFO on a gain stage (burble, gait).
    const wobGain = ctx.createGain();
    wobGain.gain.value = 1;
    const wob = ctx.createOscillator();
    wob.frequency.value = t.wobble || 0.01;
    const wobDepth = ctx.createGain();
    wobDepth.gain.value = t.wobble ? 0.45 : 0;
    wob.connect(wobDepth).connect(wobGain.gain);
    const cough = ctx.createGain();
    cough.gain.value = 1;
    const coughA = ctx.createOscillator();
    coughA.type = "square";
    coughA.frequency.value = 3.1;
    const coughB = ctx.createOscillator();
    coughB.type = "square";
    coughB.frequency.value = 1.27;
    const depthA = ctx.createGain();
    depthA.gain.value = 0;
    const depthB = ctx.createGain();
    depthB.gain.value = 0;
    coughA.connect(depthA).connect(cough.gain);
    coughB.connect(depthB).connect(cough.gain);
    osc.connect(lp);
    sub.connect(subGain).connect(lp);
    src.connect(nf).connect(noise).connect(lp);
    lp.connect(wobGain).connect(cough).connect(out).connect(this.dest);
    for (const n of [osc, sub, src, wob, coughA, coughB]) n.start(now);
    return { osc, sub, src, lp, noise, wob, wobDepth, out, cough, coughA, coughB, depthA, depthB };
  }

  private makeSiren(now: number) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 950;
    // A wail: the pitch sweeps up and down twice every five seconds.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.4;
    const depth = ctx.createGain();
    depth.gain.value = 330;
    lfo.connect(depth).connect(osc.frequency);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2600;
    const out = ctx.createGain();
    out.gain.value = 0;
    const pan = ctx.createStereoPanner();
    osc.connect(lp).connect(out).connect(pan).connect(this.dest);
    osc.start(now);
    lfo.start(now);
    return { osc, lfo, out, pan };
  }

  private makeNight(now: number) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.bank.white;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 4600;
    bp.Q.value = 14;
    // Crickets: a fast chirp gate inside a slower group gate.
    const chirp = ctx.createGain();
    chirp.gain.value = 0.5;
    const fast = ctx.createOscillator();
    fast.type = "square";
    fast.frequency.value = 16;
    const fastDepth = ctx.createGain();
    fastDepth.gain.value = 0.5;
    fast.connect(fastDepth).connect(chirp.gain);
    const group = ctx.createGain();
    group.gain.value = 0.5;
    const slow = ctx.createOscillator();
    slow.type = "square";
    slow.frequency.value = 0.7;
    const slowDepth = ctx.createGain();
    slowDepth.gain.value = 0.5;
    slow.connect(slowDepth).connect(group.gain);
    const out = ctx.createGain();
    out.gain.value = 0;
    src.connect(bp).connect(chirp).connect(group).connect(out).connect(this.dest);
    for (const n of [src, fast, slow]) n.start(now);
    return { src, out, nodes: [src, fast, slow] as AudioScheduledSourceNode[] };
  }
}
