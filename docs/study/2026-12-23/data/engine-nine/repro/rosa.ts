// First seconds of the game: from which spots round Captain Rosa does Interact talk to Rosa (R), and from which does it get in Engine Nine (V)? "." = neither, "#" = cannot stand there. S = the start.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
const b=JSON.parse(readFileSync("study-runs/f/engine-nine/bundle.json","utf8")); const spec=b.spec; const world:any=buildWorld(spec,spec.meta.seed);
const step=(s:any,o:any={})=>s.step({moveX:0,moveY:0,aimX:0,aimY:0,buttons:0,...o});
const mk=()=>{const s:any=createSim({spec,world,seed:spec.meta.seed,balance:b.balance,autostart:true} as any);for(let i=0;i<30;i++)step(s);return s;};
const s0=mk(); const pl=(s:any)=>s.state.entities.find((e:any)=>e.kind==="player"); const p0=pl(s0); const rosa=s0.state.entities.find((e:any)=>e.ref==="captain_rosa"); const v=s0.state.entities.find((e:any)=>e.kind==="vehicle"&&e.ref==="engine_nine");
console.log("start",p0.x.toFixed(1),p0.y.toFixed(1),"rosa",rosa.x,rosa.y,"engine",v.x.toFixed(1),v.y.toFixed(1),"angle",v.angle??v.dir??v.rot, "dialogue",!!s0.state.dialogue);
console.log("others near",s0.state.entities.filter((e:any)=>e!==p0&&Math.hypot(e.x-rosa.x,e.y-rosa.y)<6).map((e:any)=>`${e.kind}:${e.ref}@${e.x.toFixed(1)},${e.y.toFixed(1)}`).join(" "));
const save=s0.save(); const s=mk();
for(let y=rosa.y-4;y<=rosa.y+5;y+=0.5){let r="";for(let x=rosa.x-5;x<=rosa.x+5;x+=0.5){s.load(save);s.inject({area:"open",pos:{x,y}});for(let i=0;i<10;i++)step(s);const p=pl(s);const moved=!p||Math.hypot(p.x-x,p.y-y)>0.3;s.drainEvents();for(let i=0;i<3;i++)step(s,{buttons:32});for(let i=0;i<50;i++)step(s);r+=(Math.abs(x-p0.x)<0.26&&Math.abs(y-p0.y)<0.26)?"S":moved?"#":s.state.dialogue?(s.state.dialogue.speaker?.match?.(/Rosa/)||/Rosa/.test(JSON.stringify(s.state.dialogue))?"R":"m"):s.drainEvents().some((e:any)=>e.t==="vehicle"&&e.state==="enter")?"V":".";}console.log(y.toFixed(1),r);}
