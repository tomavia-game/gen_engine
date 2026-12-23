// The painting is in an ordinary chest outside the vault: open it, then pass "Reach the Vault Door" and see stage 6 pass by itself.
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index.ts";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
import { NO_INPUT } from "../../../../packages/spec/src/index.ts";
const R="study-runs/f/museum-night/"; const b=JSON.parse(readFileSync(R+"bundle.json","utf8")); const spec=b.spec; const world=buildWorld(spec,spec.meta.seed);
for (const [n,a] of Object.entries<any>(world.areas)) for (const s of a.spawns) if (s.props?.item) console.log(n===a.id?n:a.id, s.ref, s.x, s.y, s.props.item);
const st=JSON.parse(readFileSync(R+"repro/painting-chest.json","utf8"));
const s:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any); s.load(st.sim);
const p=()=>s.state.entities.find((e:any)=>e.kind==="player");
s.inject({pos:{x:43.7,y:20.8}}); for(let i=0;i<10;i++) s.step(NO_INPUT); s.drainEvents();
for(let i=0;i<24;i++) s.step({...NO_INPUT,buttons:i%12<6?32:0}); for(let i=0;i<120;i++) s.step(NO_INPUT);
console.log(p().x,p().y, s.drainEvents().filter((e:any)=>!/ambience|step/.test(e.t)).map((e:any)=>JSON.stringify(e)).slice(0,12).join("\n"));
console.log("inventory", JSON.stringify(s.state.player.inventory??Object.keys(s.state.player)));
console.log("quest", s.state.quests.map((q:any)=>q.id+":"+q.stage+" "+q.text).join(" | "));
s.inject({pos:{x:8.5,y:10.5}}); for(let i=0;i<240;i++) s.step(NO_INPUT);
console.log("after standing in the vault doorway:", s.state.areaId, s.state.quests.map((q:any)=>q.id+":"+q.stage+" "+q.text).join(" | "), s.state.guide?.instruction);
