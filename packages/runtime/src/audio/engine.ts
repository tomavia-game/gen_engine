/**
 * The AudioEngine the player shell drives: sim events and state in, sound out.
 *
 *   music  -> health low-pass -> dialogue duck -> music volume -\
 *   sfx (kit, voices, pan, room)               -> sfx volume  --> master (compressor, limiter, soft clip)
 */
import { TICK_HZ, type GameSpec, type SimEvent, type SimState } from "@gen/spec";
import type { AudioEngine } from "../contracts";
import { makeMaster, makeNoise, type MasterBus, type NoiseBank } from "./dsp";
import { MoodDirector } from "./music/director";
import { MusicEngine } from "./music/engine";
import { mixSeed } from "./rng";
import { SfxEngine } from "./sfx/engine";
import { EventMapper, type SfxCall } from "./sfx/mapping";
import { OpenLoops } from "./open/loops";
import { FireLoops } from "./fire";
import type { SoundName } from "./sfx/sounds";

export interface AudioOptions {
  /** Use this context instead of creating one (tests render offline). */
  context?: BaseAudioContext;
  /** Audio-clock override for offline rendering. Defaults to context.currentTime. */
  clock?: () => number;
  /** Run the look-ahead timer (default true for a live context). */
  timer?: boolean;
}

export const UI_SOUNDS: Record<string, SoundName> = {
  ui_move: "ui_move", ui_select: "ui_select", ui_back: "ui_back", pause: "pause", blip: "blip",
};

/** Health fraction at or below which the heartbeat plays. */
export const LOW_HEALTH = 0.3;
/** Music level while dialogue is open. */
export const DIALOGUE_DUCK = 0.6;
/** Seconds the score holds for the win or lose stinger. */
export const STINGER_HOLD = 3.2;

const volumeCurve = (v: number) => Math.max(0, Math.min(1, v)) ** 2;

export class WebAudioEngine implements AudioEngine {
  readonly ctx: BaseAudioContext;
  readonly music: MusicEngine;
  readonly sfx: SfxEngine;
  private master: MasterBus;
  private noise: NoiseBank;
  private director: MoodDirector;
  private mapper: EventMapper;
  private musicVol: GainNode;
  private sfxVol: GainNode;
  private duck: GainNode;
  private healthFilter: BiquadFilterNode;
  private clock: () => number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private paused = false;
  private ducked = false;
  private lowHealth = false;
  private nextBeat = 0;
  private destroyed = false;
  /** Open world: engine, siren and night loops (null for every other game). */
  private loops: OpenLoops | null = null;
  /** Fire crackle and the burning-vehicle fuse, in every game (anything can burn). */
  private fire: FireLoops;
  private vehicleKinds = new Map<string, string>();

  constructor(private spec: GameSpec, opts: AudioOptions = {}) {
    const ctx = opts.context ?? new AudioContext({ latencyHint: "interactive" });
    this.ctx = ctx;
    this.clock = opts.clock ?? (() => ctx.currentTime);
    const seed = spec.meta.seed;
    this.noise = makeNoise(ctx, mixSeed(seed, 1));
    this.master = makeMaster(ctx);

    this.music = new MusicEngine(ctx, this.noise, seed);
    this.healthFilter = ctx.createBiquadFilter();
    this.healthFilter.type = "lowpass";
    this.healthFilter.frequency.value = 20000;
    this.healthFilter.Q.value = 0.5;
    this.duck = ctx.createGain();
    this.musicVol = ctx.createGain();
    this.musicVol.gain.value = volumeCurve(0.8);
    this.music.out.connect(this.healthFilter).connect(this.duck).connect(this.musicVol).connect(this.master.input);

    this.sfx = new SfxEngine(ctx, this.noise, spec.look.sfxKit, mixSeed(seed, 2));
    this.sfxVol = ctx.createGain();
    this.sfxVol.gain.value = volumeCurve(0.9);
    this.sfx.out.connect(this.sfxVol).connect(this.master.input);

    this.fire = new FireLoops(ctx, this.noise, this.sfxVol);
    this.director = new MoodDirector(spec);
    this.mapper = new EventMapper(spec);
    if (spec.open) {
      this.loops = new OpenLoops(ctx, this.noise, this.sfxVol);
      for (const v of spec.vehicles ?? []) this.vehicleKinds.set(v.id, v.kind);
    }

    if ((opts.timer ?? !opts.context) && typeof setInterval === "function") {
      // Keeps music flowing between frames and when the shell renders slowly.
      this.timer = setInterval(() => this.pump(), 50);
    }
  }

  async resume(): Promise<void> {
    const ctx = this.ctx as AudioContext;
    if (typeof ctx.resume === "function" && ctx.state === "suspended") await ctx.resume();
  }

  /** Schedule music ahead of the clock. */
  pump() {
    if (this.destroyed || this.paused) return;
    this.music.pump(this.clock());
  }

  handle(events: readonly SimEvent[], state: SimState): void {
    if (this.destroyed) return;
    const now = this.clock();
    const simTime = state.tick / TICK_HZ;

    for (const e of events) {
      if (e.t === "end") this.music.hush(now, STINGER_HOLD);
    }
    const mood = this.director.update(state, events, simTime);
    if (!this.paused) this.music.setMood(mood, now);

    if (events.length) {
      const key = this.music.tonic;
      for (const c of this.mapper.map(events, state, simTime)) this.playCall(c, now, key);
    }
    // Every frame: the vehicle blast is matched against the vehicles burning in the state before it.
    this.mapper.remember(state);

    this.updateDuck(state, now);
    this.updateHealth(state, now);
    this.loops?.update(state, now, (ref) => this.vehicleKinds.get(ref) ?? "car");
    this.fire.update(state, now);
    this.pump();
  }

  private playCall(c: SfxCall, now: number, key: number) {
    c.params.key ??= key;
    this.sfx.play(c, now);
  }

  ui(name: string): void {
    const sound = UI_SOUNDS[name];
    if (!sound || this.destroyed) return;
    this.sfx.play({ sound, priority: 8, vol: 1, pan: 0, params: { key: this.music.tonic } }, this.clock());
  }

  setVolume(music: number, sfx: number): void {
    const now = this.clock();
    this.musicVol.gain.setTargetAtTime(volumeCurve(music), now, 0.05);
    this.sfxVol.gain.setTargetAtTime(volumeCurve(sfx), now, 0.05);
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    const now = this.clock();
    if (paused) this.music.pause(now);
    else this.music.resume(now);
    this.loops?.setMuted(paused, now);
    this.fire.setMuted(paused, now);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const now = this.clock();
    this.music.stop(now);
    this.sfx.stopAll(now);
    this.loops?.stop(now);
    this.fire.stop(now);
    const ctx = this.ctx as AudioContext;
    if (typeof ctx.close === "function" && ctx.state !== "closed") void ctx.close().catch(() => {});
  }

  private updateDuck(state: SimState, now: number) {
    const want = state.mode === "dialogue" || state.dialogue !== null;
    if (want === this.ducked) return;
    this.ducked = want;
    this.duck.gain.setTargetAtTime(want ? DIALOGUE_DUCK : 1, now, 0.12);
  }

  /** Heartbeat and a darker score while the player is close to death. */
  private updateHealth(state: SimState, now: number) {
    const { hp, maxHp } = state.player;
    const frac = maxHp > 0 ? hp / maxHp : 1;
    const low = state.mode === "playing" && hp > 0 && frac <= LOW_HEALTH && !this.paused;
    if (low !== this.lowHealth) {
      this.lowHealth = low;
      this.healthFilter.frequency.setTargetAtTime(low ? 1400 : 20000, now, low ? 0.3 : 0.6);
      if (low) this.nextBeat = now + 0.05;
    }
    if (!low) return;
    // Faster as health drops: about 63 bpm at the threshold, 100 near zero.
    const interval = 0.6 + 0.35 * (frac / LOW_HEALTH);
    while (this.nextBeat < now + 0.2) {
      if (this.nextBeat >= now - 0.05) {
        this.sfx.play({ sound: "heartbeat", priority: 6, vol: 0.9, pan: 0, params: {} }, this.nextBeat);
      }
      this.nextBeat += interval;
    }
  }
}

/** Used where Web Audio does not exist (server rendering, Node tests). */
export function silentEngine(): AudioEngine {
  return {
    async resume() {},
    handle() {},
    ui() {},
    setVolume() {},
    setPaused() {},
    destroy() {},
  };
}
