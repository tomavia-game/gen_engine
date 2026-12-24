import { Rng } from "./rng";

export interface NoiseBank {
  white: AudioBuffer;
  chip: AudioBuffer;
}

export function makeNoise(ctx: BaseAudioContext, seed = 1): NoiseBank {
  const rng = new Rng(seed);
  const len = ctx.sampleRate * 2;
  const white = ctx.createBuffer(1, len, ctx.sampleRate);
  const w = white.getChannelData(0);
  for (let i = 0; i < len; i++) w[i] = rng.next() * 2 - 1;
  const chip = ctx.createBuffer(1, len, ctx.sampleRate);
  const c = chip.getChannelData(0);
  let lfsr = 0x7fff;
  const hold = Math.max(1, Math.round(ctx.sampleRate / 24000));
  for (let i = 0; i < len; i++) {
    if (i % hold === 0) {
      const bit = (lfsr ^ (lfsr >> 1)) & 1;
      lfsr = (lfsr >> 1) | (bit << 14);
    }
    c[i] = lfsr & 1 ? 0.8 : -0.8;
  }
  return { white, chip };
}

export function makeReverbIR(ctx: BaseAudioContext, seconds: number, seed = 7, brightness = 0.6): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const ir = ctx.createBuffer(2, len, sr);
  const pre = Math.floor(sr * 0.012);
  for (let ch = 0; ch < 2; ch++) {
    const rng = new Rng(seed + ch * 101);
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / (len - pre);
      const amp = Math.pow(1 - t, 2) * Math.exp(-t * 4);
      const k = brightness * (1 - t) * 0.9 + 0.05;
      lp += k * (rng.next() * 2 - 1 - lp);
      d[i] = lp * amp;
    }
    for (let r = 0; r < 6; r++) {
      const at = pre + Math.floor(sr * (0.008 + rng.next() * 0.05));
      if (at < len) d[at] = (d[at] ?? 0) + (rng.next() * 2 - 1) * 0.5 * (1 - r / 6);
    }
  }
  return ir;
}

export interface Reverb {
  input: GainNode;
  output: GainNode;
}

export function makeReverb(ctx: BaseAudioContext, seconds: number, seed: number, brightness?: number): Reverb {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const conv = ctx.createConvolver();
  conv.buffer = makeReverbIR(ctx, seconds, seed, brightness);
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 180;
  input.connect(hp).connect(conv).connect(output);
  return { input, output };
}

export interface PingPong {
  input: GainNode;
  output: GainNode;
  setTime(seconds: number, at: number): void;
}

export function makePingPong(ctx: BaseAudioContext, seconds: number, feedback = 0.35): PingPong {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const left = ctx.createDelay(2);
  const right = ctx.createDelay(2);
  const fbL = ctx.createGain();
  const fbR = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 2600;
  fbL.gain.value = feedback;
  fbR.gain.value = feedback;
  left.delayTime.value = seconds;
  right.delayTime.value = seconds;
  const merger = ctx.createChannelMerger(2);
  input.connect(tone).connect(left);
  left.connect(merger, 0, 0);
  left.connect(fbL).connect(right);
  right.connect(merger, 0, 1);
  right.connect(fbR).connect(left);
  merger.connect(output);
  return {
    input,
    output,
    setTime(s, at) {
      left.delayTime.setTargetAtTime(s, at, 0.05);
      right.delayTime.setTargetAtTime(s, at, 0.05);
    },
  };
}

export function softClipCurve(knee = 0.6, ceiling = 0.97, n = 4096): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const room = ceiling - knee;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const ax = Math.abs(x);
    const y = ax <= knee ? ax : knee + room * Math.tanh((ax - knee) / room);
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

export function driveCurve(amount: number, n = 2048): Float32Array<ArrayBuffer> {
  const k = 1 + amount * 5;
  const norm = Math.tanh(k);
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(k * x) / norm;
  }
  return curve;
}

export interface MasterBus {
  input: GainNode;
  compressor: DynamicsCompressorNode;
}

export function makeMaster(ctx: BaseAudioContext): MasterBus {
  const input = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 12;
  comp.ratio.value = 2.5;
  comp.attack.value = 0.008;
  comp.release.value = 0.25;
  const trim = ctx.createGain();
  trim.gain.value = 0.66;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.1;
  const post = ctx.createGain();
  post.gain.value = 0.8;
  const clip = ctx.createWaveShaper();
  clip.curve = softClipCurve();
  clip.oversample = "2x";
  input.connect(comp).connect(trim).connect(limiter).connect(post).connect(clip).connect(ctx.destination);
  return { input, compressor: comp };
}

export function envelope(p: AudioParam, t: number, peak: number, a: number, h: number, d: number) {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (h > 0) p.setValueAtTime(peak, t + a + h);
  p.setTargetAtTime(0, t + a + h, d / 5);
}

export function noteEnvelope(p: AudioParam, t: number, peak: number, a: number, sustain: number, len: number, r: number) {
  const aa = Math.min(a, len * 0.9);
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + aa);
  p.setTargetAtTime(peak * sustain, t + aa, Math.max(0.02, (len - aa) / 3));
  p.setTargetAtTime(0, t + len, r / 4);
}
