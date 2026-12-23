import { readFileSync } from "node:fs";
import { trimFix, openFix } from "../../../../packages/pipeline/src/stages/fixes";
const s = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8")).spec;
s.quests.push({id:"blue_paint_quest",title:"Bring Blue Paint to Tia",desc:"",main:false,auto:false,stages:[{text:"x",objective:{type:"talk",ref:"tia",to:"",n:1},then:[]}],rewards:[],next:""});
const d = s.dialogues.find((x:any)=>x.id==="tia_talk");
d.starts = [{node:"tia_done",if:[{test:"quest",ref:"blue_paint_quest",op:"done",n:0}]},{node:"tia_repeat",if:[{test:"flag",ref:"met_tia",op:"is",n:0}]},{node:"tia_first",if:[]}];
const r = trimFix.apply(s);
console.log(r.changes, JSON.stringify(r.spec.dialogues.find((x:any)=>x.id==="tia_talk")!.starts));
