import type { DrawingHold } from "@gen/spec";

export type PoseName = "idle" | "walk" | "run" | "jump" | "fall" | "land" | "dash" | "wall" | "climb" | "attack" | "aim" | "cast" | "tell" | "hurt" | "stun" | "dead" | "open" | "off" | "on" | "sit";

export interface Limb {
  a: number;
  b: number;
  c: number;
}

export interface Pose {
  x: number;
  y: number;
  rot: number;
  body: number;
  head: number;
  legB: Limb;
  legF: Limb;
  farB?: Limb;
  farF?: Limb;
  armB: Limb;
  armF: Limb;
  held: number;
  reach?: boolean;
  tail: number;
  wing: number;
  spin: number;
  extra: number;
  ex: number;
  ey: number;
  glow: number;
  squash: number;
  lift: number;
  grounded: boolean;
}

export interface Take {
  hold: DrawingHold;
  aim?: number;
  heavy?: number;
  combo?: number;
  turn?: "back" | "front";
}

export const POSES: Record<PoseName, { n: number; loop: boolean; seconds: number }> = {
  idle: { n: 10, loop: true, seconds: 2.8 },
  walk: { n: 12, loop: true, seconds: 1 },
  run: { n: 12, loop: true, seconds: 0.62 },
  jump: { n: 3, loop: false, seconds: 0.22 },
  fall: { n: 3, loop: false, seconds: 0.3 },
  land: { n: 4, loop: false, seconds: 0.2 },
  dash: { n: 2, loop: false, seconds: 0.14 },
  wall: { n: 1, loop: false, seconds: 1 },
  climb: { n: 8, loop: true, seconds: 0.8 },
  attack: { n: 9, loop: false, seconds: 0.3 },
  aim: { n: 4, loop: false, seconds: 0.2 },
  cast: { n: 7, loop: false, seconds: 0.42 },
  tell: { n: 4, loop: false, seconds: 0.35 },
  hurt: { n: 3, loop: false, seconds: 0.2 },
  stun: { n: 6, loop: true, seconds: 1.4 },
  dead: { n: 10, loop: false, seconds: 0.6 },
  open: { n: 6, loop: false, seconds: 0.4 },
  off: { n: 1, loop: false, seconds: 1 },
  on: { n: 6, loop: true, seconds: 0.9 },
  sit: { n: 1, loop: false, seconds: 1 },
};

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const out3 = (t: number) => 1 - (1 - t) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

export const limb = (a: number, b: number, c = 0): Limb => ({ a, b, c });

export function reachTo(x: number, y: number, joint = 0.48, bend: 1 | -1 = -1): Limb {
  const u = joint, f = 1 - joint;
  const d = clamp(Math.hypot(x, y), Math.abs(u - f) + 0.02, 0.985);
  const dir = Math.atan2(-x, y);
  const A = Math.acos(clamp((u * u + d * d - f * f) / (2 * u * d), -1, 1));
  const E = Math.acos(clamp((u * u + f * f - d * d) / (2 * u * f), -1, 1));
  return limb(dir - bend * A, bend * (Math.PI - E));
}

const base = (): Pose => ({
  x: 0, y: 0, rot: 0, body: 0, head: 0, legB: limb(0.1, 0.06), legF: limb(-0.12, 0.1), armB: limb(0.1, -0.25), armF: limb(-0.05, -0.3),
  held: 0, tail: 0, wing: 0, spin: 0, extra: 0, ex: 0, ey: 0, glow: 1, squash: 0, lift: 0, grounded: true,
});

function stride(phase: number, swing: number, knee: number, lead = 0): Limb {
  const c = Math.cos(phase), s = Math.sin(phase);
  const lift = Math.max(0, -Math.sin(phase + 0.35));
  const a = -swing * c - lead;
  const b = 0.12 + knee * lift ** 1.2 + (s > 0 ? 0.12 * s : 0);
  return limb(a, b, clamp(-(a + b) * 0.75 + (lift > 0.4 ? 0.35 : 0), -0.9, 0.7));
}

function restHold(p: Pose, hold: DrawingHold, sway: number): void {
  if (hold === "gun") {
    p.armF = reachTo(0.34 + sway * 0.01, 0.66 + sway * 0.012);
    p.held = 0.42 + sway * 0.02;
  } else if (hold === "long") {
    p.armF = reachTo(0.16, 0.56 + sway * 0.012);
    p.held = 0.5 + sway * 0.015;
    p.reach = true;
  } else if (hold === "blade") {
    p.armF = reachTo(0.3, 0.76 + sway * 0.012);
    p.held = 0.62 + sway * 0.03;
  } else if (hold === "heavy") {
    p.armF = reachTo(0.12, 0.42 + sway * 0.012);
    p.held = -2.45 + sway * 0.02;
    p.reach = true;
  } else if (hold === "pole") {
    p.armF = reachTo(0.52, 0.5 + sway * 0.01);
    p.held = -1.52;
  } else if (hold === "lift") {
    p.armF = reachTo(0.55, 0.34 + sway * 0.012);
    p.held = 0;
  }
}

function moveHold(p: Pose, hold: DrawingHold, phase: number, fast: boolean): void {
  const s = Math.sin(phase * 2) * 0.5;
  if (hold === "none") return;
  restHold(p, hold, s);
  if (!fast) return;
  if (hold === "blade") {
    p.armF = limb(0.75 + Math.cos(phase) * 0.12, -0.35);
    p.held = 2.75 + Math.sin(phase * 2) * 0.05;
  } else if (hold === "gun") {
    p.armF = reachTo(0.42, 0.5 + s * 0.03);
    p.held = 0.05 + s * 0.05;
  } else if (hold === "pole") {
    p.armF = reachTo(0.18, 0.72 + s * 0.02);
    p.held = -0.35;
  }
}

function aimAt(p: Pose, hold: DrawingHold, aim: number, kick: number): void {
  const long = hold === "long";
  const r = (long ? 0.5 : 0.84) - kick * 0.16;
  const up = long ? 0.18 : 0.02;
  p.armF = reachTo(Math.cos(aim) * r, up + Math.sin(aim) * r);
  p.held = aim - kick * (long ? 0.12 : 0.3);
  p.body += clamp(aim, -0.5, 0.5) * 0.22 - kick * 0.07;
  p.head = clamp(aim, -0.6, 0.6) * 0.45 - p.body * 0.5;
  if (long) p.reach = true;
  else p.armB = reachTo(Math.cos(aim) * r * 0.86 - 0.04, up + 0.1 + Math.sin(aim) * r * 0.86);
}

const fightStance = (p: Pose, wide: number): void => {
  p.legF = limb(-0.42 * wide, 0.5 * wide, -0.08 * wide);
  p.legB = limb(0.42 * wide, 0.22 * wide, -0.3 * wide);
};

export function figurePose(name: PoseName, u: number, take: Take): Pose {
  const p = base();
  const heavy = take.heavy ?? 0;
  const hold = take.hold;
  const ph = u * TAU;
  switch (name) {
    case "idle": {
      const b = Math.sin(ph);
      p.squash = b * 0.008;
      p.body = 0.03 + heavy * 0.1 + b * 0.012;
      p.head = -p.body * 0.6 + Math.sin(ph + 0.8) * 0.02;
      p.armB = limb(0.12 + b * 0.03, -0.32 - heavy * 0.2);
      p.armF = limb(-0.02 + b * 0.035, -0.34 - heavy * 0.2);
      p.legF = limb(-0.24 - heavy * 0.12, 0.2 + heavy * 0.18, 0.02);
      p.legB = limb(0.2 + heavy * 0.08, 0.08 + heavy * 0.1, -0.24);
      p.extra = b * 0.05;
      p.tail = b * 0.12;
      restHold(p, hold, b);
      break;
    }
    case "walk": {
      const sw = 0.44 - heavy * 0.08;
      p.legF = stride(ph, sw, 0.85);
      p.legB = stride(ph + Math.PI, sw, 0.85);
      p.body = 0.07 + heavy * 0.12 + Math.cos(ph * 2) * 0.012;
      p.head = -0.05 - heavy * 0.08;
      p.armF = limb(sw * 0.75 * Math.cos(ph), -0.26 - 0.12 * Math.max(0, -Math.cos(ph)));
      p.armB = limb(-sw * 0.75 * Math.cos(ph), -0.26 - 0.12 * Math.max(0, Math.cos(ph)));
      p.x = Math.sin(ph) * heavy * 1.5;
      p.extra = Math.sin(ph * 2) * 0.08 + 0.12;
      p.tail = Math.sin(ph) * 0.2;
      p.spin = ph;
      moveHold(p, hold, ph, false);
      break;
    }
    case "run": {
      const sw = 0.82 - heavy * 0.2;
      p.legF = stride(ph, sw, 1.7, 0.12);
      p.legB = stride(ph + Math.PI, sw, 1.7, 0.12);
      p.lift = Math.abs(Math.sin(ph + 0.5)) ** 1.5 * (4.6 - heavy * 2);
      p.body = 0.26 + heavy * 0.08 + Math.cos(ph * 2) * 0.03;
      p.head = -0.2 - heavy * 0.05;
      p.armF = limb(sw * 0.95 * Math.cos(ph) + 0.1, -1.25);
      p.armB = limb(-sw * 0.95 * Math.cos(ph) + 0.1, -1.25);
      p.extra = 0.55 + Math.sin(ph * 2) * 0.14;
      p.tail = 0.4 + Math.sin(ph * 2) * 0.2;
      p.spin = ph * 2;
      moveHold(p, hold, ph, true);
      break;
    }
    case "jump": {
      const k = ease(clamp(u * 1.3));
      p.grounded = false;
      p.lift = 2;
      p.body = 0.14;
      p.head = -0.18;
      p.legF = limb(mix(-0.3, -1.05, k), mix(0.2, 1.5, k), 0.5);
      p.legB = limb(mix(0.5, 0.35, k), mix(0.1, 0.75, k), 0.6);
      p.armF = limb(0.55, -0.9);
      p.armB = limb(-1.7, -0.6);
      p.extra = 0.2;
      restAir(p, hold, -0.6);
      break;
    }
    case "fall": {
      const k = ease(u);
      p.grounded = false;
      p.lift = 2;
      p.body = -0.03 + k * 0.05;
      p.head = 0.12;
      p.legF = limb(-0.55, 0.75 - k * 0.2, 0.35);
      p.legB = limb(0.38, 0.5, 0.55);
      p.armF = limb(-1.75 - k * 0.3, -0.45);
      p.armB = limb(1.75 + k * 0.2, -0.35);
      p.extra = 1 + k * 0.25;
      restAir(p, hold, -0.9);
      break;
    }
    case "land": {
      const k = 1 - out3(u);
      p.body = 0.08 + k * 0.55;
      p.head = -p.body * 0.5;
      p.legF = limb(-0.2 - k * 0.95, 0.15 + k * 1.75, -0.6 * k);
      p.legB = limb(0.15 - k * 0.35, 0.1 + k * 1.6, -0.5 * k);
      p.armF = limb(0.35 * k, -0.5);
      p.armB = limb(-0.8 * k, -0.4);
      p.extra = 0.4 * k;
      restHold(p, hold, -k * 3);
      break;
    }
    case "dash": {
      p.body = 0.72;
      p.head = -0.5;
      p.legF = limb(-0.95, 1.1 - u * 0.4, -0.2);
      p.legB = limb(0.95, 0.25 + u * 0.3, 0.5);
      p.armF = limb(1.1, -0.5);
      p.armB = limb(0.9, -0.7);
      p.extra = 1.15;
      p.tail = 0.8;
      if (hold !== "none" && hold !== "lift") p.held = hold === "gun" || hold === "long" ? 0.1 : 2.9;
      if (hold === "long") {
        p.armF = reachTo(0.3, 0.45);
        p.reach = true;
      }
      break;
    }
    case "wall": {
      p.grounded = false;
      p.body = -0.12;
      p.head = -0.1;
      p.legF = limb(-1.15, 1.35, 0.2);
      p.legB = limb(-0.35, 0.75, 0.3);
      p.armF = limb(-2.3, -0.45);
      p.armB = limb(-1.5, -0.5);
      p.extra = 0.3;
      restAir(p, hold, 1.2);
      if (hold !== "none") p.armF = limb(0.5, -0.4);
      break;
    }
    case "climb": {
      const s = Math.sin(ph);
      p.grounded = false;
      p.body = 0.04 + s * 0.04;
      p.head = -0.25;
      p.armF = limb(-2.35 + s * 0.45, -0.5 - s * 0.35);
      p.armB = limb(-2.35 - s * 0.45, -0.5 + s * 0.35);
      p.legF = limb(-0.75 + s * 0.5, 1.15 - s * 0.6, 0.1);
      p.legB = limb(-0.75 - s * 0.5, 1.15 + s * 0.6, 0.1);
      p.held = 1.9;
      break;
    }
    case "aim":
    case "attack": {
      fightStance(p, 0.8);
      p.extra = 0.15;
      if (hold === "gun" || hold === "long") {
        const kick = name === "attack" ? Math.max(0, 1 - Math.abs(u - 0.18) * 3.4) : 0;
        aimAt(p, hold, take.aim ?? 0, kick);
        break;
      }
      const wind = ease(span(u, 0, 0.22)), hit = out3(span(u, 0.22, 0.62)), rest = ease(span(u, 0.72, 1));
      swingArms(p, hold, take, wind, hit, rest, heavy);
      break;
    }
    case "cast": {
      const k = out3(span(u, 0, 0.35)), push = Math.sin(clamp((u - 0.35) / 0.4) * Math.PI);
      fightStance(p, 0.6);
      p.body = -0.12 * k + push * 0.28;
      p.head = -0.08;
      p.armF = reachTo(0.35 + push * 0.5, mix(0.6, -0.12, k));
      p.armB = reachTo(0.3 + push * 0.5, mix(0.6, 0.08, k));
      p.held = hold === "pole" ? -1.35 + push * 0.5 : -0.5;
      p.extra = 0.3 * k;
      p.squash = push * 0.01;
      break;
    }
    case "tell": {
      const j = Math.sin(u * TAU * 2) * 0.02;
      fightStance(p, 1);
      p.extra = 0.2;
      if (hold === "gun" || hold === "long") {
        aimAt(p, hold, take.aim ?? 0, 0);
        p.held += j;
      } else swingArms(p, hold, take, 1, 0, 0, heavy, j);
      break;
    }
    case "hurt": {
      const k = 1 - u * 0.5;
      p.x = -3 * k;
      p.body = -0.38 * k;
      p.head = 0.35 * k;
      p.legF = limb(-0.5 * k, 0.35, -0.1);
      p.legB = limb(0.3 * k, 0.5, -0.2);
      p.armF = limb(-1.0 * k, -0.7);
      p.armB = limb(-0.7 * k, -0.9);
      p.held = 0.9;
      p.extra = 0.4 * k;
      break;
    }
    case "stun": {
      const s = Math.sin(ph);
      p.body = 0.34 + s * 0.07;
      p.head = 0.32 + s * 0.09;
      p.x = s * 1.6;
      p.legF = limb(-0.3, 0.45, -0.15);
      p.legB = limb(0.2, 0.35, -0.25);
      p.armF = limb(-0.35 + s * 0.08, -0.1);
      p.armB = limb(-0.3 + s * 0.06, -0.12);
      p.held = 1.35;
      break;
    }
    case "dead": {
      const buckle = ease(span(u, 0, 0.4)), fall = ease(span(u, 0.25, 0.85));
      p.body = 0.25 * buckle * (1 - fall) - 0.12 * fall;
      p.head = 0.45 * buckle * (1 - fall) + 0.1 * fall;
      p.legF = limb(-0.95 * buckle * (1 - fall * 0.75), 1.65 * buckle * (1 - fall * 0.65), -0.1);
      p.legB = limb(-0.35 * buckle * (1 - fall) + 0.12 * fall, 1.5 * buckle * (1 - fall * 0.85), 0.2);
      p.armF = limb(-0.4 * buckle - 2.55 * fall, -0.5 + 0.2 * fall);
      p.armB = limb(-0.3 * buckle + 0.35 * fall, -0.4 + 0.2 * fall);
      p.rot = -1.46 * fall;
      p.held = 1.2 - 2.86 * fall;
      p.extra = 0.4 * fall;
      p.glow = 1 - fall;
      break;
    }
    case "sit": {
      p.legF = limb(-1.45, 1.4, 0);
      p.legB = limb(-1.4, 1.45, 0);
      p.armF = limb(-0.7, -0.6);
      p.armB = limb(-0.7, -0.6);
      p.grounded = false;
      break;
    }
    case "off":
      p.glow = 0;
      restHold(p, hold, 0);
      break;
    default:
      restHold(p, hold, 0);
  }
  return p;
}

function restAir(p: Pose, hold: DrawingHold, held: number): void {
  if (hold === "none") return;
  if (hold === "gun" || hold === "long") {
    p.armF = reachTo(0.42, 0.4);
    p.held = 0.1;
    if (hold === "long") p.reach = true;
  } else {
    p.armF = limb(-0.6, -0.8);
    p.held = held;
  }
}

function swingArms(p: Pose, hold: DrawingHold, take: Take, wind: number, hit: number, rest: number, heavy: number, jitter = 0): void {
  const combo = (take.combo ?? 0) % 3;
  if (hold === "none") {
    const lead = combo % 2 === 0;
    const jab = reachTo(mix(mix(0.3, -0.18, wind), 0.96, hit) * (1 - rest * 0.5), mix(0.4, 0.05, hit));
    const guard = reachTo(0.28, 0.3 + jitter);
    p.armF = lead ? jab : guard;
    p.armB = lead ? guard : jab;
    p.body = -0.14 * wind * (1 - hit) + 0.34 * hit * (1 - rest * 0.6);
    p.head = -0.1;
    p.x = 5 * hit * (1 - rest);
    if (heavy > 0.5) {
      p.armF = limb(mix(-2.9 * wind, -0.9, hit), -0.35);
      p.armB = limb(mix(-2.7 * wind, -0.8, hit), -0.35);
      p.body = -0.3 * wind * (1 - hit) + 0.6 * hit * (1 - rest * 0.6);
    }
    return;
  }
  if (hold === "pole") {
    p.armF = reachTo(mix(mix(0.35, -0.28, wind), 0.8, hit) - rest * 0.3, 0.3);
    p.held = 0.05 + jitter;
    p.reach = true;
    p.body = -0.1 * wind * (1 - hit) + 0.32 * hit * (1 - rest * 0.6);
    p.x = 6 * hit * (1 - rest);
    return;
  }
  const under = combo === 1;
  const a0 = under ? 2.3 : -2.55, a1 = under ? -1.25 : 0.75;
  const arc = mix(mix(0.62, a0, wind), a1, hit) + jitter;
  const r = mix(0.6, 0.93, hit);
  const hand = mix(under ? 2.2 : -2.0, under ? -0.7 : 0.55, hit);
  p.armF = wind < 1 ? reachTo(mix(0.3, Math.cos(hand) * r, wind), mix(0.7, 0.1 + Math.sin(hand) * r, wind)) : reachTo(Math.cos(hand) * r, 0.1 + Math.sin(hand) * r);
  p.held = arc;
  if (hold === "heavy") p.reach = true;
  else p.armB = limb(mix(-0.9 * wind, 0.9, hit), -0.7);
  p.body = (under ? 0.2 : -0.24) * wind * (1 - hit) + (under ? 0.02 : 0.42) * hit * (1 - rest * 0.6);
  p.head = -p.body * 0.6;
  p.legF = limb(mix(-0.25, -0.62, hit), mix(0.3, 0.7, hit), -0.1);
  p.legB = limb(mix(0.2, 0.62, hit), 0.2, -0.45 * hit - 0.15);
  p.x = 6 * hit * (1 - rest * 0.7);
  p.extra = 0.6 * hit;
}

export function beastPose(name: PoseName, u: number, take: Take): Pose {
  const p = base();
  const ph = u * TAU;
  p.legF = p.legB = limb(0, 0.05);
  p.farF = p.farB = limb(0.06, 0.05);
  p.held = 0;
  const go = (sw: number, knee: number, off: number, pair: number) => {
    p.legF = stride(ph, sw, knee);
    p.farF = stride(ph + pair, sw, knee);
    p.legB = stride(ph + off, sw, knee);
    p.farB = stride(ph + off + pair, sw, knee);
  };
  switch (name) {
    case "idle": {
      const b = Math.sin(ph);
      p.squash = b * 0.012;
      p.head = b * 0.05;
      p.tail = Math.sin(ph + 1) * 0.18;
      break;
    }
    case "walk":
    case "climb":
      go(0.4, 0.75, Math.PI * 0.5, Math.PI);
      p.body = Math.sin(ph * 2) * 0.02;
      p.head = Math.sin(ph * 2 + 0.6) * 0.06;
      p.tail = Math.sin(ph) * 0.25;
      break;
    case "run":
      go(0.78, 1.25, Math.PI * 1.05, 0.7);
      p.body = Math.sin(ph) * 0.11;
      p.lift = Math.max(0, Math.sin(ph + 2)) * 6;
      p.head = -Math.sin(ph) * 0.12;
      p.tail = 0.3 + Math.sin(ph) * 0.3;
      break;
    case "jump":
    case "dash":
      p.grounded = name === "dash";
      p.body = name === "jump" ? -0.28 : 0.04;
      p.legF = limb(-0.95, 0.5);
      p.farF = limb(-0.75, 0.6);
      p.legB = limb(0.85, 0.3);
      p.farB = limb(0.65, 0.4);
      p.tail = 0.5;
      p.lift = 2;
      break;
    case "fall":
      p.grounded = false;
      p.body = 0.2;
      p.legF = limb(-0.5, 0.2);
      p.farF = limb(-0.35, 0.3);
      p.legB = limb(0.2, 0.7);
      p.farB = limb(0.35, 0.6);
      p.tail = -0.6;
      break;
    case "land":
    case "tell": {
      const k = name === "land" ? 1 - u : 1;
      p.body = 0.1 * k;
      p.legF = limb(-0.7 * k, 1.1 * k);
      p.farF = limb(-0.6 * k, 1.1 * k);
      p.legB = limb(-0.45 * k, 1.05 * k);
      p.farB = limb(-0.35 * k, 1.05 * k);
      p.head = -0.25 * k + (name === "tell" ? Math.sin(u * TAU * 2) * 0.05 : 0);
      p.tail = -0.4 * k;
      break;
    }
    case "attack":
    case "aim":
    case "cast": {
      const w = ease(span(u, 0, 0.25)), h = out3(span(u, 0.25, 0.6)), r = ease(span(u, 0.7, 1));
      p.x = -5 * w * (1 - h) + 12 * h * (1 - r);
      p.body = 0.1 * w * (1 - h) - 0.26 * h * (1 - r);
      p.head = -0.4 * w * (1 - h) + 0.45 * h * (1 - r);
      p.legF = limb(-0.3 * w - 0.7 * h * (1 - r), 0.8 * w * (1 - h) + 0.2);
      p.farF = limb(-0.2 * w - 0.5 * h * (1 - r), 0.8 * w * (1 - h) + 0.3);
      p.legB = limb(0.2 * w + 0.4 * h * (1 - r), 0.2);
      p.farB = limb(0.3 * w + 0.4 * h * (1 - r), 0.2);
      p.tail = 0.5 * h;
      break;
    }
    case "hurt":
      p.x = -4 * (1 - u);
      p.body = -0.16 * (1 - u);
      p.head = 0.35 * (1 - u);
      p.tail = -0.3;
      break;
    case "stun":
      p.body = Math.sin(ph) * 0.05;
      p.head = 0.35 + Math.sin(ph) * 0.12;
      break;
    case "dead": {
      const k = ease(clamp(u * 1.2));
      p.legF = limb(-0.9 * k, 0.5 * k);
      p.farF = limb(-0.5 * k, 0.4 * k);
      p.legB = limb(0.9 * k, 0.4 * k);
      p.farB = limb(0.5 * k, 0.3 * k);
      p.head = 0.3 * k;
      p.rot = -0.12 * k;
      p.tail = 0.4 * k;
      p.glow = 1 - k;
      p.squash = -0.2 * k;
      break;
    }
    case "off":
      p.glow = 0;
      break;
    default:
  }
  void take;
  return p;
}

export function flyerPose(name: PoseName, u: number): Pose {
  const p = base();
  const ph = u * TAU;
  p.grounded = false;
  p.legF = p.legB = limb(0.25 + Math.sin(ph) * 0.06, 0.3);
  p.wing = Math.sin(ph) * 0.8 - 0.1;
  p.lift = 2 + Math.cos(ph) * 2.4;
  p.tail = Math.sin(ph - 0.8) * 0.18;
  p.extra = Math.sin(ph - 0.8) * 0.12;
  p.body = 0.04;
  if (name === "run" || name === "dash" || name === "walk") {
    p.body = name === "walk" ? 0.1 : 0.24;
    p.legF = p.legB = limb(0.8, 0.3);
  } else if (name === "attack" || name === "aim" || name === "cast") {
    const h = Math.sin(clamp(u) * Math.PI);
    p.body = 0.3 * h;
    p.x = 8 * h;
    p.wing = 0.9 - h * 1.5;
    p.head = 0.2 * h;
    p.legF = p.legB = limb(-0.8 * h, 0.2);
  } else if (name === "tell") {
    p.body = -0.24;
    p.wing = 1.05 + Math.sin(u * TAU * 2) * 0.08;
  } else if (name === "hurt" || name === "stun") {
    p.body = -0.3;
    p.wing = 0.6;
  } else if (name === "dead") {
    p.rot = 1.1 * ease(u);
    p.wing = 0.9;
    p.lift = 2 - 2 * u;
    p.glow = 1 - u;
    p.grounded = u > 0.5;
  } else if (name === "fall") p.wing = 0.9;
  return p;
}

export function machinePose(name: PoseName, u: number, take: Take): Pose {
  const p = base();
  const ph = u * TAU;
  p.legF = limb(0, 0);
  p.legB = limb(0, 0);
  p.armF = limb(0, 0);
  p.armB = limb(0, 0);
  p.glow = 0.8 + 0.2 * Math.sin(ph);
  p.y = Math.sin(ph) * 0.4;
  p.extra = 0;
  if (name === "walk" || name === "run") {
    p.spin = ph;
    p.legF = stride(ph, 0.34, 0.5);
    p.legB = stride(ph + Math.PI, 0.34, 0.5);
    p.y = Math.sin(ph * 2) * 0.7;
    p.body = 0.04;
  } else if (name === "attack" || name === "aim" || name === "cast") {
    const k = name === "aim" ? 0 : Math.max(0, 1 - Math.abs(u - 0.2) * 3);
    p.held = (take.aim ?? 0) - k * 0.1;
    p.x = -4 * k;
    p.armF = limb(-0.9 * Math.sin(u * Math.PI), 0);
    p.body = -0.05 * k;
    p.glow = 1;
  } else if (name === "tell") {
    p.held = take.aim ?? 0;
    p.y = Math.sin(u * TAU * 3) * 0.8;
    p.armF = limb(0.5, 0);
    p.glow = 1;
  } else if (name === "hurt") {
    p.x = -3 * (1 - u);
    p.body = -0.12;
  } else if (name === "stun" || name === "off") {
    p.body = 0.1;
    p.glow = name === "off" ? 0 : 0.3;
    p.held = 0.5;
  } else if (name === "dead") {
    const k = ease(u);
    p.body = 0.22 * k;
    p.held = 0.7 * k;
    p.y = 0;
    p.squash = -0.16 * k;
    p.glow = 1 - k;
    p.armF = limb(0.3 * k, 0.4 * k);
  }
  return p;
}

export function blobPose(name: PoseName, u: number): Pose {
  const p = base();
  const ph = u * TAU;
  const s = Math.sin(ph);
  p.squash = s * 0.05;
  if (name === "walk" || name === "run") {
    p.squash = s * 0.17;
    p.lift = Math.max(0, s) * 7;
    p.body = Math.cos(ph) * 0.05;
  } else if (name === "jump") p.squash = 0.2;
  else if (name === "fall") p.squash = 0.12;
  else if (name === "land") p.squash = -0.3 * (1 - u);
  else if (name === "tell") p.squash = -0.2 + Math.sin(u * TAU * 2) * 0.03;
  else if (name === "attack" || name === "cast" || name === "aim") {
    const h = Math.sin(clamp(u) * Math.PI);
    p.squash = 0.25 * h;
    p.x = 9 * h;
    p.body = 0.16 * h;
  } else if (name === "hurt") p.squash = -0.2 * (1 - u);
  else if (name === "dead") {
    p.squash = -0.72 * ease(u);
    p.glow = 1 - u;
  }
  return p;
}

export function thingPose(name: PoseName, u: number): Pose {
  const p = base();
  p.legF = p.legB = p.armF = p.armB = limb(0, 0);
  p.extra = 0;
  p.held = 0;
  if (name === "open") {
    p.extra = ease(u);
    p.glow = 1;
  } else if (name === "on") {
    p.extra = 1;
    p.glow = 0.86 + 0.14 * Math.sin(u * TAU);
  } else if (name === "off") p.glow = 0;
  return p;
}
