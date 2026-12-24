import { FEEL_HANDS, FEEL_VIEW, type FeelView, type Handling, type SimEvent } from "@gen/spec";

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (cur: number, want: number, dt: number, seconds: number) => cur + (want - cur) * (1 - Math.exp((-dt * 3) / Math.max(0.01, seconds)));

export interface HandsIn {
  dt: number;
  view: FeelView | undefined;
  speed: number;
  walk: number;
  yawRate: number;
  pitchRate: number;
  long: boolean;
  gun: boolean;
}

export interface HandsOut {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  bob: number;
  reach: number;
  swing: number;
  lunge: number;
  flash: boolean;
  hide: boolean;
}

export class FeelHands {
  private phase: "" | "down" | "up" = "";
  private t = 0;
  private max = 0;
  private kickT = 0;
  private kickAmp = 0;
  private roundT = 0;
  private sprint = 0;
  private crouch = 0;
  private slide = 0;
  private mantle = 0;
  private lagX = 0;
  private lagY = 0;
  private zWas = 0;
  private float = 0;
  readonly out: HandsOut = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, bob: 1, reach: 0, swing: 1, lunge: 1, flash: false, hide: false };

  constructor(readonly h: Handling) {
    this.out.swing = h.weapons.melee.swing;
    this.out.lunge = h.weapons.melee.lunge;
  }

  get holstering(): boolean {
    return this.phase === "down" && this.t > 0;
  }

  get drop(): number {
    if (this.phase === "" || this.max <= 0) return 0;
    const k = clamp(this.t / this.max, 0, 1);
    return this.phase === "down" ? 1 - k * k : k * k;
  }

  event(ev: SimEvent, me: number): void {
    if (ev.t !== "feel" || ev.id !== me) return;
    if (ev.fx === "holster") {
      this.phase = "down";
      this.t = this.max = Math.max(0.01, ev.n ?? 0.1);
    } else if (ev.fx === "draw") {
      this.phase = "up";
      this.t = this.max = Math.max(0.01, ev.n ?? 0.1);
    } else if (ev.fx === "kick") {
      this.kickT = 1;
      this.kickAmp = clamp((ev.n ?? 1) / FEEL_VIEW.kickFull, 0.25, 2.4);
    } else if (ev.fx === "round") this.roundT = 1;
  }

  step(i: HandsIn): HandsOut {
    const { h, out } = this;
    const W = h.weapons, C = h.camera, K = FEEL_HANDS;
    const dt = i.dt;
    const v = i.view;
    const stance = v?.stance ?? "stand";
    const aim = i.gun ? v?.aim ?? 0 : 0;
    const loose = 1 - aim;

    if (this.phase !== "") {
      this.t -= dt;
      if (this.t <= 0 && this.phase === "up") this.phase = "";
    }
    const drop = this.drop;
    const upK = this.phase === "up" && this.max > 0 ? 1 - clamp(this.t / this.max, 0, 1) : 1;
    const pop = this.phase === "up" && this.max <= K.quickUnder ? Math.sin(upK * Math.PI) * K.pop : 0;
    const wobble = this.phase === "up" && this.max >= K.slowOver ? Math.sin(upK * Math.PI * 3) * K.wobble * (1 - upK) : 0;

    this.kickT = Math.max(0, this.kickT - dt / Math.max(0.06, W.recoil.recover * 0.5));
    this.roundT = Math.max(0, this.roundT - dt / K.round.time);
    const kick = this.kickT * this.kickT * this.kickAmp;

    const sprinting = !!v?.sprint && stance === "stand" && i.speed > i.walk * 1.05;
    this.sprint = ease(this.sprint, sprinting && i.gun ? W.hold.sprint : sprinting ? W.hold.sprint * 0.4 : 0, dt, 0.25);
    this.crouch = ease(this.crouch, stance === "crouch" ? 1 : 0, dt, 0.2);
    this.slide = ease(this.slide, stance === "slide" ? 1 : 0, dt, 0.12);
    this.mantle = ease(this.mantle, stance === "mantle" ? 1 : 0, dt, 0.12);
    const z = v?.z ?? 0;
    const vz = dt > 0 ? (z - this.zWas) / dt : 0;
    this.zWas = z;
    this.float = ease(this.float, clamp(-vz * 0.02, -1, 1), dt, 0.12);

    const lagWant = clamp(-i.yawRate * C.sway.lag, -C.sway.max, C.sway.max);
    const lagUp = clamp(-i.pitchRate * C.sway.lag * K.lag.pitch, -C.sway.max, C.sway.max);
    this.lagX = ease(this.lagX, lagWant, dt, 0.12);
    this.lagY = ease(this.lagY, lagUp, dt, 0.12);

    const A = i.long ? K.aim.long : K.aim;
    const land = (v?.land ?? 0) * K.land.drop * (C.land.dip > 0 ? Math.min(2, C.land.dip / 0.1) : 0.5);
    const rise = (v?.rise ?? 0) * K.kick.rise;

    out.x = W.hold.side * loose + A.x * aim + this.lagX * 0.5 * loose;
    out.y = -W.hold.drop * loose + A.y * aim - drop * K.swapDrop + pop - this.sprint * K.sprint.drop * loose + this.crouch * K.crouch.rise * loose
      - this.slide * K.slide.drop - land + this.float * K.air.float - this.roundT * K.round.drop - this.mantle * K.mantle.drop + this.lagY * 0.3 * loose;
    out.z = W.hold.back * loose + A.z * aim + kick * K.kick.back + rise * 0.6;
    out.rx = W.hold.tilt * loose - drop * K.swapTilt * (W.hold.cant < -0.15 ? 1.5 : 1) + kick * K.kick.up * (i.long ? 0.6 : 1) + rise
      - this.sprint * K.sprint.tilt * loose - this.roundT * K.round.tilt + this.lagY * loose;
    out.ry = this.sprint * K.sprint.turn * loose + (v?.kick ?? 0) * K.kick.side + this.lagX * loose;
    out.rz = W.hold.cant * loose + drop * K.swapCant * (W.hold.cant < 0 ? -1 : 1) + wobble + this.crouch * K.crouch.cant * loose + this.slide * K.slide.cant
      + this.lagX * 0.6 * loose;
    out.bob = W.hold.swing * (1 - FEEL_VIEW.aimStill * aim) * (stance === "air" || stance === "slide" || stance === "mantle" ? 0 : 1) * (sprinting ? 1.5 : 1);
    out.reach = this.mantle * K.mantle.reach;
    out.flash = this.kickT > 0.6;
    out.hide = false;
    return out;
  }
}
