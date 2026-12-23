export const RUNS_MAX = 4;
export const RUNS_DEFAULT = 3;

export function runSeed(seed: number, r: number): number {
  if (r <= 0) return seed;
  let h = (seed ^ Math.imul(r, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  const out = h % 2147483647;
  return out === seed ? (out + r) % 2147483647 : out;
}

export function runCount(spec: { meta: { runs?: number } }): number {
  return spec.meta.runs && spec.meta.runs >= 2 ? spec.meta.runs : 1;
}

export function runWorldSeed(spec: { meta: { seed: number; runs?: number } }, r: number, seed = spec.meta.seed): number {
  return runSeed(seed, r % runCount(spec));
}
