export const MOTION = {
  follow: { first: 0.03, chase: 0.08, overhead: 0.15 },
  overheadFollow: false as boolean,
  reverse: 0.45,
  maxCamTurn: 300,
  followSpeed: 3,
  viewBand: 8,
  snapPerTick: 4,
  maxDrawnTurn: 540,
} as const;

export function limitTurn(drawn: number | undefined, target: number, maxStep: number, snap = false): number {
  if (drawn === undefined || snap || !Number.isFinite(drawn)) return target;
  const d = wrapAngle(target - drawn);
  return Math.abs(d) <= maxStep ? target : drawn + Math.sign(d) * maxStep;
}

const TAU = Math.PI * 2;
export const wrapAngle = (a: number): number => a - TAU * Math.floor((a + Math.PI) / TAU);

export const ticksSince = (last: number, tick: number): number => Math.max(1, tick - last);

export const prevPose = (last: number, cur: number, ticks: number): number => cur - (cur - last) / Math.max(1, ticks);

export const prevAngle = (last: number, cur: number, ticks: number): number => cur - wrapAngle(cur - last) / Math.max(1, ticks);

export const isJump = (dist: number, ticks: number, perTick: number = MOTION.snapPerTick): boolean => dist / Math.max(1, ticks) > perTick;

export interface Follow {
  v: number;
  rate: number;
}

export function followAngle(f: Follow, target: number, dt: number, t: number, maxRate = Infinity): number {
  if (dt <= 0) return f.v;
  if (t <= 1e-4) {
    f.rate = 0;
    return (f.v = f.v + wrapAngle(target - f.v));
  }
  const w = 2 / t;
  const x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const err = -wrapAngle(target - f.v);
  const tmp = (f.rate + w * err) * dt;
  f.rate = (f.rate - w * tmp) * e;
  const to = f.v - err;
  let out = to + (err + tmp) * e;
  if (to - f.v > 0 === out > to) {
    out = to;
    f.rate = 0;
  }
  if (Math.abs(out - f.v) > maxRate * dt) {
    out = f.v + Math.sign(out - f.v) * maxRate * dt;
    f.rate = Math.sign(f.rate) * Math.min(Math.abs(f.rate), maxRate);
  }
  f.v = out;
  return f.v;
}

export interface DirView {
  i: number;
  flip: boolean;
}

export function viewAngle(heading: number, camYaw: number): number {
  const fx = Math.sin(camYaw), fy = -Math.cos(camYaw);
  const rx = Math.cos(camYaw), ry = Math.sin(camYaw);
  const hx = Math.cos(heading), hy = Math.sin(heading);
  return Math.atan2(hx * rx + hy * ry, -(hx * fx + hy * fy));
}

export function sectorView(a: number): DirView {
  const sector = Math.round(Math.abs(a) / (Math.PI / 4));
  return { i: Math.min(4, sector), flip: a < 0 && sector > 0 && sector < 4 };
}

export const viewCentre = (v: DirView): number => (v.flip ? -1 : 1) * v.i * (Math.PI / 4);

export function dirView(a: number, prev: DirView | null | undefined, band: number = (MOTION.viewBand * Math.PI) / 180): DirView {
  const next = sectorView(a);
  if (!prev || (next.i === prev.i && next.flip === prev.flip)) return next;
  const off = Math.abs(wrapAngle(a - viewCentre(prev)));
  return off <= Math.PI / 8 + band ? prev : next;
}
