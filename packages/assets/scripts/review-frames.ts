/**
 * Dense review montages of one animation frame per animated asset.
 *   pnpm --filter @gen/assets exec tsx scripts/review-frames.ts <kind> <anim> <outDir>
 * With anim `dirs`, every frame of each directional asset (`dir` 1 to 5, then `top`)
 * on one row, so a wrong facing or a changed design stands out:
 *   pnpm --filter @gen/assets exec tsx scripts/review-frames.ts vehicle dirs <outDir>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AnimName, AssetManifest } from "@gen/spec";
import { type ContactItem, contactSheet } from "../src/contact";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../library");
const [kind, anim, out] = process.argv.slice(2) as [string, AnimName | "dirs", string];
const m = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8")) as AssetManifest;
mkdirSync(out, { recursive: true });

if (anim === "dirs") {
  const list = m.assets.filter((a) => a.kind === kind && a.dirs);
  const perPage = 8;
  for (let p = 0; p * perPage < list.length; p++) {
    const items: ContactItem[] = list.slice(p * perPage, (p + 1) * perPage).flatMap((a) => {
      const image = new Uint8Array(readFileSync(join(root, a.file)));
      return [...a.frames.dir!, ...a.frames.top!].map((frame, i) => ({ label: `${a.id} ${i < 5 ? ["S", "SE", "E", "NE", "N"][i] : "top"}`, image, frame }));
    });
    const png = await contactSheet(items, { cell: 220, cols: 6, title: `${kind} directions ${p + 1}` });
    const f = join(out, `${kind}_dirs_${p + 1}.png`);
    writeFileSync(f, png);
    console.log(f);
  }
} else {
  const list = m.assets.filter((a) => a.kind === kind && a.frames[anim]?.length);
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
}
