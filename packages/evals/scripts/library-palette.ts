/**
 * Computes the image-gen suite's palette reference from the library, once, offline:
 *
 *   pnpm --filter @gen/evals exec tsx scripts/library-palette.ts
 *
 * For each kind the suite's briefs cover, it takes at most 60 library assets spread evenly over the
 * kind's assets sorted by id, measures the first idle frame at game scale and writes the pooled
 * hue/saturation/value histogram and representative colours to
 * src/suites/image-gen/library-palette.json. Rerun only when the library changes on purpose; the
 * result is committed so runs never read the library.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { crop, decode } from "@gen/assets";
import type { Asset, AssetKind } from "@gen/spec";
import { REPO } from "../src/store";
import { BRIEFS } from "../src/suites/image-gen/briefs";
import { PALETTE_FILE, gameScale, poolStats, spriteStats, type PaletteFile } from "../src/suites/image-gen/palette";

const PER_KIND = 60;

async function main() {
  const lib = path.join(REPO, "library");
  const manifest = JSON.parse(readFileSync(path.join(lib, "manifest.json"), "utf8")) as { assets: Asset[] };
  const kinds = [...new Set(BRIEFS.map((b) => b.kind))].sort() as AssetKind[];
  const out: PaletteFile = {
    version: 1,
    about: `Per asset kind: the pooled hue/saturation/value histogram (75 bins) and up to 24 representative colours of at most ${PER_KIND} library assets, each measured on its first idle frame at game scale. Written by packages/evals/scripts/library-palette.ts.`,
    kinds: {},
  };
  for (const kind of kinds) {
    const all = manifest.assets.filter((a) => a.kind === kind).sort((a, b) => a.id.localeCompare(b.id));
    const n = Math.min(PER_KIND, all.length);
    const pick = Array.from({ length: n }, (_, i) => all[Math.floor((i * all.length) / n)]!);
    const stats = [];
    for (const a of pick) {
      const img = await decode(new Uint8Array(readFileSync(path.join(lib, a.file))));
      const f = a.frames.idle?.[0];
      const sprite = f ? crop(img, { x: f.x, y: f.y, w: f.w, h: f.h }) : img;
      stats.push(spriteStats(await gameScale(sprite, kind)));
    }
    out.kinds[kind] = poolStats(stats);
    console.log(`${kind}: ${n} of ${all.length} assets`);
  }
  writeFileSync(PALETTE_FILE, JSON.stringify(out) + "\n");
  console.log(`wrote ${PALETTE_FILE}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
