/**
 * Integer-hash value noise for the open world.
 *
 * Cross-browser determinism: only integer hashing, + - * /, Math.floor and
 * Math.sqrt (correctly rounded everywhere) and polynomial smoothing are used,
 * never Math.sin, exp, pow or other functions engines may round differently.
 * `src/open/hygiene.test.ts` enforces that for this whole folder.
 */

/** Hash of a lattice point and a seed to [0, 1). */
export function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ (seed | 0)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Value noise at (x, y) with lattice spacing `period`, in [0, 1). */
export function valueNoise(x: number, y: number, period: number, seed: number): number {
  const fx = x / period, fy = y / period;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = smooth(fx - ix), ty = smooth(fy - iy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/** Three octaves of value noise, normalised to [0, 1). */
export function fractal(x: number, y: number, base: number, seed: number): number {
  return valueNoise(x, y, base, seed) * 0.55 + valueNoise(x, y, base / 2, seed + 101) * 0.3 + valueNoise(x, y, base / 4, seed + 202) * 0.15;
}

/** A whole N x N field of fractal noise. */
export function noiseField(n: number, base: number, seed: number): Float32Array {
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[y * n + x] = fractal(x, y, base, seed);
  return out;
}
