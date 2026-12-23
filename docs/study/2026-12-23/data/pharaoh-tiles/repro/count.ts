import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { worldSupply, countFix } from "../../../../packages/pipeline/src/stages/fixes";
const spec = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8")).spec;
console.log([...worldSupply(spec)]);
const w = buildWorld(spec, spec.meta.seed);
for (const [k,a] of Object.entries(w.areas) as any) console.log(k, a.spawns.filter((s:any)=>s.kind!=="enemy").map((s:any)=>`${s.kind}:${s.ref}${s.props?.item?"["+s.props.item+"]":""}${s.props?.text?" «"+s.props.text+"»":""}@${s.x|0},${s.y|0}`).join("\n   "), "\n   enemies", a.spawns.filter((s:any)=>s.kind==="enemy").map((s:any)=>`${s.ref}@${s.x|0},${s.y|0}`).join(" "));
