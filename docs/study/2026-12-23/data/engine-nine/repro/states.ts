// Wanted stars, city_patrol reputation, money and the guide's step in every saved state.
import { readFileSync, readdirSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
const d="study-runs/f/engine-nine/"; const b = JSON.parse(readFileSync(d+"bundle.json","utf8")); const spec=b.spec; const world:any = buildWorld(spec, spec.meta.seed);
for(const f of readdirSync(d+"states")){const st=JSON.parse(readFileSync(d+"states/"+f,"utf8")); const s:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any); s.load(st.sim); const S=s.state; const o=S.open??{};
 const ga=(s as any).g??(s as any).game; const cr=JSON.stringify(st.sim).match(/\\"rep\\":\{[^}]*\}/)?.[0]?.replace(/\\/g,"");
 console.log(f.padEnd(34),"t",Math.round(st.tick/60),"stars",o.wanted?.stars??o.stars??JSON.stringify(o.wanted??null)?.slice(0,80),cr??"","coins",S.player?.items?.coins??S.inventory?.coins??S.money,"|",S.guide?.text??JSON.stringify(S.guide??null)?.slice(0,160));}
const s:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any); console.log(Object.keys(s.state), Object.keys(s.state.open??{}), Object.keys(s.state.player??{}));
