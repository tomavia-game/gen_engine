/**
 * Raster measures of a rendered image, pure functions of its RGBA pixels. Same definitions as the
 * shared image metrics (src/metrics/image.ts, written in parallel); the two are unified on merge.
 *
 * - opaque: alpha above OPAQUE_ALPHA.
 * - edgeDensity: share of opaque pixels whose Sobel gradient of luminance exceeds EDGE_THRESHOLD
 *   (luminance 0..255, so 128 is a step of about an eighth of the range; transparent neighbours
 *   count as luminance 0, so a silhouette's rim is an edge).
 * - colours: distinct colours among opaque pixels after quantising each channel to 5 bits.
 * - entropy: Shannon entropy, in bits, of the 256-bin luminance histogram of opaque pixels.
 */

export interface Rgba {
  width: number;
  height: number;
  /** width * height * 4 bytes, RGBA. */
  data: Uint8Array;
}

export const OPAQUE_ALPHA = 16;
export const EDGE_THRESHOLD = 128;

export interface RasterStats {
  opaqueShare: number;
  edgeDensity: number;
  colours: number;
  entropy: number;
}

const lum = (d: Uint8Array, i: number) => (d[i + 3]! > OPAQUE_ALPHA ? 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]! : 0);

export function rasterStats(img: Rgba): RasterStats {
  const { width: w, height: h, data: d } = img;
  const L = new Float32Array(w * h);
  let opaque = 0;
  const hist = new Array<number>(256).fill(0);
  const colours = new Set<number>();
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    L[p] = lum(d, i);
    if (d[i + 3]! > OPAQUE_ALPHA) {
      opaque++;
      hist[Math.min(255, Math.round(L[p]!))]!++;
      colours.add(((d[i]! >> 3) << 10) | ((d[i + 1]! >> 3) << 5) | (d[i + 2]! >> 3));
    }
  }
  let edges = 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : L[y * w + x]!);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3]! <= OPAQUE_ALPHA) continue;
      const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
      const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      if (Math.sqrt(gx * gx + gy * gy) > EDGE_THRESHOLD) edges++;
    }
  }
  let entropy = 0;
  for (const c of hist) {
    if (!c) continue;
    const q = c / opaque;
    entropy -= q * Math.log2(q);
  }
  return { opaqueShare: opaque / (w * h), edgeDensity: opaque ? edges / opaque : 0, colours: colours.size, entropy };
}

/** Share of opaque pixels that lie inside the rectangle [x0, x1) x [y0, y1); 0 when nothing is opaque. */
export function insideShare(img: Rgba, x0: number, y0: number, x1: number, y1: number): number {
  let all = 0;
  let inside = 0;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3]! <= OPAQUE_ALPHA) continue;
      all++;
      if (x >= x0 && x < x1 && y >= y0 && y < y1) inside++;
    }
  }
  return all ? inside / all : 0;
}
