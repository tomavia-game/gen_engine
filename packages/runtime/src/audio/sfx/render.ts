/**
 * Builds Web Audio nodes for one sound: each layer becomes an oscillator,
 * filtered noise or FM pair with its own envelope, all summed into one voice
 * gain. The kit is applied here, so recipes stay kit-agnostic.
 */
import { driveCurve, envelope, type NoiseBank } from "../dsp";
import type { Rng } from "../rng";
import type { Kit } from "./kits";
import type { FmLayer, Layer, NoiseLayer, SoundDef, ToneLayer, Wave } from "./sounds";

export interface RenderedVoice {
  /** Voice output (post envelope, pre pan). Fade this to steal the voice. */
  out: GainNode;
  end: number;
}

const MIN_ATTACK = 0.001;
const driveCache = new WeakMap<Kit, Float32Array<ArrayBuffer>>();

export function renderSound(
  ctx: BaseAudioContext, def: SoundDef, kit: Kit, noise: NoiseBank, t0: number, pitch: number, rng: Rng,
): RenderedVoice {
  const out = ctx.createGain();
  // Saturation and hollow resonance sit between the layers and the voice output.
  const pre = ctx.createGain();
  if (kit.drive > 0) {
    const shaper = ctx.createWaveShaper();
    let curve = driveCache.get(kit);
    if (!curve) { curve = driveCurve(kit.drive); driveCache.set(kit, curve); }
    shaper.curve = curve;
    const comp = ctx.createGain();
    comp.gain.value = 0.7;
    pre.connect(shaper).connect(comp).connect(out);
  } else if (kit.hollow > 0) {
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 900;
    bp.Q.value = 2.5;
    const wet = ctx.createGain();
    wet.gain.value = kit.hollow * 1.6;
    const dry = ctx.createGain();
    dry.gain.value = 1 - kit.hollow * 0.5;
    pre.connect(bp).connect(wet).connect(out);
    pre.connect(dry).connect(out);
  } else {
    pre.connect(out);
  }
  const sum: AudioNode = pre;

  let end = t0;
  for (const layer of def.layers) {
    const at = t0 + (layer.at ?? 0) * (kit.decay > 1 ? 1 + (kit.decay - 1) * 0.3 : 1);
    const a = Math.max(MIN_ATTACK, layer.env.a * kit.attack);
    const h = layer.env.h ?? 0;
    const d = layer.env.d * kit.decay;
    const stop = at + a + h + d + 0.05;
    end = Math.max(end, stop);
    if (layer.k === "tone") tone(ctx, sum, layer, kit, at, a, h, d, stop, pitch);
    else if (layer.k === "noise") noiseLayer(ctx, sum, layer, kit, noise, at, a, h, d, stop, rng);
    else fmLayer(ctx, sum, layer, kit, at, a, h, d, stop, pitch);
  }
  return { out, end };
}

function waveOf(w: Wave, kit: Kit): OscillatorType {
  if (w === "main") return kit.main;
  if (w === "soft") return kit.soft;
  // Chiptune renders every pitched layer as square or triangle.
  if (kit.quantize && (w === "sawtooth" || w === "sine")) return w === "sine" ? "triangle" : "square";
  return w;
}

/** Loudness compensation: bright waveforms carry more energy than a sine. */
const WAVE_GAIN: Record<OscillatorType, number> = { sine: 1, triangle: 0.9, square: 0.42, sawtooth: 0.5, custom: 0.5 };

function semitoneSteps(p: AudioParam, f0: number, f1: number, t: number, glide: number) {
  // Chiptune glides: a staircase of semitones, like a tracker's pitch slide.
  const semis = 12 * Math.log2(f1 / f0);
  const n = Math.max(1, Math.min(24, Math.round(Math.abs(semis))));
  for (let i = 1; i <= n; i++) p.setValueAtTime(f0 * Math.pow(2, (Math.round((semis * i) / n)) / 12), t + (glide * i) / n);
}

function tone(ctx: BaseAudioContext, dest: AudioNode, l: ToneLayer, kit: Kit, at: number, a: number, h: number, d: number, stop: number, pitch: number) {
  const type = waveOf(l.wave, kit);
  const g = ctx.createGain();
  envelope(g.gain, at, l.vol * kit.toneVol * WAVE_GAIN[type], a, h, d);
  let node: AudioNode = g;
  const bright = type === "sine" || type === "triangle" ? 1 : kit.bright;
  if (l.lp && bright < 2.5) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(Math.min(18000, l.lp * bright), at);
    if (l.lp2) f.frequency.exponentialRampToValueAtTime(Math.min(18000, l.lp2 * bright), at + a + h + d);
    f.Q.value = l.q ?? 0.7;
    g.connect(f);
    node = f;
  }
  node.connect(dest);
  const oscs: OscillatorNode[] = [];
  const voices = kit.detune > 0 && type !== "sine" ? 2 : 1;
  for (let v = 0; v < voices; v++) {
    const o = ctx.createOscillator();
    o.type = type;
    const f0 = l.f * pitch;
    o.frequency.setValueAtTime(f0, at);
    if (l.f2 && l.glide) {
      const f1 = l.f2 * pitch;
      if (kit.quantize) semitoneSteps(o.frequency, f0, f1, at, l.glide);
      else o.frequency.exponentialRampToValueAtTime(f1, at + l.glide);
    }
    if (voices > 1) o.detune.value = v === 0 ? -kit.detune / 2 : kit.detune / 2;
    const vg = ctx.createGain();
    vg.gain.value = 1 / voices;
    o.connect(vg).connect(g);
    o.start(at);
    o.stop(stop);
    oscs.push(o);
  }
  if (l.vib) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = l.vib[0];
    if (kit.quantize) lfo.type = "square";
    const depth = ctx.createGain();
    depth.gain.value = l.vib[1];
    lfo.connect(depth);
    for (const o of oscs) depth.connect(o.detune);
    lfo.start(at);
    lfo.stop(stop);
  }
}

function noiseLayer(ctx: BaseAudioContext, dest: AudioNode, l: NoiseLayer, kit: Kit, bank: NoiseBank, at: number, a: number, h: number, d: number, stop: number, rng: Rng) {
  const src = ctx.createBufferSource();
  src.buffer = kit.quantize ? bank.chip : bank.white;
  src.loop = true;
  // Chiptune noise pitch follows the filter frequency, like an NES noise channel.
  if (kit.quantize) src.playbackRate.value = Math.max(0.05, Math.min(4, (l.f * kit.noiseShift) / 4000));
  const f = ctx.createBiquadFilter();
  f.type = l.filter;
  const nyq = ctx.sampleRate / 2 - 100;
  f.frequency.setValueAtTime(Math.min(nyq, l.f * kit.noiseShift), at);
  if (l.f2) f.frequency.exponentialRampToValueAtTime(Math.min(nyq, l.f2 * kit.noiseShift), at + a + h + d);
  f.Q.value = l.q ?? (l.filter === "bandpass" ? 1 : 0.7);
  const g = ctx.createGain();
  envelope(g.gain, at, l.vol * kit.noiseVol, a, h, d);
  src.connect(f).connect(g).connect(dest);
  src.start(at, rng.range(0, 1.5));
  src.stop(stop);
}

function fmLayer(ctx: BaseAudioContext, dest: AudioNode, l: FmLayer, kit: Kit, at: number, a: number, h: number, d: number, stop: number, pitch: number) {
  const f0 = l.f * pitch;
  const car = ctx.createOscillator();
  car.frequency.setValueAtTime(f0, at);
  if (l.f2) car.frequency.exponentialRampToValueAtTime(l.f2 * pitch, at + a + h + d * 0.5);
  const g = ctx.createGain();
  // Chiptune has no FM: a square blip stands in for the bell.
  const chip = kit.fmIndex <= 0;
  if (chip) car.type = "square";
  envelope(g.gain, at, chip ? l.vol * 0.45 : l.vol * kit.toneVol, a, h, chip ? d * 0.6 : d);
  if (!chip) {
    const mod = ctx.createOscillator();
    mod.frequency.setValueAtTime(f0 * l.ratio, at);
    const mg = ctx.createGain();
    const idx = l.index * kit.fmIndex * f0;
    mg.gain.setValueAtTime(idx, at);
    mg.gain.setTargetAtTime(idx * 0.15, at, d / 3);
    mod.connect(mg).connect(car.frequency);
    mod.start(at);
    mod.stop(stop);
  }
  car.connect(g).connect(dest);
  car.start(at);
  car.stop(stop);
}

export type { Layer };
