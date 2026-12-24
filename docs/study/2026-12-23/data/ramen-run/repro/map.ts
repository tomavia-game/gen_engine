import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const spec = JSON.parse(readFileSync("study-runs/f/ramen-run/bundle.json","utf8")).spec;
const w:any = buildWorld(spec, spec.meta.seed);
for (const [k,a] of Object.entries(w.areas) as any) { console.log("##",k, Object.keys(a).join(","), JSON.stringify(a.exits??a.portals??"").slice(0,900));
 console.log(a.spawns.map((s:any)=>`  ${s.kind}:${s.ref} ${JSON.stringify(s.props??{}).slice(0,170)} @${s.x},${s.y}`).join("\n")); }
