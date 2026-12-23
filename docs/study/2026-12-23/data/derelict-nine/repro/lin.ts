import { readFileSync, writeFileSync } from "node:fs";
import { parseSpec } from "../../../../packages/spec/src/index.ts";
import { regionFix, countFix, seedFix } from "../../../../packages/pipeline/src/stages/fixes.ts";
const [f, o, ids, seed] = process.argv.slice(2);
let s = parseSpec(JSON.parse(readFileSync(f!, "utf8")).spec); s = regionFix(ids!.split(",")).apply(s).spec; s = countFix.apply(s).spec; if (seed) s.meta.seed = Number(seed);
writeFileSync(o!, JSON.stringify({ spec: s }));
