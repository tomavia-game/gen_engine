/**
 * Mean luminance of a sprite's own pixels (alpha-weighted, 0..1), measured once per image
 * frame on a small canvas and cached. The hurt flash (hitFlash.ts) reads it to tell a pale
 * sprite, which must flash toward a warm colour, from a darker one, which flashes white.
 * Outside a browser, or when the image cannot be read (not loaded yet, tainted), it returns
 * null and the caller keeps its default.
 */
const cache = new WeakMap<object, Map<string, number | null>>();
const SIDE = 24;
let scratch: CanvasRenderingContext2D | null | undefined;

function ctx(): CanvasRenderingContext2D | null {
  if (scratch !== undefined) return scratch;
  if (typeof document === "undefined") return (scratch = null);
  const c = document.createElement("canvas");
  c.width = c.height = SIDE;
  return (scratch = c.getContext("2d", { willReadFrequently: true }));
}

/** Rec. 601 luma of the opaque pixels of an RGBA buffer, weighted by alpha; null when nothing is opaque. */
export function meanLuma(px: ArrayLike<number>): number | null {
  let sum = 0, wsum = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const a = px[i + 3]! / 255;
    if (a < 0.1) continue;
    sum += a * (0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!) / 255;
    wsum += a;
  }
  return wsum > 0 ? sum / wsum : null;
}

/** The mean luminance of `frame` (source pixels) of `image`, or null when it cannot be measured. */
export function spriteLuma(image: unknown, frame: { x: number; y: number; width: number; height: number }): number | null {
  if (!image || typeof image !== "object") return null;
  const key = `${Math.round(frame.x)},${Math.round(frame.y)},${Math.round(frame.width)},${Math.round(frame.height)}`;
  let m = cache.get(image);
  if (m?.has(key)) return m.get(key)!;
  const g = ctx();
  if (!g || frame.width < 1 || frame.height < 1) return null;
  let v: number | null = null;
  try {
    g.clearRect(0, 0, SIDE, SIDE);
    g.drawImage(image as CanvasImageSource, frame.x, frame.y, frame.width, frame.height, 0, 0, SIDE, SIDE);
    v = meanLuma(g.getImageData(0, 0, SIDE, SIDE).data);
  } catch {
    return null;
  }
  // Nothing opaque yet (an image still loading): measure again next time.
  if (v === null) return null;
  if (!m) cache.set(image, (m = new Map()));
  m.set(key, v);
  return v;
}

/** The same for a three.js-style card frame: an image and a UV rect (u0, v0 from the top, du, dv). */
export function uvLuma(image: unknown, uv: { x: number; y: number; z: number; w: number }): number | null {
  const img = image as { width?: number; height?: number } | null;
  if (!img || !img.width || !img.height) return null;
  return spriteLuma(img, { x: uv.x * img.width, y: uv.y * img.height, width: uv.z * img.width, height: uv.w * img.height });
}
