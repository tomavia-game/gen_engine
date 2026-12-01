/**
 * Contact sheets: a labelled montage of many sprites on a neutral background,
 * for reviewing a batch by opening one image.
 */
import sharp, { type OverlayOptions } from "sharp";
import type { Frame } from "@gen/spec";

export interface ContactItem {
  label: string;
  /** Encoded image bytes (any format sharp reads). */
  image: Uint8Array;
  /** Optional sub-rectangle (an atlas frame) to show instead of the whole image. */
  frame?: Pick<Frame, "x" | "y" | "w" | "h">;
}

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);

export async function contactSheet(items: ContactItem[], opts: { cell?: number; cols?: number; background?: string; title?: string } = {}): Promise<Uint8Array> {
  const cell = opts.cell ?? 192;
  const cols = opts.cols ?? Math.min(8, Math.max(1, Math.ceil(Math.sqrt(items.length * 1.5))));
  const labelH = 18;
  const titleH = opts.title ? 28 : 0;
  const rows = Math.ceil(items.length / cols);
  const W = cols * cell, H = titleH + rows * (cell + labelH);
  const bg = opts.background ?? "#8a8a86";
  const composites: OverlayOptions[] = [];
  await Promise.all(
    items.map(async (it, i) => {
      let img = sharp(it.image);
      if (it.frame) img = img.extract({ left: it.frame.x, top: it.frame.y, width: it.frame.w, height: it.frame.h });
      const buf = await img.resize(cell - 8, cell - 8, { fit: "inside", withoutEnlargement: false }).png().toBuffer();
      const meta = await sharp(buf).metadata();
      const x = (i % cols) * cell, y = titleH + Math.floor(i / cols) * (cell + labelH);
      composites.push({ input: buf, left: x + Math.floor((cell - (meta.width ?? 0)) / 2), top: y + Math.floor((cell - (meta.height ?? 0)) / 2) });
    }),
  );
  const labels = items
    .map((it, i) => {
      const x = (i % cols) * cell + cell / 2, y = titleH + Math.floor(i / cols) * (cell + labelH) + cell + 13;
      const text = it.label.length > 30 ? it.label.slice(0, 29) + "…" : it.label;
      return `<text x="${x}" y="${y}" font-family="sans-serif" font-size="11" fill="#111" text-anchor="middle">${esc(text)}</text>`;
    })
    .join("");
  const title = opts.title ? `<text x="8" y="20" font-family="sans-serif" font-size="16" font-weight="bold" fill="#111">${esc(opts.title)}</text>` : "";
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${title}${labels}</svg>`);
  composites.push({ input: svg, left: 0, top: 0 });
  return new Uint8Array(await sharp({ create: { width: W, height: H, channels: 4, background: bg } }).composite(composites).png().toBuffer());
}
