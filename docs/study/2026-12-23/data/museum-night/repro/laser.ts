import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index.ts";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
import { NO_INPUT } from "../../../../packages/spec/src/index.ts";
const b = JSON.parse(readFileSync("study-runs/f/museum-night/bundle.json","utf8"));
const spec = b.spec; const world = buildWorld(spec, spec.meta.seed);
const mk=()=>{const sim:any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
  sim.step({ ...NO_INPUT, ui: { type: "start" } }); for (let i=0;i<600 && sim.state.mode!=="playing";i++) sim.step({...NO_INPUT, ui:{type:i%2?"dialogue_advance":"start"}}); return sim;};
{ const sim=mk(); sim.inject({area:"grand_galleries"}); for(let i=0;i<90;i++) sim.step(NO_INPUT);
  const L=sim.state.entities.find((e:any)=>e.ref==="laser_gallery"); console.log("laser",L.x,L.y,L.w,L.h,L.anim);
  for (const y of [48.35,48.5,48.65]) { sim.inject({pos:{x:42.5,y},hpPct:100}); sim.step(NO_INPUT); const h0=sim.state.player.hp; for(let i=0;i<90;i++) sim.step({...NO_INPUT,moveX:-1}); const ev=sim.drainEvents().filter((e:any)=>/hurt|laser/.test(e.t)); console.log(ev.length,"hurt events; walk y",y,"-> x",sim.state.player.x?.toFixed?.(1)??sim.state.entities.find((e:any)=>e.kind==="player").x.toFixed(1),"hp",h0,"->",JSON.stringify([sim.state.player.hp,sim.state.player.maxHp]), sim.state.mode, "zone"); }
}
// guards: walk straight in from behind (post facing), from front; at which distance does it engage
{ const sim=mk(); console.log("garden, lighting",sim.state.lighting);
  const gs=sim.state.entities.filter((e:any)=>e.ref==="night_guard"); for(const g of gs) console.log("guard",g.id,g.x,g.y,"facing",g.facing,"dir",g.dir,"light",g.light);
  const g=gs[0];
  for (const [dx,dy,n] of [[4,0,"east 4"],[-4,0,"west 4 (behind its back)"],[-3,0,"west 3 (behind its back)"],[3,0,"east 3"],[-2,0,"west 2 (behind)"]] as any) {
    sim.inject({pos:{x:g.x+dx,y:g.y+dy},hpPct:100}); let eng=-1; const gx=g.x,gy=g.y;
    for(let i=0;i<240;i++){sim.step(NO_INPUT); if(eng<0&&Math.hypot(g.x-gx,g.y-gy)>0.2) eng=i;} 
    console.log("stand still, tiles",n,": guard moves after ticks",eng,"hp",sim.state.player.hp, "facing", g.facing);
    sim.inject({pos:{x:10,y:35}}); for(let i=0;i<600;i++) sim.step(NO_INPUT);
  }
  const f0=g.facing, d0=g.dir; let ch=0; for(let i=0;i<1800;i++){sim.step(NO_INPUT); if(g.facing!==f0||Math.abs(g.dir-d0)>0.01) ch++;} console.log("30 s idle at post: ticks with a different facing",ch,"pos",g.x,g.y);
}
{ const sim=mk(); const log=()=>console.log("area",sim.state.areaId,"lighting",sim.state.lighting); log(); sim.inject({items:{blue_key_card:1}}); sim.step(NO_INPUT); log();
  sim.inject({area:"sculpture_garden",pos:{x:19.5,y:30.6}}); sim.step(NO_INPUT); for(let i=0;i<20;i++) sim.step({...NO_INPUT,buttons:i%6<3?32:0}); for(let i=0;i<120;i++) sim.step(NO_INPUT); log(); sim.inject({area:"grand_galleries"}); for(let i=0;i<90;i++) sim.step(NO_INPUT); log(); sim.inject({area:"lower_vault"}); for(let i=0;i<90;i++) sim.step(NO_INPUT); log(); }
