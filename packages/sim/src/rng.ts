/** mulberry32 over a 32-bit state kept in saved data, so save/load resumes the stream exactly. */
export function nextRandom(d: { rng: number }): number {
  let t = (d.rng = (d.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Stable 32-bit hash of a string (FNV-1a), for seeding sub-streams. */
export function hashStr(s: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
