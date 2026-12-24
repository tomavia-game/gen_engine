import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
import { playthrough } from "../../../../packages/verify/src/dynamic/playtest";
const b = JSON.parse(readFileSync("study-runs/f/ramen-run/bundle.json","utf8")); const spec=b.spec;
const world:any = buildWorld(spec, spec.meta.seed);
const step=(s:any,o:any={})=>s.step({moveX:0,moveY:0,aimX:0,aimY:0,buttons:0,...o});
const mk=()=>{const s:any=createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);for(const u of ["start","dialogue_advance","dialogue_advance","dialogue_advance","dialogue_advance","dialogue_advance"]){for(let i=0;i<20;i++)step(s,i===0?{ui:{type:u}}:{});}return s;};
console.log("state keys",Object.keys(mk().state).join(","),"player",Object.keys(mk().state.player).join(","));
const take=(l:string,area:string,x:number,y:number,items:any={})=>{const s=mk();s.inject({area,pos:{x,y},quests:{main_lantern_broth:3},items});for(let i=0;i<30;i++)step(s);for(let i=0;i<30;i++)step(s,{buttons:i%20<4?32:0});for(let i=0;i<20;i++)step(s);console.log("==",l,"| stage",JSON.stringify(s.state.quests).slice(0,300),"| guide:",s.state.guide?.instruction,"|",s.drainEvents().filter((e:any)=>["toast","banner","pickup","item","denied","hint"].includes(e.t)).map((e:any)=>`${e.t}:${e.text??e.item??e.ref??""}`).join(" ; "));};
take("kelp, no swim ring","gull_pier",51.5,24.5);
take("kelp, with swim ring","gull_pier",51.5,24.5,{swim_ring:1});
// what each run holds at the end
for(const skill of ["low","mid"] as any){const {run}=playthrough(spec,buildWorld(spec,spec.meta.seed),{seed:spec.meta.seed,skill,balance:b.balance} as any);const r:any=run;console.log(skill,r.result.outcome,r.result.seconds,"wallet",JSON.stringify(r.wallet??r.result.wallet??"").slice(0,1200),"items",JSON.stringify(r.sim?.state?.items??r.sim?.state?.inventory??r.sim?.state?.player?.items??Object.keys(r)));}
// tiles round the kelp
const a=world.areas.gull_pier;const mats=a.materials;console.log(JSON.stringify(mats).slice(0,400));
for(let y=14;y<34;y++){let s="";for(let x=36;x<66;x++)s+=(x===51&&y===23)?"K":" .#abcdefghijklmnopqrst"[a.tiles[y*a.w+x]]??"?";console.log(String(y).padStart(3),s);}
const cnt:any={};for(const [k,ar] of Object.entries(world.areas) as any){const c:any={};for(const t of ar.tiles)c[t]=(c[t]??0)+1;cnt[k]=c;}console.log("tile kinds",JSON.stringify(cnt));
