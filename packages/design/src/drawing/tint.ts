export type Rgb = [number, number, number];

export function rgbOf(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const c8 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

export const hexOf = (r: number, g: number, b: number): string => "#" + ((c8(r) << 16) | (c8(g) << 8) | c8(b)).toString(16).padStart(6, "0");

export function blend(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [ar, ag, ab] = rgbOf(a), [br, bg, bb] = rgbOf(b);
  return hexOf(ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k);
}

export const lumaOf = (hex: string): number => {
  const [r, g, b] = rgbOf(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

export function hslOf(hex: string): Rgb {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255) as Rgb;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

export function fromHsl(h: number, s: number, l: number): string {
  const H = (((h % 360) + 360) % 360) / 60;
  const S = Math.max(0, Math.min(1, s)), L = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * L - 1)) * S, x = c * (1 - Math.abs((H % 2) - 1)), m = L - c / 2;
  const [r, g, b] = H < 1 ? [c, x, 0] : H < 2 ? [x, c, 0] : H < 3 ? [0, c, x] : H < 4 ? [0, x, c] : H < 5 ? [x, 0, c] : [c, 0, x];
  return hexOf((r! + m) * 255, (g! + m) * 255, (b! + m) * 255);
}

export const lift = (hex: string, t: number): string => blend(hex, "#ffffff", t);
export const sink = (hex: string, t: number): string => blend(hex, "#000000", t);

export function mute(hex: string, keep: number): string {
  const l = lumaOf(hex) * 255;
  const [r, g, b] = rgbOf(hex);
  return hexOf(l + (r - l) * keep, l + (g - l) * keep, l + (b - l) * keep);
}

export function atLuma(hex: string, l: number): string {
  const now = lumaOf(hex);
  return now > l ? blend(hex, "#000000", 1 - l / Math.max(0.001, now)) : blend(hex, "#ffffff", (l - now) / Math.max(0.001, 1 - now));
}

export const contrast = (a: string, b: string): number => Math.abs(lumaOf(a) - lumaOf(b));

export function apart(hex: string, from: string, min: number): string {
  if (contrast(hex, from) >= min) return hex;
  const f = lumaOf(from);
  return atLuma(hex, f + min <= 0.94 ? f + min : f - min);
}
