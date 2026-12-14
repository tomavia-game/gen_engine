/**
 * Review sheets of finished jobs as small WebP files (kept next to a round's notes) and as
 * full-size PNG for reading closely:
 *   tsx scripts/batch-sheets.ts <group prefix> <out dir> [--png <dir>]
 * One sheet per group and page. Animated and multi-frame assets are shown whole, on a grey
 * ground so that dark and pale art both read.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { contactSheet } from "../src/contact";
import { loadRecords } from "../src/runner";

const here = dirname(fileURLToPath(import.meta.url));
const library = resolve(here, "../../../library");
const [prefix, out] = process.argv.slice(2);
const pngAt = process.argv.indexOf("--png");
const pngDir = pngAt > 0 ? process.argv[pngAt + 1] : undefined;
if (!prefix || !out) throw new Error("usage: batch-sheets.ts <group prefix> <out dir> [--png <dir>]");
mkdirSync(out, { recursive: true });
if (pngDir) mkdirSync(pngDir, { recursive: true });

const byGroup = new Map<string, ReturnType<typeof loadRecords>>();
for (const r of loadRecords({ library, work: "" })) if (r.group.startsWith(prefix)) byGroup.set(r.group, [...(byGroup.get(r.group) ?? []), r]);
for (const [g, rs] of [...byGroup].sort()) {
  const assets = rs.flatMap((r) => r.assets);
  const wide = assets.some((a) => a.w > a.h * 2.2);
  const pageSize = wide ? 12 : 40;
  for (let p = 0; p * pageSize < assets.length; p++) {
    const page = assets.slice(p * pageSize, (p + 1) * pageSize);
    const png = await contactSheet(page.map((a) => ({ label: a.id, image: new Uint8Array(readFileSync(join(library, a.file))) })), { cell: wide ? 620 : 230, cols: wide ? 2 : 8, title: `${g} ${p + 1}` });
    const name = `${g}_${p + 1}`;
    if (pngDir) writeFileSync(join(pngDir, `${name}.png`), png);
    const webp = await sharp(png).resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 55 }).toBuffer();
    writeFileSync(join(out, `${name}.webp`), webp);
    console.log(`${name}: ${page.length} assets, ${(webp.length / 1024).toFixed(0)} KB`);
  }
}
