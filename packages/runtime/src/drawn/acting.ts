import type { EntityView } from "@gen/spec";
import { Flag } from "@gen/spec";
import { POSES, TURNS, type PoseName, type Take } from "@gen/design";
import type { DrawnRig, RigFrame } from "./frames";

const RUN_AT = 4.2;
const AIM_HOLD = 0.7;
const WINGED = 0.45;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export interface Acted {
  frame: RigFrame;
  pose: PoseName;
  u: number;
}

export class Acting {
  private pose: PoseName = "idle";
  private t = 0;
  private phase: number;
  private lastAnimT = 0;
  private lastAnim = "";
  private aimT = 0;
  private landT = 0;
  private wasFalling = false;
  private combo = 0;
  private aim = 0;

  constructor(seed: number) {
    this.phase = (seed * 0.618) % 1;
  }

  struck(combo: number): void {
    this.combo = combo;
    this.t = 0;
    this.pose = "attack";
    this.aimT = AIM_HOLD;
  }

  step(e: EntityView, rig: DrawnRig, view: "side" | "top", dt: number, dying = -1, turn?: Take["turn"]): Acted {
    const kind = rig.drawing.kind;
    const speed = Math.hypot(e.vx, view === "top" || (e.flags & Flag.Flying) !== 0 ? e.vy : 0);
    const size = Math.max(0.5, rig.tiles / 1.9);
    const gun = rig.hold === "gun" || rig.hold === "long" || rig.hold === "lift";
    const again = e.anim === this.lastAnim && e.animT < this.lastAnimT;
    this.lastAnim = e.anim;
    this.lastAnimT = e.animT;
    this.aimT = Math.max(0, this.aimT - dt);
    this.landT = Math.max(0, this.landT - dt);
    let want: PoseName;
    switch (e.anim) {
      case "move":
        want = kind === "figure" ? (speed / size > RUN_AT ? "run" : "walk") : speed / size > RUN_AT * 1.3 ? "run" : "walk";
        break;
      case "jump": case "fall": case "dash": case "wall": case "climb": case "attack": case "cast": case "tell": case "hurt": case "stun": case "dead": case "open": case "off": case "on":
        want = e.anim;
        break;
      default:
        want = "idle";
    }
    if (dying >= 0) want = "dead";
    if (e.anim === "fall") this.wasFalling = true;
    else if (this.wasFalling && dying < 0) {
      this.wasFalling = false;
      if (e.anim === "idle") this.landT = POSES.land.seconds;
    }
    if (want === "idle" && this.landT > 0 && kind === "figure") want = "land";
    if (want === "attack") this.aimT = AIM_HOLD;
    if (want === "idle" && gun && this.aimT > 0) want = "aim";
    const attackOver = this.pose === "attack" && this.t < POSES.attack.seconds && (want === "idle" || want === "walk" || want === "run" || want === "aim");
    if (attackOver) want = "attack";
    if (want !== this.pose || (again && (want === "attack" || want === "cast" || want === "tell" || want === "hurt"))) {
      this.pose = want;
      this.t = 0;
    } else this.t += dt;
    const P = POSES[want];
    const dir = e.vx * e.facing < 0 && kind === "figure" && view === "side" ? -1 : 1;
    if (kind === "flyer") this.phase += dt * (want === "idle" ? 1.5 : 2.2) / Math.sqrt(size * WINGED + 0.5);
    else if (want === "run") this.phase += (dir * speed * dt) / (3.1 * size);
    else if (want === "walk") this.phase += (dir * Math.max(0.5, speed) * dt) / (1.7 * size);
    else if (want === "climb") this.phase += (Math.hypot(e.vx, e.vy) * dt) / 1.5;
    else this.phase += dt / P.seconds;
    this.phase = ((this.phase % 1) + 1) % 1;
    const looping = P.loop || (kind === "flyer" && want !== "dead" && want !== "attack");
    const u = want === "dead" && dying >= 0 ? Math.min(1, dying / P.seconds) : looping ? this.phase : Math.min(1, this.t / P.seconds);
    const take: Partial<Take> = {};
    if (want === "attack" || want === "aim" || want === "tell") {
      if (gun || kind === "machine") {
        const face = e.facing < 0 ? Math.PI - e.dir : e.dir;
        const a = Math.max(-1.35, Math.min(1.35, wrap(face)));
        this.aim += wrap(a - this.aim) * Math.min(1, dt * 18);
        take.aim = this.aim * (view === "top" ? 0.62 : 1);
      }
      if (want === "attack") take.combo = this.combo;
    }
    if (turn && kind === "figure" && TURNS.has(want)) take.turn = turn;
    return { frame: rig.frame(want, u, take), pose: want, u };
  }
}
