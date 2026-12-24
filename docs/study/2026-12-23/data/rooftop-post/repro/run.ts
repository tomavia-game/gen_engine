import { parseSpec } from "../../../../packages/spec/src/index"; import { verify } from "../../../../packages/verify/src/index"; import { rooftop } from "./spec";
const o = JSON.parse(process.argv[2] ?? "{}");
const { report } = await verify(parseSpec(rooftop(o)), {} as any);
console.log("ok", report.ok); for (const p of report.playtests) console.log(p.seed, p.skill, p.outcome, p.seconds, p.error ?? "", JSON.stringify(p.stuck ?? ""));
for (const i of report.issues) if (i.severity === "error" || i.code.includes("failed")) console.log(i.severity, i.code, i.path, i.message);
