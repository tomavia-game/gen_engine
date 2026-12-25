export type Rgb = readonly [number, number, number];

export const AA_TEXT = 4.5;
export const AA_SHAPE = 3;
export const INK_FLOOR = 7;

export function rgbOf(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexOf(rgb: Rgb): string {
  return `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
}

export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastOf(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function mixHex(a: string, b: string, share: number): string {
  const p = rgbOf(a), q = rgbOf(b);
  return hexOf([0, 1, 2].map((i) => p[i]! + (q[i]! - p[i]!) * share) as unknown as Rgb);
}

export const isDark = (hex: string): boolean => luminance(hex) < 0.18;
export const farEnd = (paper: string): string => (contrastOf("#ffffff", paper) >= contrastOf("#000000", paper) ? "#ffffff" : "#000000");

const STEPS = 40;

export function readableOn(color: string, papers: string | readonly string[], floor: number): string {
  const all = typeof papers === "string" ? [papers] : papers;
  const ok = (c: string) => all.every((p) => contrastOf(c, p) >= floor);
  if (ok(color)) return color;
  const end = farEnd(all[0]!);
  for (let i = 1; i <= STEPS; i++) {
    const c = mixHex(color, end, i / STEPS);
    if (ok(c)) return c;
  }
  return end;
}

export function saturationOf(hex: string): number {
  const [r, g, b] = rgbOf(hex);
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  return hi === 0 ? 0 : (hi - lo) / hi;
}

export function towardGrey(hex: string, share: number): string {
  const [r, g, b] = rgbOf(hex);
  const y = Math.round(0.3 * r + 0.59 * g + 0.11 * b);
  return mixHex(hex, hexOf([y, y, y]), share);
}
