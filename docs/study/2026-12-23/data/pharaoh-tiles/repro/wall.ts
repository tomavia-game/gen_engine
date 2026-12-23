import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
const b = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8")); const spec=b.spec;
const world = buildWorld(spec, spec.meta.seed);
const sim:any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
sim.load(JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/states/area-sand_gate.json","utf8")).sim);
const pl=()=>sim.state.entities.find((e:any)=>e.id===sim.state.player.entity);
console.log(Object.keys(sim.state).join(","), JSON.stringify(sim.state.player).slice(0,300)); console.log(JSON.stringify(sim.state.guide ?? sim.state.hud?.guide ?? {}).slice(0,300));
const go=(tx:number,ty:number,n:number,btn=0)=>{ for(let i=0;i<n;i++){const p=pl();const dx=tx-p.x,dy=ty-p.y;const m=Math.hypot(dx,dy)||1; sim.step({moveX:dx/m,moveY:dy/m,aimX:dx,aimY:dy,buttons: btn && i%10<3?btn:0});} };
// walk to a point left of the pile by coarse waypoints then push in with every button in turn
sim.inject({area:"sand_gate",pos:{x:51.6,y:40.5},items:{golden_scarab:5},quests:{find_scarabs:4}}); for(let i=0;i<30;i++) sim.step({moveX:0,moveY:0,aimX:0,aimY:0,buttons:0});
console.log("beside the pile", pl().x.toFixed(1), pl().y.toFixed(1), JSON.stringify(sim.state.guide));
sim.drainEvents();
for (let k=0;k<7;k++) go(56.5,39.5,120,1<<k);
const ev=sim.drainEvents().filter((e:any)=>e.t==="pickup"||(e.t==="object"&&e.type==="breakable"));
console.log("after 18 s against it with every button", pl().x.toFixed(1), pl().y.toFixed(1), "events", ev.length, JSON.stringify(ev).slice(0,200));
