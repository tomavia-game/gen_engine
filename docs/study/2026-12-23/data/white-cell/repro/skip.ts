// Can the player leave the Heart Chamber before the ten waves are done? And is there a second way (Fever Gate portal)?
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
const b = JSON.parse(readFileSync("study-runs/f/white-cell/bundle.json","utf8")); const spec=b.spec; const world:any = buildWorld(spec, spec.meta.seed);
const a=world.areas.heart_chamber; console.log(JSON.stringify(a.exits??a.connections??Object.keys(a)).slice(0,600)); console.log(a.spawns.filter((s:any)=>s.kind!=="enemy").map((s:any)=>`${s.kind}:${s.ref}@${s.x},${s.y} ${JSON.stringify(s.props??{}).slice(0,140)}`).join("\n"));
const s:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any); const step=(o:any={})=>s.step({moveX:0,moveY:0,aimX:0,aimY:0,buttons:0,...o});
for(let k=0;k<6;k++)for(let i=0;i<12;i++)step(i===0?{ui:{type:k?"dialogue_advance":"start"}}:{});
s.inject({area:"heart_chamber",pos:{x:38,y:8}}); s.drainEvents();
for(let i=0;i<60*20;i++){const lv=s.state.levelUp??s.state.draft; step({moveY:-1,...(lv?{ui:{type:"choose_upgrade",index:0}}:{})});for(const e of s.drainEvents())if(["area","win","quest","toast","banner","exit"].some(k=>String(e.t).includes(k)))console.log((i/60).toFixed(1),JSON.stringify(e).slice(0,200));if(i%120===0){const p=s.state.entities.find((e:any)=>e.kind==="player");console.log("t",i/60,s.state.area??s.state.areaId,p?.x,p?.y,s.state.phase);}}
