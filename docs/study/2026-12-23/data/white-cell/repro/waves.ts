// What each wave holds (as the sim spawns it), the chests beside the start, and the level map.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/white-cell/bundle.json","utf8")); const spec=b.spec; const world:any = buildWorld(spec, spec.meta.seed);
const a=world.areas.heart_chamber; const by:any={};
for(const s of a.spawns.filter((s:any)=>s.kind==="enemy")){const k=s.uid.split("_")[0];(by[k]??={});by[k][s.ref]=(by[k][s.ref]??0)+1;}
for(const k in by)console.log(k,Object.values(by[k]).reduce((x:any,y:any)=>x+y,0),JSON.stringify(by[k]));
console.log(JSON.stringify(a.rooms).slice(0,800)); console.log(JSON.stringify(Object.entries(a.anchors).filter(([k])=>!k.startsWith("wave_spawn"))).slice(0,1500));console.log(Object.entries(a.anchors).filter(([k])=>k.startsWith("wave_spawn")).map(([k,v]:any)=>`${v.x},${v.y}`).join(" "));
for(let y=0;y<a.h;y++){let r="";for(let x=0;x<a.w;x++){const sp=a.spawns.find((s:any)=>s.kind!=="enemy"&&Math.floor(s.x)===x&&Math.floor(s.y)===y);r+=sp?({npc:"N",object:"o"} as any)[sp.kind]:(a.tiles[y*a.w+x]===0?".":String(a.tiles[y*a.w+x]%10));}console.log(String(y).padStart(2),r);}
