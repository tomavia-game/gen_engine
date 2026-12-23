import { readFileSync } from "node:fs";
import { coreOf, coreLost } from "../../../../packages/pipeline/src/stages/core";
import { openFix } from "../../../../packages/pipeline/src/stages/fixes";
import { verify } from "../../../../packages/verify/src/index";
const spec = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8")).spec;
const axes = { genre: "stealth_puzzle", progression: "collection", structure: "stages" };
const withP = JSON.parse(JSON.stringify(spec));
for (const r of withP.regions) { const i = r.beats.findIndex((b:any)=>b.beat==="exit"); r.beats.splice(i,0,{beat:"puzzle",ref:""}); }
const core = coreOf(withP, axes);
console.log("core", JSON.stringify(core));
const o = openFix.apply(withP);
console.log("open:", o.changes, "coreLost:", coreLost(core, o.spec), "puzzles left:", o.spec.regions.flatMap((r:any)=>r.beats).filter((b:any)=>b.beat==="puzzle").length);
const res:any = await verify(withP as any, {} as any);
const rep = res.report ?? res;
console.log("verify with a puzzle beat in every region: ok", rep.ok, rep.playtests?.map((p:any)=>`${p.seed} ${p.skill} ${p.outcome} ${p.seconds} deaths ${p.deaths} ${JSON.stringify(p.stuck??"")}`));
console.log(rep.issues.filter((i:any)=>i.severity==="error").map((i:any)=>`${i.code} ${i.path} ${i.message}`));
