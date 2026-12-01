/** Colour helpers shared by placeholders, procedural textures and the renderer. Colours are 0xRRGGBB numbers. */

export function hex(c: string | undefined, fallback = 0xffffff): number {
  if (!c) return fallback;
  const s = c.startsWith("#") ? c.slice(1) : c;
  if (s.length === 3) {
    const r = parseInt(s[0]! + s[0]!, 16), g = parseInt(s[1]! + s[1]!, 16), b = parseInt(s[2]! + s[2]!, 16);
    return Number.isNaN(r + g + b) ? fallback : (r << 16) | (g << 8) | b;
  }
  const n = parseInt(s.slice(0, 6), 16);
  return Number.isNaN(n) ? fallback : n;
}

export const rgb = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
export const fromRgb = (r: number, g: number, b: number): number =>
  (clamp255(r) << 16) | (clamp255(g) << 8) | clamp255(b);
const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

export function mix(a: number, b: number, t: number): number {
  if (!(t >= 0)) t = 0;
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return fromRgb(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

export const scale = (c: number, k: number): number => {
  const [r, g, b] = rgb(c);
  return fromRgb(r * k, g * k, b * k);
};

export const lighten = (c: number, t: number) => mix(c, 0xffffff, t);
export const darken = (c: number, t: number) => mix(c, 0x000000, t);

/** Per-channel multiply, as a multiply blend would. */
export function mul(a: number, b: number): number {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return fromRgb((ar * br) / 255, (ag * bg) / 255, (ab * bb) / 255);
}

export function luma(c: number): number {
  const [r, g, b] = rgb(c);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** HSL with h in degrees, s and l in 0..1. */
export function toHsl(c: number): [number, number, number] {
  const [r8, g8, b8] = rgb(c);
  const r = r8 / 255, g = g8 / 255, b = b8 / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

export function fromHsl(h: number, s: number, l: number): number {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return fromRgb((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export const css = (c: number, a = 1): string => {
  const [r, g, b] = rgb(c);
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};

/** Element colours used for hit sparks, projectiles, pools and status tints. */
export const ELEMENT_COLORS: Record<string, number> = {
  none: 0xfff2d6,
  fire: 0xff7a2a,
  ice: 0x8fe6ff,
  poison: 0x9dff4a,
  electric: 0xfff04a,
  arcane: 0xd07bff,
};
export const elementColor = (e: string | undefined, fallback = 0xfff2d6): number =>
  (e ? ELEMENT_COLORS[e] ?? matchElement(e) : undefined) ?? fallback;

/** Variants like "pool_fire" or "ice_bolt" carry the element inside the string. */
function matchElement(s: string): number | undefined {
  for (const k of Object.keys(ELEMENT_COLORS)) if (k !== "none" && s.includes(k)) return ELEMENT_COLORS[k];
  return undefined;
}
