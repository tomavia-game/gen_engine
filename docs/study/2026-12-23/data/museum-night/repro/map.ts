import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
const b = JSON.parse(readFileSync("study-runs/f/museum-night/bundle.json","utf8"));
const w:any = buildWorld(b.spec, b.spec.meta.seed);
const want=process.argv[2];
for (const [id,a] of Object.entries<any>(w.areas)) { if (id!==want && a.id!==want) continue;
 console.log(Object.keys(a)); 
 const W=a.w??a.width, H=a.h??a.height; const g=a.tiles??a.grid;
 const rows:string[][]=[]; for(let y=0;y<H;y++){const r=[];for(let x=0;x<W;x++){const t=g[y*W+x]??g[y]?.[x]; r.push(t===0?".":typeof t==="number"?"0123456789abcdefghijklmnopqrstuvwxyz"[t]:String(t)[0]);}rows.push(r as any);}
 const list:any[]=[]; let k=0; for (const s of a.spawns??[]) { const c=String.fromCharCode(65+k%26); list.push(c+" "+JSON.stringify(s).slice(0,330)); const x=Math.floor(s.x),y=Math.floor(s.y); if(rows[y]) rows[y][x]=c; k++; }
 console.log(rows.map((r,i)=>String(i).padStart(2)+" "+r.join("")).join("\n")); console.log(list.join("\n"));
 console.log(JSON.stringify(a.exits??a.links)?.slice(0,1500)); console.log(JSON.stringify(a.rooms)?.slice(0,3000)); }
