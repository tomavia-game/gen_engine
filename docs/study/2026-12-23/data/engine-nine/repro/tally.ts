// Bot from a saved state: what hurt the player, and what raised the wanted level. usage: tally.ts <state> [cap s]
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
import { OpenBot } from "../../../../packages/verify/src/dynamic/open/bot";
import { missionDirector } from "../../../../packages/verify/src/dynamic/open/director";
const d="study-runs/f/engine-nine/"; const b = JSON.parse(readFileSync(d+"bundle.json","utf8")); const spec=b.spec; const world:any = buildWorld(spec, spec.meta.seed);
const [name,cap="200"]=process.argv.slice(2); const st=JSON.parse(readFileSync(d+"states/"+name+".json","utf8"));
const sim:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any); sim.load(st.sim); sim.drainEvents();
const real=sim.drainEvents.bind(sim); const hurt:any={}; let stars=sim.state.open.wanted.level; const names=new Map<number,string>(); const t0=sim.state.tick;
sim.drainEvents=()=>{const ev=real(); for(const e of sim.state.entities) names.set(e.id,`${e.kind}:${e.ref}${e.owner?`<-${names.get(e.owner)??e.owner}`:""}`); const pid=sim.state.entities.find((e:any)=>e.kind==="player")?.id??1; const t=((sim.state.tick-t0)/60).toFixed(1);
 for(const e of ev){ if(e.t==="hurt"||(e.t==="hit"&&e.target===pid)){const k=names.get(e.source??e.by)??String(e.source??e.by??JSON.stringify(e));(hurt[k]??=[0,0]);hurt[k][0]++;hurt[k][1]+=e.dmg??e.amount??0;} if(e.t==="hit"){ const s=names.get(e.source)??String(e.source); if(e.target===pid){const k=s; (hurt[k]??=[0,0]); hurt[k][0]++; hurt[k][1]+=e.dmg??e.amount??0;} else if(e.killed&&e.source===pid) console.log(t,"killed",names.get(e.target)); }
  if(["crime","wanted","mission","death","banner","bark","boss"].includes(e.t)) console.log(t,JSON.stringify(e).slice(0,170)); }
 if(sim.state.open.wanted.level!==stars){console.log(t,"STARS",stars,"->",sim.state.open.wanted.level);stars=sim.state.open.wanted.level;} return ev;};
const q=st.quest; const bot:any=new OpenBot(sim,spec,{seed:spec.meta.seed}); bot.quest=q; bot.director=missionDirector(q); bot.accept=(x:string)=>x===q;
const r=bot.run(()=>sim.state.quests.find((x:any)=>x.id===q)?.state==="done"||sim.state.mode==="won",Number(cap)); console.log(r.outcome,r.seconds,"deaths",r.deaths,"maxHp",sim.state.player.maxHp,hurt);
