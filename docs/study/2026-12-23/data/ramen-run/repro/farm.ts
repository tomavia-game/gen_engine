// Clover Farm's room: the sign that speaks of a puzzle, and what the room holds. Same spec on other seeds.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const spec = JSON.parse(readFileSync("study-runs/f/ramen-run/bundle.json","utf8")).spec;
for (const seed of [spec.meta.seed,1,2,3,4,5]) { const a:any=(buildWorld(spec,seed) as any).areas.clover_farm; console.log(seed, JSON.stringify(a.rooms), a.spawns.filter((s:any)=>s.kind==="object").map((s:any)=>`${s.objectType??s.ref}@${s.x|0},${s.y|0}`).join(" "));
 if(seed===spec.meta.seed){const g=a.spawns.find((s:any)=>s.props?.text);for(let y=Math.floor(g.y)-10;y<g.y+10;y++){let r="";for(let x=Math.floor(g.x)-14;x<g.x+14;x++){const sp=a.spawns.find((s:any)=>Math.floor(s.x)===x&&Math.floor(s.y)===y);r+=sp?(sp===g?"S":"o"):".#P=^~______"[a.tiles[y*a.w+x]]??"?";}console.log(y,r);}} }
