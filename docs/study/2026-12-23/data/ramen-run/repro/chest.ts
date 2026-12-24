// From which spots round the Harbour Charm Chest does E open it, and from which does Mabel answer?
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
const b = JSON.parse(readFileSync("study-runs/f/ramen-run/bundle.json","utf8")); const spec=b.spec; const world:any = buildWorld(spec, spec.meta.seed);
const step=(s:any,o:any={})=>s.step({moveX:0,moveY:0,aimX:0,aimY:0,buttons:0,...o});
const a=world.areas.kettle_harbour; const spawns=a.spawns.filter((s:any)=>Math.abs(s.x-46.5)<8&&Math.abs(s.y-38.5)<8); console.log(spawns.map((s:any)=>`${s.ref}@${s.x},${s.y}`).join(" "));
for(let y=30;y<46;y++){let r="";for(let x=36;x<60;x++){r+=x===46&&y===38?"C":x===47&&y===39?"M":a.tiles[y*a.w+x]===0?".":String(a.tiles[y*a.w+x]);}console.log(y,r);}
for(let y=36.5;y<=41.5;y+=0.5){let r="";for(let x=43.5;x<=50.5;x+=0.5){const s:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any);for(let k=0;k<6;k++)for(let i=0;i<12;i++)step(s,i===0?{ui:{type:k?"dialogue_advance":"start"}}:{});s.inject({area:"kettle_harbour",pos:{x,y},quests:{main_lantern_broth:5}});for(let i=0;i<10;i++)step(s);const px=s.state.player.entity;const ent=s.state.entities.find((e:any)=>e.id===px||e.kind==="player");const moved=ent?Math.hypot(ent.x-x,ent.y-y)>0.3:false;s.drainEvents();for(let i=0;i<3;i++)step(s,{buttons:32});for(let i=0;i<5;i++)step(s);const ev=s.drainEvents();r+=moved?"#":ev.some((e:any)=>e.t==="object"&&e.ref==="harbour_charm_chest")?"C":s.state.dialogue?"M":".";}console.log(y.toFixed(1),r);}
