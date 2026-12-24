// Where the people, the finale's Vex and the start stand, and what is drawn on the named places.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const d="study-runs/f/engine-nine/"; const b = JSON.parse(readFileSync(d+"bundle.json","utf8")); const spec=b.spec; const w:any = buildWorld(spec, spec.meta.seed);
const o=w.areas.open; console.log("start",JSON.stringify(o.anchors.start),"npcs",o.spawns.filter((s:any)=>s.kind==="npc").map((s:any)=>`${s.ref}@${s.x},${s.y}`).join(" ")); console.log("objects",o.spawns.filter((s:any)=>s.kind==="object").map((s:any)=>`${s.ref}@${s.x},${s.y}`).join(" "));
const r=w.areas.harbor_refinery; console.log("refinery",r.spawns.map((s:any)=>`${s.kind}:${s.ref}@${s.x},${s.y}`).join(" ")); console.log(JSON.stringify(r.rooms.map((x:any)=>[x.id,x.beat,x.rect])));
for(const l of spec.regions.flatMap((r:any)=>r.landmarks)) console.log(l.id,JSON.stringify(o.anchors[l.id]),b.assets.slots["landmark:"+l.id]?.asset);
console.log(b.assets.slots["vehicle:engine_nine"]);
