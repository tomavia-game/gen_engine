// At each defeat stage: the foes of that kind in play, and which one the guide marks, one second in.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
const d="study-runs/f/engine-nine/"; const b = JSON.parse(readFileSync(d+"bundle.json","utf8")); const spec=b.spec; const world:any = buildWorld(spec, spec.meta.seed);
for(const [f,ref] of [["bakery_blaze-2","blaze_nest"],["roof_at_maple_school-3","ember_imp"],["flares_at_the_diner-1","flare_tosser"],["flares_at_the_diner-2","blaze_nest"],["flares_at_the_diner-3","blaze_nest"],["pier_six_hideout-2","ember_imp"],["sky_tower_inferno-2","spark_swarm"],["drums_on_the_piers-1","fuel_drum"]]){const st=JSON.parse(readFileSync(d+"states/"+f+".json","utf8")); const s:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any); s.load(st.sim);
 for(const n of [0,60,120]){for(let i=0;i<(n?60:0);i++)s.step({moveX:0,moveY:0,aimX:0,aimY:0,buttons:0}); const S=s.state;const p=S.entities.find((e:any)=>e.kind==="player"); if(n===60)continue; const g=S.guide;
 console.log(f,"+"+n,`player ${p?.x?.toFixed(0)},${p?.y?.toFixed(0)}`,"guide:",g?.instruction,g?.target&&`${g.target.label}@${g.target.x.toFixed(0)},${g.target.y.toFixed(0)}`,"| foes:",S.entities.filter((e:any)=>e.kind==="enemy"&&e.ref===ref&&e.alive!==false).map((e:any)=>`${e.x.toFixed(0)},${e.y.toFixed(0)}${e.ai?.quest||e.stage||""}`).join(" "),"stars",S.open.wanted.level);}}
