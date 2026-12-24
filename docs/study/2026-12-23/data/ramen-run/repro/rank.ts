import { readFileSync } from "node:fs";
import * as O from "../../../../packages/pipeline/src/assets/offline";
const spec = JSON.parse(readFileSync("study-runs/f/ramen-run/bundle.json","utf8")).spec;
const man = JSON.parse(readFileSync("library/manifest.json","utf8"));
for (const n of O.entityNeeds(spec) as any[]) if(["item:fresh_noodles","item:farm_egg","item:sea_kelp","item:iron_stove","npc:grandpa_taro"].includes(n.key)){ const r:any=(O as any).rank(man,n); console.log(n.key, JSON.stringify(n).slice(0,300)); console.log("  ", r.slice(0,6).map((x:any)=>JSON.stringify({id:x.asset?.id??x.id,score:x.score})).join(" ")); for(const id of ["itm_noodle_box","itm_eggs","prop_snow_stove","npc_old_fisher","chr_m_neighbour"]){const i=r.findIndex((x:any)=>(x.asset?.id??x.id)===id);if(i>=0)console.log("   ",id,"rank",i+1,r[i].score);} }
for(const id of ["itm_noodle_box","itm_eggs","itm_wrapped_sandwich","itm_dragon_egg"]) console.log(JSON.stringify(man.assets.find((a:any)=>a.id===id)).slice(0,420));
