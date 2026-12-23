const HEX = "0123456789abcdef";

function mix(text: string, seed: number): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

export function traceIdOf(game: string, session: string): string {
  const text = `${game}|${session}`;
  let out = "";
  for (const seed of [0x51, 0xa7]) {
    let n = mix(text, seed);
    for (let i = 0; i < 6; i++) {
      out += HEX[n % 16];
      n = Math.floor(n / 16);
    }
  }
  return out;
}
