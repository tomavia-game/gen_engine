/**
 * Fire that follows state (feedback round, stream B; the presentation coverage gaps
 * `flag:Burning` and `flag:Wrecking`):
 *
 * - a crackle loop for anything burning (`Flag.Burning`) near the camera, in every game;
 * - a burning-vehicle loop for the fuse (`Flag.Wrecking`, the seconds before the blast):
 *   a louder crackle and a hiss that rises with the fuse's telegraph to the explosion,
 *   placed and panned like the siren loop. It cuts when the vehicle goes up, so the
 *   blast (mapping.ts) lands on silence.
 *
 * The pure halves (`nearestFire`, `nearestFuse`, `crackleSamples`) are tested; the
 * `FireLoops` class keeps a few long-lived nodes and steers them with short glides.
 */
import { Flag, type SimState } from "@gen/spec";
import type { NoiseBank } from "./dsp";
import { Rng } from "./rng";
import { PAN_MAX, PAN_SPAN } from "./sfx/mapping";

export interface Placed {
  pan: number;
  /** 0..1 by distance. */
  vol: number;
}

/** Tiles within which a fire is heard, and a burning vehicle (louder, so further). */
export const FIRE_RANGE = 18;
export const FUSE_RANGE = 32;

function place(state: SimState, x: number, y: number, range: number): Placed & { d: number } {
  const dx = x - state.camera.x, dy = y - state.camera.y;
  const d = Math.hypot(dx, dy);
  return { d, pan: Math.max(-1, Math.min(1, dx / PAN_SPAN)) * PAN_MAX, vol: Math.max(0, Math.min(1, 1.15 - d / range)) };
}

/**
 * The nearest burning thing (not a vehicle on its fuse, which has its own loop), with how
 * many burn in earshot (0..1, more fires crackle louder). Null when nothing burns near.
 */
export function nearestFire(state: SimState, range = FIRE_RANGE): (Placed & { many: number }) | null {
  let best: (Placed & { d: number }) | null = null;
  let n = 0;
  for (const e of state.entities) {
    if (!(e.flags & Flag.Burning) || e.flags & Flag.Wrecking || e.flags & Flag.Hidden) continue;
    const p = place(state, e.x, e.y, range);
    if (p.d >= range) continue;
    n++;
    if (!best || p.d < best.d) best = p;
  }
  return best ? { pan: best.pan, vol: best.vol, many: Math.min(1, (n - 1) / 3) } : null;
}

/**
 * The nearest vehicle on its fuse, with the fuse's progress 0..1 read from its blast
 * telegraph (the sim's circle, `t` rising to the explosion). Null when none is in earshot.
 */
export function nearestFuse(state: SimState, range = FUSE_RANGE): (Placed & { fuse: number }) | null {
  let best: (Placed & { d: number; fuse: number }) | null = null;
  for (const e of state.entities) {
    if (e.kind !== "vehicle" || !(e.flags & Flag.Wrecking)) continue;
    const p = place(state, e.x, e.y, range);
    if (p.d >= range || (best && p.d >= best.d)) continue;
    const t = e.telegraphs.reduce((m, tg) => Math.max(m, tg.t), -1);
    best = { ...p, fuse: t >= 0 ? Math.max(0, Math.min(1, t)) : 0.5 };
  }
  return best ? { pan: best.pan, vol: best.vol, fuse: best.fuse } : null;
}

/**
 * Two seconds of crackle at `rate`: sparse pops of a few milliseconds, each a decaying
 * noise burst of random size, over a faint bed. Seeded, so every play sounds the same.
 */
export function crackleSamples(rate: number, seed = 7, seconds = 2): Float32Array {
  const out = new Float32Array(Math.floor(rate * seconds));
  const rng = new Rng(seed);
  for (let i = 0; i < out.length; i++) out[i] = (rng.next() * 2 - 1) * 0.03;
  // About 35 pops a second, a few big ones.
  const pops = Math.floor(35 * seconds);
  for (let k = 0; k < pops; k++) {
    const start = rng.int(0, out.length - 1);
    const big = rng.chance(0.15);
    const amp = big ? rng.range(0.6, 1) : rng.range(0.15, 0.5);
    const len = Math.floor(rate * (big ? rng.range(0.004, 0.009) : rng.range(0.001, 0.004)));
    for (let j = 0; j < len && start + j < out.length; j++) {
      const env = 1 - j / len;
      out[start + j]! += (rng.next() * 2 - 1) * amp * env * env;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i]!));
  return out;
}

/** Loudness of each loop relative to the SFX bus. */
const LEVEL = { fire: 0.22, fuse: 0.34 } as const;

interface FireVoice {
  nodes: AudioScheduledSourceNode[];
  out: GainNode;
  pan: StereoPannerNode;
  /** The fuse's rising hiss: its filter and level. */
  hiss?: { bp: BiquadFilterNode; gain: GainNode };
}

export class FireLoops {
  private fire: FireVoice | null = null;
  private fuse: FireVoice | null = null;
  private crackle: AudioBuffer | null = null;
  private muted = false;

  constructor(private ctx: BaseAudioContext, private bank: NoiseBank, private dest: AudioNode) {}

  update(state: SimState, now: number): void {
    const playing = !this.muted && (state.mode === "playing" || state.mode === "offer");
    const f = playing ? nearestFire(state) : null;
    if (f) {
      this.fire ??= this.make(now, false);
      this.fire.pan.pan.setTargetAtTime(f.pan, now, 0.1);
      this.fire.out.gain.setTargetAtTime(f.vol * LEVEL.fire * (0.7 + 0.3 * f.many), now, 0.2);
    } else if (this.fire) {
      this.fire.out.gain.setTargetAtTime(0, now, 0.25);
    }
    const u = playing ? nearestFuse(state) : null;
    if (u) {
      this.fuse ??= this.make(now, true);
      this.fuse.pan.pan.setTargetAtTime(u.pan, now, 0.08);
      this.fuse.out.gain.setTargetAtTime(u.vol * LEVEL.fuse, now, 0.1);
      // The hiss climbs in pitch and level toward the blast.
      this.fuse.hiss!.bp.frequency.setTargetAtTime(700 + 4300 * u.fuse * u.fuse, now, 0.08);
      this.fuse.hiss!.gain.gain.setTargetAtTime(0.15 + 0.85 * u.fuse, now, 0.08);
    } else if (this.fuse) {
      // Cut fast: the blast follows on the same frame.
      this.fuse.out.gain.setTargetAtTime(0, now, 0.03);
    }
  }

  setMuted(muted: boolean, now: number): void {
    this.muted = muted;
    if (!muted) return;
    for (const v of [this.fire, this.fuse]) v?.out.gain.setTargetAtTime(0, now, 0.05);
  }

  stop(now: number): void {
    for (const v of [this.fire, this.fuse]) {
      if (!v) continue;
      v.out.gain.setTargetAtTime(0, now, 0.05);
      for (const n of v.nodes) n.stop(now + 0.3);
    }
    this.fire = null;
    this.fuse = null;
  }

  private crackleBuffer(): AudioBuffer {
    if (!this.crackle) {
      const ctx = this.ctx;
      const data = crackleSamples(ctx.sampleRate);
      const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buf.getChannelData(0).set(data);
      this.crackle = buf;
    }
    return this.crackle;
  }

  private make(now: number, fuse: boolean): FireVoice {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0;
    const pan = ctx.createStereoPanner();
    out.connect(pan).connect(this.dest);
    // Crackle: the pops, high-passed so they snap.
    const pops = ctx.createBufferSource();
    pops.buffer = this.crackleBuffer();
    pops.loop = true;
    pops.playbackRate.value = fuse ? 1.15 : 1;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = fuse ? 900 : 1300;
    pops.connect(hp).connect(out);
    // Roar: low-passed noise under the pops, heavier on a burning vehicle.
    const roar = ctx.createBufferSource();
    roar.buffer = this.bank.white;
    roar.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = fuse ? 520 : 380;
    const roarGain = ctx.createGain();
    roarGain.gain.value = fuse ? 0.55 : 0.35;
    roar.connect(lp).connect(roarGain).connect(out);
    const nodes: AudioScheduledSourceNode[] = [pops, roar];
    let hiss: FireVoice["hiss"];
    if (fuse) {
      const src = ctx.createBufferSource();
      src.buffer = this.bank.white;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 700;
      bp.Q.value = 1.4;
      const gain = ctx.createGain();
      gain.gain.value = 0.15;
      src.connect(bp).connect(gain).connect(out);
      nodes.push(src);
      hiss = { bp, gain };
    }
    for (const n of nodes) n.start(now);
    return { nodes, out, pan, ...(hiss ? { hiss } : {}) };
  }
}
