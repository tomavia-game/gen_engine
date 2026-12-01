/** Minimal RGBA raster helpers on top of sharp. */
import sharp from "sharp";

export interface Raster {
  w: number;
  h: number;
  /** RGBA, row-major, 4 bytes per pixel. */
  data: Uint8Array;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export async function decode(png: Uint8Array): Promise<Raster> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, data: new Uint8Array(data.buffer, data.byteOffset, data.length) };
}

export const toSharp = (r: Raster) => sharp(Buffer.from(r.data.buffer, r.data.byteOffset, r.data.length), { raw: { width: r.w, height: r.h, channels: 4 } });

export async function encodePng(r: Raster): Promise<Uint8Array> {
  return new Uint8Array(await toSharp(r).png().toBuffer());
}

export async function encodeWebp(r: Raster, quality = 84): Promise<Uint8Array> {
  return new Uint8Array(await toSharp(r).webp({ quality, alphaQuality: 90, effort: 5, smartSubsample: true }).toBuffer());
}

export function blank(w: number, h: number): Raster {
  return { w, h, data: new Uint8Array(w * h * 4) };
}

export function crop(r: Raster, b: Box): Raster {
  const out = blank(b.w, b.h);
  for (let y = 0; y < b.h; y++) {
    const sy = b.y + y;
    if (sy < 0 || sy >= r.h) continue;
    for (let x = 0; x < b.w; x++) {
      const sx = b.x + x;
      if (sx < 0 || sx >= r.w) continue;
      const si = (sy * r.w + sx) * 4;
      const di = (y * b.w + x) * 4;
      out.data[di] = r.data[si];
      out.data[di + 1] = r.data[si + 1];
      out.data[di + 2] = r.data[si + 2];
      out.data[di + 3] = r.data[si + 3];
    }
  }
  return out;
}

/** Draws `src` into `dst` at (x, y), alpha-over. */
export function blit(dst: Raster, src: Raster, x: number, y: number) {
  for (let sy = 0; sy < src.h; sy++) {
    const dy = y + sy;
    if (dy < 0 || dy >= dst.h) continue;
    for (let sx = 0; sx < src.w; sx++) {
      const dx = x + sx;
      if (dx < 0 || dx >= dst.w) continue;
      const si = (sy * src.w + sx) * 4;
      const a = src.data[si + 3] / 255;
      if (a === 0) continue;
      const di = (dy * dst.w + dx) * 4;
      const da = dst.data[di + 3] / 255;
      const oa = a + da * (1 - a);
      for (let c = 0; c < 3; c++) dst.data[di + c] = Math.round((src.data[si + c] * a + dst.data[di + c] * da * (1 - a)) / (oa || 1));
      dst.data[di + 3] = Math.round(oa * 255);
    }
  }
}

/** Bounding box of pixels with alpha above `t`, or null when empty. */
export function alphaBox(r: Raster, t = 8): Box | null {
  let x0 = r.w, y0 = r.h, x1 = -1, y1 = -1;
  for (let y = 0; y < r.h; y++)
    for (let x = 0; x < r.w; x++)
      if (r.data[(y * r.w + x) * 4 + 3] > t) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function trim(r: Raster, pad = 0, t = 8): Raster {
  const b = alphaBox(r, t);
  if (!b) return r;
  return crop(r, { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 });
}

/** High-quality resize (lanczos, premultiplied so edges do not halo). */
export async function resize(r: Raster, w: number, h: number): Promise<Raster> {
  if (w === r.w && h === r.h) return r;
  const { data, info } = await toSharp(r).resize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { fit: "fill", kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, data: new Uint8Array(data.buffer, data.byteOffset, data.length) };
}

/** Scale so the larger side (or height, when `by` is "h") is at most `max`. Never upscales. */
export async function fit(r: Raster, max: number, by: "max" | "h" = "max"): Promise<{ img: Raster; scale: number }> {
  const side = by === "h" ? r.h : Math.max(r.w, r.h);
  if (side <= max) return { img: r, scale: 1 };
  const s = max / side;
  return { img: await resize(r, r.w * s, r.h * s), scale: s };
}

/** Fraction of pixels with alpha above t. */
export function opaqueShare(r: Raster, t = 128): number {
  let n = 0;
  for (let i = 3; i < r.data.length; i += 4) if (r.data[i] > t) n++;
  return n / (r.w * r.h);
}
