// Scratch: compile a stored result's sections into the first spec (before the ladder) and write it out.
import { readFileSync, writeFileSync } from "node:fs";
import { compile } from "../src/compile/compile";
const [, , file, out] = process.argv;
const j = JSON.parse(readFileSync(file!, "utf8"));
const s = j.sections;
const { spec } = compile({ seed: j.spec.meta.seed, axes: j.axes, brief: s.brief, skeleton: s.skeleton, narrative: s.narrative, encounters: s.encounters, tables: s.tables, open: s.open });
writeFileSync(out!, JSON.stringify({ spec }));
console.log(spec.meta.title, spec.quests.map((q) => q.id).join(","));
