import { Flag } from "@gen/spec";

export const SKID = {
  cap: { high: 32, low: 14 } as const,
  holdS: 7,
  fadeS: 5,
  alpha: 0.85,
  len: 2.4,
  fullSpeed: 14,
  width: 0.32,
} as const;

export interface SkidMark {
  x: number;
  y: number;
  dir: number;
  len: number;
  wid: number;
}

export function skidMarks(x: number, y: number, dir: number, L: number, W: number, kind: string, speed: number): SkidMark[] {
  if (kind === "boat" || kind === "hover" || kind === "mount") return [];
  const hx = Math.cos(dir), hy = Math.sin(dir), rx = -hy, ry = hx;
  const k = Math.max(0.35, Math.min(1, Math.abs(speed) / SKID.fullSpeed));
  const len = SKID.len * k;
  const back = -L * 0.32 - len * 0.5;
  const sides = kind === "bike" ? [0] : [-(W / 2 - 0.22), W / 2 - 0.22];
  return sides.map((s) => ({ x: x + hx * back + rx * s, y: y + hy * back + ry * s, dir, len, wid: SKID.width }));
}

export function rearWheels(x: number, y: number, dir: number, L: number, W: number, kind: string): { x: number; y: number }[] {
  const hx = Math.cos(dir), hy = Math.sin(dir), rx = -hy, ry = hx;
  const sides = kind === "bike" ? [0] : [-(W / 2 - 0.22), W / 2 - 0.22];
  return sides.map((s) => ({ x: x - hx * L * 0.32 + rx * s, y: y - hy * L * 0.32 + ry * s }));
}

export interface CrashLook {
  k: number;
  sparks: number;
  dust: number;
  speed: number;
  aim: { x: number; y: number } | null;
  at: { x: number; y: number };
  trauma: number;
}

export function crashLook(x: number, y: number, speed: number, own: boolean, nx?: number, ny?: number): CrashLook {
  const k = Math.max(0, Math.min(1, speed / 20));
  const l = nx !== undefined && ny !== undefined ? Math.hypot(nx, ny) : 0;
  const aim = l > 0.01 ? { x: nx! / l, y: ny! / l } : null;
  return {
    k,
    sparks: 4 + Math.round(k * 14),
    dust: 3 + Math.round(k * 8),
    speed: 4 + k * 7,
    aim,
    at: aim ? { x: x + aim.x * 0.5, y: y + aim.y * 0.5 } : { x, y },
    trauma: own ? 0.06 + k * 0.14 : 0,
  };
}

export function ownMarkColor(accent: number): number {
  const r = (accent >> 16) & 255, g = (accent >> 8) & 255, b = accent & 255;
  const reddish = r > 120 && r > g * 1.45 && r > b * 1.45;
  const dull = Math.max(r, g, b) < 70;
  return reddish || dull ? 0x7dd3fc : accent;
}

export function ownMarked(flags: number, isDriven: boolean): boolean {
  return (flags & Flag.Owned) !== 0 && !isDriven && (flags & (Flag.Wrecked | Flag.Wrecking)) === 0;
}

export const OWN_PULSE_S = 1.6;

export const TREE_FALL_S = 0.85;
export const TREE_LAND_AT = 0.6;

export function treeFall(t: number): { lean: number; hk: number; sink: number; shade: number; done: boolean } {
  if (t >= TREE_FALL_S) return { lean: 0, hk: 0, sink: 1, shade: 0, done: true };
  const f = Math.min(1, t / TREE_LAND_AT);
  const lean = 2.6 * f * f;
  const hk = 1 / Math.sqrt(1 + lean * lean);
  const after = t > TREE_LAND_AT ? (t - TREE_LAND_AT) / (TREE_FALL_S - TREE_LAND_AT) : 0;
  return { lean, hk, sink: after, shade: 1 - 0.55 * after, done: false };
}

export interface EdgeTint {
  color: number;
  a: number;
  jitter: number;
}

export function statusEdge(flags: number, stunned: boolean, t: number): EdgeTint | null {
  if (flags & Flag.Burning) return { color: 0xff6a14, a: 0.6 + 0.12 * Math.sin(t * 17) + 0.06 * Math.sin(t * 41), jitter: 0 };
  if (stunned) return { color: 0xffe14a, a: 0.48 + 0.12 * (Math.sin(t * 53) > 0 ? 1 : 0), jitter: 0.012 * Math.sin(t * 61) };
  if (flags & Flag.Poisoned) return { color: 0x7ee04a, a: 0.5 + 0.1 * Math.sin(t * 3.2), jitter: 0 };
  if (flags & Flag.Chilled) return { color: 0x9fdcff, a: 0.58, jitter: 0 };
  return null;
}

export const RELOAD = { downS: 0.22, upS: 0.3, maxS: 2.5 } as const;

export function reloadDip(age: number, doneAge: number | null): number {
  const down = Math.min(1, age / RELOAD.downS);
  const ease = (v: number) => v * v * (3 - 2 * v);
  if (doneAge === null) return age > RELOAD.maxS + RELOAD.upS ? 0 : age > RELOAD.maxS ? ease(1 - (age - RELOAD.maxS) / RELOAD.upS) : ease(down);
  return ease(down) * ease(Math.max(0, 1 - doneAge / RELOAD.upS));
}
