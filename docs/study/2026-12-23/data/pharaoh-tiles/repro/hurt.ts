// Who hurts the bots: every playthrough verify runs, damage by source, with and without the enemy.
import { readFileSync } from "node:fs";
import { playthrough } from "../../../../packages/verify/src/dynamic/playtest";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8"));
const run=(spec:any,seed:number,balance:any,label:string)=>{ for(const skill of ["low","mid","high"] as any){ const world=buildWorld(spec,seed); const {run}=playthrough(spec,world,{seed,skill,balance} as any); console.log(label,seed,skill,run.result.outcome,"deaths",run.result.deaths,"damage",run.result.damageTaken);} };
run(b.spec,b.spec.meta.seed,{}, "as written, x1");
run(b.spec,b.spec.meta.seed,{"jackal_statue.damage":0.35}, "shipped x0.35");
const no=JSON.parse(JSON.stringify(b.spec)); for(const r of no.regions) r.enemies=[]; run(no,no.meta.seed,{}, "no enemies at all");
const nh=JSON.parse(JSON.stringify(b.spec)); for(const r of nh.regions) r.beats=r.beats.filter((x:any)=>x.beat!=="hazards"); run(nh,nh.meta.seed,{}, "no hazards beats");
