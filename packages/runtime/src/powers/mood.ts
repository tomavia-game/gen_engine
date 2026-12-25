import { GRAVITY_TUNING, SIDE, SIZE_TUNING, type PowerId, type PowerView, type SimEvent, type SimState } from "@gen/spec";

export const POWER_CODE: Record<PowerId, number> = { gravity_flip: 1, time_stop: 2, recall: 3, world_swap: 4, size_shift: 5, pour: 6 };

export const MOOD = {
  wave: 0.42, reach: 1.5, ring: 0.7, calm: 0.3, roll: 0.075, settle: 0.5, zoom: 0.17, low: 0.28, shakeFor: 0.4, showFor: 2.2,
  ringMost: 0.5, ringCalm: 0.16, bend: 0.014,
} as const;

export interface Halo {
  alpha: number;
  fill: number;
  on: boolean;
  usable: boolean;
  jolt: number;
  pips: { n: number; of: number } | null;
  beat: number;
}

const HOLDS: ReadonlySet<PowerId> = new Set(["gravity_flip", "time_stop", "world_swap", "size_shift"]);

const toward = (v: number, to: number, step: number): number => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export class PowerMood {
  power: PowerId | null = null;
  view: PowerView | null = null;
  from = 0;
  to = 0;
  wave = 9;
  ring = 0;
  dark = 0;
  turn = 0;
  roll = 0;
  size = 0;
  warn = 0;
  still = 0;
  rewind = 0;
  level = 0;
  fired: PowerId | null = null;
  readonly halo: Halo = { alpha: 0, fill: 1, on: false, usable: true, jolt: 0, pips: null, beat: 0 };
  private waveT = 9;
  private rollT = 9;
  private rollDir = 1;
  private shown = 0;
  private time = 0;

  constructor(private calm: () => boolean = () => false) {}

  reset(p: PowerView | undefined): void {
    this.view = p ?? null;
    this.power = p?.power ?? null;
    const on = p && p.on && HOLDS.has(p.power) ? 1 : 0;
    this.from = this.to = this.level = on;
    this.waveT = this.rollT = this.wave = 9;
    this.ring = this.rewind = this.roll = 0;
    this.still = p?.power === "time_stop" ? on : 0;
    this.turn = p?.power === "gravity_flip" ? on : 0;
    this.size = p?.power === "size_shift" ? on : 0;
    this.dark = p?.dark ?? 0;
  }

  get active(): boolean {
    return this.to > 0 || this.level > 0 || this.waveT < MOOD.wave + 0.2 || this.ring > 0.01 || this.dark > 0.01 || this.rewind > 0.01;
  }

  step(state: Pick<SimState, "power">, events: readonly SimEvent[], dt: number): void {
    const p = state.power;
    this.time += dt;
    this.fired = null;
    if (!p) return void (this.power && this.reset(undefined));
    if (p.power !== this.power) this.reset(p);
    this.view = p;
    const calm = this.calm(), h = this.halo;
    for (const e of events) if (e.t === "power") {
      if (e.state === "on" || e.state === "off" || e.state === "use") this.shown = MOOD.showFor;
      if (e.state === "use") {
        this.waveT = 0;
        this.fired = p.power;
        this.ring = calm ? MOOD.ringCalm : MOOD.ringMost;
        if (e.power === "recall") this.rewind = calm ? 0.35 : 1;
      } else if (e.state === "empty") {
        h.jolt = MOOD.shakeFor;
        this.shown = Math.max(this.shown, 1.2);
      } else if (e.state === "ready") this.shown = Math.max(this.shown, 1);
    }
    const want = p.on && HOLDS.has(p.power) ? 1 : 0;
    if (want !== this.to) {
      this.from = this.to;
      this.to = want;
      this.waveT = this.rollT = 0;
      this.rollDir = want ? 1 : -1;
      this.ring = calm ? MOOD.ringCalm : MOOD.ringMost;
    }
    this.waveT += dt;
    this.rollT += dt;
    const w = Math.min(1, this.waveT / MOOD.wave);
    this.wave = calm ? 9 : (1 - (1 - w) ** 2.2) * MOOD.reach;
    this.ring = Math.max(0, this.ring - (dt / MOOD.ring) * Math.max(0.12, this.ring));
    this.rewind = Math.max(0, this.rewind - dt / 0.55);
    this.level = calm ? toward(this.level, this.to, dt / MOOD.calm) : this.to;
    const quick = (id: PowerId) => (p.power === id ? want : 0);
    this.turn = toward(this.turn, quick("gravity_flip"), dt / GRAVITY_TUNING.turn);
    this.size = toward(this.size, quick("size_shift"), dt / 0.22);
    this.still = toward(this.still, quick("time_stop"), dt / 0.12);
    const s = this.rollT / MOOD.settle;
    this.roll = calm || p.power !== "gravity_flip" || s >= 1 ? 0 : Math.sin(Math.min(1, s * 1.15) * Math.PI) * (1 - s) * MOOD.roll * this.rollDir * 1.6;
    this.dark += ((p.dark ?? 0) - this.dark) * Math.min(1, dt * 2.5);

    this.shown = Math.max(0, this.shown - dt);
    h.jolt = Math.max(0, h.jolt - dt);
    h.on = p.on;
    h.fill = Math.max(0, Math.min(1, p.fill));
    h.usable = p.ready;
    h.pips = p.charges ?? null;
    h.beat = p.beatIn !== undefined && p.beatEvery ? Math.max(0, Math.min(1, p.beatIn / p.beatEvery)) : -1;
    const lasting = p.limit === "meter" || p.power === "time_stop";
    const low = p.on && lasting && h.fill < MOOD.low ? 1 - h.fill / MOOD.low : 0;
    this.warn = low;
    const need = p.on || !!p.site || !p.ready || h.fill < 0.99 || h.beat >= 0 || p.twist === "borrowed" ? 1 : 0;
    const show = Math.max(need * (p.site || p.on || !p.ready ? 1 : 0.6), this.shown > 0 ? Math.min(1, this.shown * 3) : 0);
    h.alpha += (show - h.alpha) * Math.min(1, dt * 9);
  }

  get heroScale(): number {
    return 1 - this.size * (1 - SIZE_TUNING.small.h / SIDE.bodyH);
  }

  span(): [number, number] {
    const to = this.strength();
    return this.calm() ? [to, to] : [this.from, to];
  }

  strength(): number {
    return this.level * (1 - this.warn * 0.35 * (0.5 + 0.5 * Math.sin(this.time * (5 + this.warn * 5))));
  }
}
