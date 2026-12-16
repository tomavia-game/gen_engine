/**
 * Run worlds of a run-based game (#220). The browser rebuilds the world from (spec, seed), and a world
 * ships only once the bots have played it, so a game built in runs has a small fixed set of worlds:
 * run r is built and played from runSeed(meta.seed, r % meta.runs). Run 0 is meta.seed itself, so a
 * game without meta.runs, and run 0 of one with it, is the world every stored game has.
 *
 * The other seeds come from an integer hash (Math.imul, shifts and xor are exact in every engine): the
 * same in the sim, the bots, worldgen and the browser.
 */

/** Most run worlds a game may carry (each is a whole playthrough for the bots). */
export const RUNS_MAX = 4;
/** How many run worlds the pipeline gives a new run-based game. */
export const RUNS_DEFAULT = 3;

/** The world (and simulation) seed of run `r`: `seed` itself for run 0, else a stable hash of both. */
export function runSeed(seed: number, r: number): number {
  if (r <= 0) return seed;
  let h = (seed ^ Math.imul(r, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  // A positive int below 2^31 (a seed in the schema's range), never the play seed itself.
  const out = h % 2147483647;
  return out === seed ? (out + r) % 2147483647 : out;
}

/** Number of run worlds a spec has (1 without meta.runs). */
export function runCount(spec: { meta: { runs?: number } }): number {
  return spec.meta.runs && spec.meta.runs >= 2 ? spec.meta.runs : 1;
}

/** Seed of the world run `r` (counting every run since the start) plays in. */
export function runWorldSeed(spec: { meta: { seed: number; runs?: number } }, r: number, seed = spec.meta.seed): number {
  return runSeed(seed, r % runCount(spec));
}
