import { readFileSync } from "node:fs";
import { staticCheck } from "../../../../packages/verify/src/index.ts";
const b = JSON.parse(readFileSync("study-runs/f/museum-night/bundle.json","utf8"));
const s = structuredClone(b.spec); const q=s.quests[0];
q.stages[7].objective.ref="painting_choice_made";
for (const i of staticCheck(s).issues) if (/choice/.test(i.code)) console.log(i.severity,i.code,i.message,"\nHINT",i.hint);
console.log("shipped:", staticCheck(b.spec).issues.filter((i:any)=>/choice/.test(i.code)).length, "choice issues");
