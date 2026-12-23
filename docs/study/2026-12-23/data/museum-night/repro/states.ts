// Writes two saved states for play-live: beside the second copy of the painting, and beside Curator Ines at the last stage.
import { readFileSync, writeFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index.ts";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
import { NO_INPUT } from "../../../../packages/spec/src/index.ts";
const R="study-runs/f/museum-night/";
const b = JSON.parse(readFileSync(R+"bundle.json","utf8")); const spec=b.spec; const world=buildWorld(spec,spec.meta.seed);
const tpl=JSON.parse(readFileSync(R+"states/area-glass_roof.json","utf8"));
function make(name:string, inj:any, label:string, run?:(s:any)=>void){
  const sim:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any);
  sim.step({...NO_INPUT,ui:{type:"start"}}); for(let i=0;i<600&&sim.state.mode!=="playing";i++) sim.step({...NO_INPUT,ui:{type:i%2?"dialogue_advance":"start"}});
  sim.inject(inj); for(let i=0;i<120;i++) sim.step(NO_INPUT); if(inj.pos) sim.inject({pos:inj.pos,hpPct:100}); sim.step(NO_INPUT); run?.(sim);
  console.log(name, sim.state.areaId, sim.state.mode, sim.state.guide?.instruction, JSON.stringify(sim.state.guide?.target));
  writeFileSync(R+"repro/"+name+".json", JSON.stringify({...tpl,label,tick:sim.state.tick,from:"inject",injection:inj,sim:sim.save()}));
}
make("painting-chest",{area:"lower_vault",pos:{x:42.5,y:20.2},items:{red_key_card:1},quests:{main_heist:4}},"beside the second copy of the painting",(sim)=>{
  // Node replay of the same: walk to the chest, open it, see what the quest says.
  const s2:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any); s2.load(sim.save());
  for(let i=0;i<60;i++) s2.step({...NO_INPUT,moveX:s2.state.entities[0].x<43.6?1:0}); for(let i=0;i<20;i++) s2.step({...NO_INPUT,buttons:i%6<3?32:0}); for(let i=0;i<120;i++) s2.step(NO_INPUT);
  console.log("  after opening the chest: has painting", JSON.stringify(s2.state.player.items?.filter?.((x:any)=>/lantern/.test(x.item??x.id))??s2.state.player.items), "guide:", s2.state.guide?.instruction, "| flags", Object.keys(s2.state.flags).filter((f:string)=>s2.state.flags[f]));
  // then the Vault Door landmark stage
});
make("keep-choice",{area:"glass_roof",pos:{x:26.3,y:15.2},items:{the_lantern_girl:1,red_key_card:0},quests:{main_heist:7}},"beside Curator Ines, last stage");
make("lantern-case",{area:"grand_galleries",pos:{x:63,y:50},items:{blue_key_card:1},quests:{main_heist:2}},"gallery entrance",(sim)=>{
  const s2:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance} as any); s2.load(sim.save()); let last="";
  for (const x of [63,58,54,50,46,42,36,30,26]) { s2.inject({pos:{x,y:48.6},hpPct:100}); for(let i=0;i<40;i++) s2.step(NO_INPUT); const t=s2.state.guide; const k=t?.instruction+" | next: "+(t?.next?.instruction??t?.step?.instruction??"")+" -> "+t?.target?.label; if(k!==last) console.log("  x",x,k); last=k; }
});
