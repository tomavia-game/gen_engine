// The middle bot on the play seed: per wave, how many enemies are within the screen, and where the heartbeat's swarms are.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
import { playtest } from "../../../../packages/verify/src/index";
const b=JSON.parse(readFileSync("study-runs/f/white-cell/bundle.json","utf8")); console.log(Object.keys(b.spec.regions[0].waves??{}),b.spec.regions[0].waves, b.spec.rules.filter((r:any)=>JSON.stringify(r).includes("flu_swarm")).map((r:any)=>JSON.stringify(r)));
import { Bot } from "../../../../packages/verify/src/dynamic/bot";
const spec=b.spec; const world:any=buildWorld(spec,spec.meta.seed); const sim:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any);
const real=sim.drainEvents.bind(sim); const W:any={}; let last=-1; let lastStart=0;
sim.drainEvents=()=>{const ev=real(); const s=sim.state; for(const e of ev) if(e.t==="wave") console.log((s.tick/60).toFixed(0)+"s",e.state,e.n,"alive",s.entities.filter((x:any)=>x.kind==="enemy").length);
 if(s.wave&&s.tick%60===0&&s.tick!==last){last=s.tick;const p=s.entities.find((e:any)=>e.kind==="player"); if(p){const en=s.entities.filter((e:any)=>e.kind==="enemy"); const w=(W[s.wave.n]??={sec:0,on:0,empty:0,yard:0,alive:0}); w.sec++; const on=en.filter((e:any)=>Math.abs(e.x-p.x)<12&&Math.abs(e.y-p.y)<6.75).length; w.on+=on; if(!on)w.empty++; w.alive+=en.length; w.yard+=en.filter((e:any)=>e.y>57).length;}} return ev;};
const bot:any=new Bot(sim,spec,{seed:spec.meta.seed,skill:"mid"} as any); const r=bot.run(); console.log(r.outcome,r.seconds??r.minutes);
for(const k in W){const w=W[k];console.log("wave",k,"secs",w.sec,"on screen avg",(w.on/w.sec).toFixed(1),"seconds with none on screen",w.empty,"alive avg",(w.alive/w.sec).toFixed(1),"of them south of the arena",(w.yard/w.sec).toFixed(1));}
