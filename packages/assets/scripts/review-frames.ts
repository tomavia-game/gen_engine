/**
 * Dense review montages of one animation frame per animated asset.
 *   pnpm --filter @gen/assets exec tsx scripts/review-frames.ts <kind> <anim> <outDir>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AnimName, AssetManifest } from "@gen/spec";
import { contactSheet } from "../src/contact";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../library");
const [kind, anim, out] = process.argv.slice(2) as [string, AnimName, string];
const m = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8")) as AssetManifest;
const list = m.assets.filter((a) => a.kind === kind && a.frames[anim]?.length);
mkdirSync(out, { recursive: true });
for (let p = 0; p * 40 < list.length; p++) {
  const page = list.slice(p * 40, (p + 1) * 40);
  const png = await contactSheet(
    page.map((a) => ({ label: a.id, image: new Uint8Array(readFileSync(join(root, a.file))), frame: a.frames[anim]![0] })),
    { cell: 170, cols: 10, title: `${kind} ${anim} ${p + 1}` },
  );
  const f = join(out, `${kind}_${anim}_${p + 1}.png`);
  writeFileSync(f, png);
  console.log(f);
}
