import { mix } from "../../assets/color";

export const FOG_CLEAR = 4;
export const FOG_SPAN = 14;
export const FOG_SPAN_OVERHEAD = 6;
export const FOG_ROLL_S = 5;
export const FOG_DAY = 0xc9ced4;
export const FOG_NIGHT = 0x3b4456;
const FOG_TINT = 0.8;

export function fogTarget(weather: string | undefined, lighting: string | undefined): number {
  if (weather !== "fog") return 0;
  return lighting === "eerie" || lighting === "dark" || lighting === "night" ? 1 : 0.6;
}

export function easeFog(cur: number, target: number, dt: number): number {
  const k = 1 - Math.exp(-Math.max(0, dt) / FOG_ROLL_S);
  const v = cur + (target - cur) * k;
  return Math.abs(v - target) < 1e-3 ? target : v;
}

export function hazeRange(near: number, far: number, focus: number, amt: number, span = FOG_SPAN): { near: number; far: number } {
  if (!(amt > 0)) return { near, far };
  const a = Math.min(1, amt);
  const clear = focus + FOG_CLEAR;
  const n = Math.max(clear, near + (clear - near) * a);
  const f = far + (n + span - far) * a;
  return { near: n, far: Math.max(n + 6, Math.min(far, f)) };
}

export function hazeColor(sceneFog: number, night: number, amt: number): number {
  if (!(amt > 0)) return sceneFog;
  const own = mix(FOG_DAY, FOG_NIGHT, Math.max(0, Math.min(1, night)));
  return mix(sceneFog, own, FOG_TINT * Math.min(1, amt));
}
