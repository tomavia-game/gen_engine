/** Small, dependency-free text and id helpers shared by compile and the stages. */

/** lower_snake_case id that satisfies the spec's Id regex (^[a-z][a-z0-9_]{0,47}$). */
export function slug(input: unknown, fallback = "x"): string {
  const s = String(input ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
  let out = s || slug(fallback, "x");
  if (!/^[a-z]/.test(out)) out = `x_${out}`;
  if (out.length > 48) out = out.slice(0, 48).replace(/_+$/, "");
  return out;
}

/** Truncate to max characters, preferring a word boundary, without dangling punctuation. */
export function clip(input: unknown, max: number): string {
  const s = String(input ?? "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  const base = sp > max * 0.6 ? cut.slice(0, sp) : cut;
  return base.replace(/[\s,;:–—-]+$/, "");
}

export function words(s: string): string[] {
  return String(s ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}
const STOP = new Set(["the", "a", "an", "of", "and", "with", "in", "on", "to", "for", "at", "by", "or", "is", "its"]);

/** Token-overlap similarity in 0..1 (Dice coefficient on word sets plus a containment bonus). */
export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const wa = new Set(words(a.replace(/_/g, " ")));
  const wb = new Set(words(b.replace(/_/g, " ")));
  if (!wa.size || !wb.size) return 0;
  let common = 0;
  for (const w of wa) if (wb.has(w)) common++;
  const dice = (2 * common) / (wa.size + wb.size);
  const contain = a.includes(b) || b.includes(a) ? 0.25 : 0;
  return Math.min(1, dice + contain);
}

/** FNV-1a 32-bit hash, for deterministic choices in code. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function num(x: unknown, fallback: number): number {
  const n = typeof x === "number" ? x : typeof x === "string" ? Number(x) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

export function int(x: unknown, fallback: number, lo: number, hi: number): number {
  return clamp(Math.round(num(x, fallback)), lo, hi);
}

export const tier = (x: unknown, fallback = 3) => int(x, fallback, 1, 5);

export function arr<T = unknown>(x: unknown): T[] {
  return Array.isArray(x) ? (x as T[]) : [];
}

export function str(x: unknown): string {
  return typeof x === "string" ? x : x == null ? "" : String(x);
}

export function bool(x: unknown, fallback = false): boolean {
  return typeof x === "boolean" ? x : x === "true" ? true : x === "false" ? false : fallback;
}

export function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

/** A slug not yet in `used` (suffixing _2, _3... within the 48-char limit). Adds it to `used`. */
export function uniqueSlug(base: string, used: Set<string>): string {
  let id = base;
  for (let i = 2; used.has(id); i++) id = `${base.slice(0, 44).replace(/_+$/, "")}_${i}`;
  used.add(id);
  return id;
}

export function titleCase(s: string): string {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
