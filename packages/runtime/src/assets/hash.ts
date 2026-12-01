/**
 * Small deterministic hashes and a seeded PRNG for visual variation.
 * The renderer never needs cryptographic quality, only stable results so the
 * same world always looks the same (screenshots, thumbnails, alt choice).
 */

/** FNV-1a 32-bit hash of a string. */
export function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Integer hash of a grid position (and optional salt). */
export function hash2(x: number, y: number, salt = 0): number {
  let h = Math.imul((x | 0) ^ 0x27d4eb2d, 0x9e3779b1) ^ Math.imul((y | 0) + 0x165667b1, 0x85ebca77) ^ Math.imul(salt | 0, 0xc2b2ae3d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

/** Hash to a float in [0, 1). */
export const hash01 = (x: number, y: number, salt = 0): number => hash2(x, y, salt) / 4294967296;

/** Mulberry32 PRNG. Returns a function producing floats in [0, 1). */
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

/** Smooth 1D value noise in [-1, 1], cheap enough for per-frame use. */
export function noise1(x: number, seed = 0): number {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash01(i, seed, 7) * 2 - 1;
  const b = hash01(i + 1, seed, 7) * 2 - 1;
  const u = f * f * (3 - 2 * f);
  return a + (b - a) * u;
}
