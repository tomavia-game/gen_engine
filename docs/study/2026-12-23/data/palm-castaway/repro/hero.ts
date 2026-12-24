// Is Kai's look read as a person, and is the crab allowed?
import { readFileSync } from "node:fs";
import "../../../../packages/sim/src/index";
import { figureOf, fitsFigure, assetFigure } from "../../../../packages/pipeline/src/assets/figure";
const m = JSON.parse(readFileSync("library/manifest.json", "utf8")); const list: any[] = Array.isArray(m.assets) ? m.assets : Object.values(m.assets ?? m);
const crab = list.find((a) => a.id === "chr_hermit_crab_knight"); const look = "young castaway, torn white shirt, rolled blue trousers, red headband, barefoot, wooden spear";
for (const t of [look, `Kai ${look}`, look.replace("castaway", "sailor")]) console.log(JSON.stringify(figureOf(t)), "crab fits:", fitsFigure(crab, figureOf(t)), "|", t.slice(0, 40));
console.log("crab reads as", JSON.stringify(assetFigure(crab)));
