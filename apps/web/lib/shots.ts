/**
 * Screenshots for the server's visual check. The renderer hands back full
 * size blobs; the API wants small WebP or JPEG data URLs (about 300 KB at most).
 */
import type { Shot } from "@gen/spec";

export const MAX_SHOT_BYTES = 300_000;
const MAX_WIDTH = 768;

/** Bytes a data URL decodes to, without decoding it. */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

async function encode(canvas: HTMLCanvasElement, quality: number): Promise<string> {
  const webp = canvas.toDataURL("image/webp", quality);
  // Browsers without WebP encoding silently return PNG.
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
}

export async function blobToShotDataUrl(blob: Blob, maxWidth = MAX_WIDTH): Promise<string> {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas available");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  for (const q of [0.78, 0.62, 0.48, 0.35]) {
    const url = await encode(canvas, q);
    if (dataUrlBytes(url) <= MAX_SHOT_BYTES) return url;
  }
  if (maxWidth > 320) return blobToShotDataUrl(blob, Math.round(maxWidth * 0.66));
  return encode(canvas, 0.3);
}

export async function toShots(raw: { label: string; blob: Blob }[]): Promise<Shot[]> {
  const out: Shot[] = [];
  for (const r of raw) {
    try {
      out.push({ label: r.label, dataUrl: await blobToShotDataUrl(r.blob) });
    } catch {
      // A shot that cannot be encoded is skipped; the visual check judges what it gets.
    }
  }
  return out;
}
