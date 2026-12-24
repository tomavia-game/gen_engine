// Full verification of the shipped spec: what the test player measured at each boss, and what ships after the step back.
import { readFileSync } from "node:fs";
import { verify } from "../../../../packages/verify/src/index";
const b = JSON.parse(readFileSync("study-runs/f/derelict-nine/bundle.json", "utf8"));
const r: any = await verify(b.spec);
const rep = r.report ?? r;
console.log(JSON.stringify(rep.human, null, 1));
console.log("balance found", JSON.stringify(rep.balance), "shipped", JSON.stringify(b.balance));
for (const i of rep.issues) if (/^(human|balance)\./.test(i.code)) console.log(i.code, i.path, i.message);
for (const p of rep.playtests) console.log(p.skill, p.profile ?? "", p.outcome, p.seconds, p.deaths);
