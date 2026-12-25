import { FEEL_LIMITS, FEEL_VIEW, type FeelStance, type FeelView, type Handling } from "@gen/spec";

const DEG = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const toward = (cur: number, want: number, dt: number, seconds: number) => cur + (want - cur) * (1 - Math.exp((-dt * 3) / Math.max(0.01, seconds)));

export interface FeelCamIn {
  dt: number;
  view: FeelView | undefined;
  vx: number;
  vy: number;
  walk: number;
  heading: number;
  yawRate: number;
  driving: boolean;
}

export interface FeelCamOut {
  fovFirst: number;
  fovChase: number;
  eye: number;
  bobX: number;
  bobY: number;
  roll: number;
  pitch: number;
  yaw: number;
  back: number;
  chaseBack: number;
  chaseUp: number;
  shoulder: number;
  lag: number;
  zoom: number;
  lead: number;
  shake: number;
  airborne: boolean;
}

export class FeelCam {
  private sprint = 0;
  private eye: number;
  private phase = 0;
  private stride = 0;
  private lean = 0;
  private kickRoll = 0;
  private kickBack = 0;
  private dipT = 0;
  private aim = 0;
  private shots = 0;
  private prev: FeelStance = "stand";
  private flinchT = 0;
  private flinchSide = 1;
  private punchT = 0;
  readonly out: FeelCamOut;

  constructor(readonly h: Handling) {
    const C = h.camera;
    this.eye = C.eye.stand;
    this.out = {
      fovFirst: C.fov.first, fovChase: C.fov.chase, eye: C.eye.stand, bobX: 0, bobY: 0, roll: 0, pitch: 0, yaw: 0, back: 0,
      chaseBack: C.chase.back, chaseUp: C.chase.up, shoulder: C.chase.shoulder, lag: C.chase.lag,
      zoom: Math.min(FEEL_LIMITS.overheadZoomMax, C.overhead.zoom), lead: C.overhead.lead, shake: C.shake, airborne: false,
    };
  }

  kick(n: number): void {
    const C = this.h.camera.kick;
    const k = clamp(n / FEEL_VIEW.kickFull, 0.3, 1.5);
    this.shots++;
    const side = (this.shots * 7) % 3 === 0 ? -1 : 1;
    this.kickRoll = side * C.roll * DEG * k;
    this.kickBack = C.back * k;
  }

  land(): void {
    this.dipT = this.h.camera.land.time;
  }

  hurt(): void {
    this.flinchT = 1;
    this.flinchSide = -this.flinchSide;
  }

  hit(killed: boolean): void {
    this.punchT = killed ? 1 : 0.6;
  }

  step(i: FeelCamIn): FeelCamOut {
    const { h, out } = this;
    const C = h.camera, M = h.move, S = h.weapons.sights;
    const dt = i.dt;
    const v = i.driving ? undefined : i.view;
    const stance: FeelStance = v?.stance ?? "stand";
    const sp = i.driving ? 0 : Math.hypot(i.vx, i.vy);
    const walk = Math.max(0.1, i.walk);

    const over = M.sprint.mul > 1 ? clamp((sp - walk) / (walk * (M.sprint.mul - 1)), 0, FEEL_VIEW.overSprint) : 0;
    this.sprint = toward(this.sprint, over, dt, C.fov.ease);
    this.aim = toward(this.aim, v?.aim ?? 0, dt, FEEL_VIEW.aimEase);
    const zoom = S ? 1 + (S.fov - 1) * this.aim : 1;
    this.flinchT = Math.max(0, this.flinchT - dt / FEEL_VIEW.flinchSettle);
    this.punchT = Math.max(0, this.punchT - dt / FEEL_VIEW.punchSettle);
    const punch = this.punchT * h.impact.punch * FEEL_VIEW.punchFov;
    out.fovFirst = (C.fov.first + C.fov.sprint * this.sprint) * zoom - punch;
    out.fovChase = (C.fov.chase + C.fov.sprint * FEEL_VIEW.chaseSprint * this.sprint) * (1 + (zoom - 1) * FEEL_VIEW.chaseZoom) - punch * 0.6;

    const eyeWant = stance === "crouch" ? C.eye.crouch : stance === "slide" ? C.eye.slide : C.eye.stand;
    this.eye = toward(this.eye, eyeWant, dt, stance === "slide" ? FEEL_VIEW.slideDrop : M.crouch ? M.crouch.time : FEEL_VIEW.slideDrop);
    if (this.prev === "air" && stance !== "air" && stance !== "mantle") this.land();
    this.prev = stance;
    let dip = 0;
    if (this.dipT > 0 && C.land.time > 0) {
      const k = 1 - this.dipT / C.land.time;
      dip = C.land.dip * (k < FEEL_VIEW.dipAttack ? k / FEEL_VIEW.dipAttack : (1 - k) / (1 - FEEL_VIEW.dipAttack));
      this.dipT -= dt;
    }
    out.eye = this.eye - dip;

    const grounded = (stance === "stand" || stance === "crouch") && sp > FEEL_VIEW.bobFrom;
    this.stride = toward(this.stride, grounded ? 1 : 0, dt, FEEL_VIEW.strideEase);
    if (grounded) this.phase += dt * sp * C.bob.freq;
    const pace = Math.min(1, sp / walk);
    const amp = C.bob.amp * pace * (1 + FEEL_VIEW.sprintBob * Math.min(1, this.sprint)) * (1 - FEEL_VIEW.aimStill * this.aim) * (stance === "crouch" ? FEEL_VIEW.crouchBob : 1) * this.stride;
    out.bobY = Math.sin(this.phase * Math.PI * 2) * amp;
    out.bobX = Math.cos(this.phase * Math.PI) * amp * FEEL_VIEW.bobSide;

    const rx = -Math.sin(i.heading), ry = Math.cos(i.heading);
    const lat = i.driving ? 0 : clamp((i.vx * rx + i.vy * ry) / walk, -FEEL_VIEW.overSprint, FEEL_VIEW.overSprint);
    const leanWant = (lat * C.lean.strafe + clamp(i.yawRate / FEEL_VIEW.turnFull, -1, 1) * C.lean.turn + (stance === "slide" ? FEEL_VIEW.slideRoll : 0)) * DEG;
    this.lean = toward(this.lean, leanWant, dt, FEEL_VIEW.leanEase);
    const settle = Math.exp((-dt * 4) / Math.max(0.05, C.kick.settle));
    this.kickRoll *= settle;
    this.kickBack *= settle;
    const flinch = this.flinchT * this.flinchT * h.impact.flinch * DEG;
    out.roll = this.lean + Math.sin(this.phase * Math.PI) * C.bob.roll * DEG * pace * this.stride * (1 - FEEL_VIEW.aimStill * this.aim) + this.kickRoll
      + flinch * this.flinchSide;
    out.pitch = (v?.rise ?? 0) * DEG * C.kick.pitch + flinch * 0.6;
    out.yaw = v?.kick ?? 0;
    out.back = this.kickBack;

    out.chaseBack = C.chase.back * (1 + (C.chase.aim - 1) * this.aim);
    out.chaseUp = C.chase.up;
    out.shoulder = C.chase.shoulder * (1 + FEEL_VIEW.aimShoulder * this.aim);
    out.lag = C.chase.lag;
    out.zoom = Math.min(FEEL_LIMITS.overheadZoomMax, C.overhead.zoom * (1 + (C.overhead.aim - 1) * this.aim));
    out.lead = C.overhead.lead;
    out.shake = C.shake;
    out.airborne = stance === "air" || stance === "mantle";
    return out;
  }
}
