import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
const b = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8")); const spec=b.spec;
const world = buildWorld(spec, spec.meta.seed);
const mk=()=>{const s:any=createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);for(const u of ["start","dialogue_advance","dialogue_advance","dialogue_advance","dialogue_advance","dialogue_advance","dialogue_advance"]){for(let i=0;i<20;i++)s.step({moveX:0,moveY:0,aimX:0,aimY:0,buttons:0,...(i===0?{ui:{type:u}}:{})});}return s;};
const idle=(s:any,n:number,btn=0)=>{for(let i=0;i<n;i++)s.step({moveX:0,moveY:0,aimX:0,aimY:0,buttons:btn&&i%20<4?btn:0});};
const show=(s:any,l:string)=>console.log(l,s.state.mode,JSON.stringify(s.state.quests).slice(0,160),"|",s.state.guide?.instruction,"|",s.drainEvents().filter((e:any)=>["toast","banner","end","quest","pickup","dialogue"].includes(e.t)||e.t==="object").map((e:any)=>`${e.t}:${e.text??e.id??e.ref??""}${e.state?"/"+e.state:""}`).slice(-9).join(" ; ").slice(0,900));
// 1. the disc used early
let s=mk(); idle(s,20); 
s.inject({area:"hall_of_the_sun",pos:{x:33.5,y:12.8},quests:{find_scarabs:1}}); idle(s,30); s.drainEvents(); idle(s,60,32); show(s,"disc used at stage 2, no scarabs:");
s.inject({area:"hall_of_the_sun",pos:{x:33.5,y:12.8},quests:{find_scarabs:4},items:{jackal_key:1,oil_lamp:1,golden_scarab:6}}); idle(s,60); show(s,"then given everything:"); 
for(let k=0;k<4;k++){idle(s,120,32);} show(s,"disc used again:");
// 2. Tia's first words, Miu, Keeper, glyphs, torch
const spots:[string,string,number,number][]=[["tia","hall_of_writing",41.5,36.7],["water","hall_of_writing",29.5,37.6],["bird","hall_of_writing",19.5,34.6],["sign","hall_of_writing",25.5,35.6],["glyph_door","hall_of_writing",47.5,36.7],["jackal_door","hall_of_writing",48.5,34.7],["torch","dark_tombs",77.5,22.6],["keeper","hall_of_the_sun",33.5,35.6],["miu","sand_gate",56.5,42.6],["sun_gate","hall_of_the_sun",12.5,35.6]];
for(const [n,area,x,y] of spots){const t=mk();idle(t,20);t.inject({area,pos:{x,y},quests:{find_scarabs:2}});idle(t,30);t.drainEvents();idle(t,30,32);const d=t.state.dialogue;show(t,n+":");if(d)console.log("   SAYS",JSON.stringify(d).slice(0,300));}
// 3. The words, one press each.
for(const [n,area,x,y] of spots.filter((q)=>["tia","sign","miu","keeper"].includes(q[0]))){const t=mk();idle(t,20);t.inject({area,pos:{x,y},quests:{find_scarabs:2}});idle(t,30);idle(t,3,32);idle(t,6);console.log(n,"SAYS",t.state.dialogue?.text,JSON.stringify(t.state.dialogue?.choices));}
// 4. The disc lit first; then the sixth scarab is picked up far away in the Sand Gate.
{const t=mk();idle(t,20);t.inject({area:"hall_of_the_sun",pos:{x:33.5,y:12.8},quests:{find_scarabs:1}});idle(t,30);idle(t,30,32);t.inject({area:"sand_gate",pos:{x:58,y:12},quests:{find_scarabs:4},items:{golden_scarab:5}});idle(t,30);t.drainEvents();console.log("5 of 6 in",t.state.areaId,t.state.mode);t.inject({items:{golden_scarab:6}});idle(t,30);console.log("6 of 6 in",t.state.areaId,t.state.mode);}
