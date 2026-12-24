import { readFileSync } from "node:fs";
import { entityNeeds, resolveNeeds, judgePick, rank } from "../../../../packages/pipeline/src/assets/offline";
import { themeArtBiome, aridWorld } from "../../../../packages/pipeline/src/assets/slots";
import { classifyPick } from "../../../../packages/pipeline/src/visuals/base";
import { kindContext } from "../../../../packages/pipeline/src/visuals/kind";
const b = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8")); const spec=b.spec;
const man = JSON.parse(readFileSync("library/manifest.json","utf8"));
const A = new Map(man.assets.map((a:any)=>[a.id,a]));
const slots = b.assets.slots ?? b.assets;
const needs = entityNeeds(spec); const picks = resolveNeeds(man, needs); const ctx = kindContext(spec);
for (const n of needs) { const id = slots[n.key]?.asset; const a:any = A.get(id);
  console.log(n.key.padEnd(24), "shipped", id, "| offline", picks.get(n.key)?.slot.asset, picks.get(n.key)?.poor?"POOR":"", "| class", a? JSON.stringify(classifyPick(spec,n,id,a,{ctx,fit:"ok",manifest:man})).slice(0,160):"gen"); }
console.log("arid", aridWorld(spec), "temple ->", themeArtBiome(spec,"temple"), "crypt ->", themeArtBiome(spec,"crypt"));
