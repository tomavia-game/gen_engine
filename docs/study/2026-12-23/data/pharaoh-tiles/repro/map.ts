import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const spec = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8")).spec;
const w:any = buildWorld(spec, spec.meta.seed);
const a=w.areas.sand_gate;
const t = a.tiles ?? a.grid; const W=a.w??a.width;
for (let y=30;y<48;y++){ let s=""; for(let x=40;x<66;x++) s+=".#abcdefghijklmnop"[t[y*W+x]] ; console.log(String(y).padStart(3),s);} 
