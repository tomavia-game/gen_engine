import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index.ts";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
import { NO_INPUT } from "../../../../packages/spec/src/index.ts";
const b = JSON.parse(readFileSync("study-runs/f/museum-night/bundle.json","utf8"));
const spec = b.spec; const world = buildWorld(spec, spec.meta.seed);
for (const pick of [0,1]) {
  const sim = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
  sim.step({ ...NO_INPUT, ui: { type: "start" } });
  for (let i=0;i<600 && sim.state.mode!=="play";i++) sim.step({...NO_INPUT, ui:{type:i%2?"dialogue_advance":"start"}} as any);
  sim.inject({ area: "glass_roof", items: { the_lantern_girl: 1, blue_key_card:1, red_key_card:1 }, quests: { main_heist: 7 }, clearEnemies: true, godMode: true } as any);
  for (let i=0;i<120;i++) sim.step(NO_INPUT);
  const npc = sim.state.entities.find(e=>e.kind==="npc")!;
  for (let att=0; att<4; att++) {
    sim.inject({ pos: { x: npc.x+0.9, y: npc.y+0.1 } });
    sim.step(NO_INPUT); sim.step(NO_INPUT);
    console.log(`-- option ${pick} talk ${att+1}: guide="${sim.state.guide?.text ?? JSON.stringify(sim.state.guide)}" mode=${sim.state.mode}`);
    if (sim.state.mode==="won") break;
    for (let i=0;i<20;i++) sim.step({...NO_INPUT, buttons: i%4<2?32:0});
    let last="";
    for (let i=0;i<1500 && sim.state.dialogue;i++) {
      const d:any = sim.state.dialogue; const key=d.text;
      if (key!==last) { console.log("   ", d.who??"", d.text.slice(0,110), d.choices?.map((c:any)=>c.text??c)); last=key; }
      const ch = d.choices?.length && i%60===59;
      sim.step({...NO_INPUT, ui: ch ? {type:"dialogue_choice", index: pick} : (!d.choices?.length && i%60===59) ? {type:"dialogue_advance"} : undefined} as any);
    }
    for (let i=0;i<600;i++) sim.step(NO_INPUT);
    console.log("   after 10 s: mode", sim.state.mode, "flags", Object.keys(sim.state.flags).filter(f=>/chose|choice/.test(f)), "quest", JSON.stringify(sim.state.quests.find(q=>q.id==="main_heist")).slice(0,160));
  }
}
