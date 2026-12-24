import { readFileSync } from "node:fs"; import { sideEnvelope } from "../../../../packages/spec/src/index";
const s = JSON.parse(readFileSync("study-runs/f/rooftop-post/bundle.json", "utf8")).spec;
for (const a of [[], ["wall_jump"], ["wall_jump", "dash"], ["wall_jump", "dash", "double_jump"]]) console.log(a.join("+"), JSON.stringify(sideEnvelope(s.player, a)));
const r = JSON.parse(readFileSync("study-runs/f/rooftop-post/result.json", "utf8"));
for (const x of r.sections.skeleton.regions ?? []) console.log(x.id ?? x.name, JSON.stringify(x.beats));
console.log(JSON.stringify(r.repair.compileRepairs)); console.log(JSON.stringify((r.sections.skeleton.objects ?? r.sections.encounters?.objects ?? []).filter((o: any) => /mailbox|chest/.test(JSON.stringify(o)))));
