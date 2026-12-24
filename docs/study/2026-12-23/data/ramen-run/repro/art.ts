import { readFileSync } from "node:fs";
import { entityNeeds, resolveNeeds } from "../../../../packages/pipeline/src/assets/offline";
const b = JSON.parse(readFileSync("study-runs/f/ramen-run/bundle.json","utf8")); const spec=b.spec;
const man = JSON.parse(readFileSync("library/manifest.json","utf8"));
const slots = b.assets.slots ?? b.assets; const needs = entityNeeds(spec); const picks:any = resolveNeeds(man, needs);
for (const n of needs as any[]) if(/^(player|npc|item|enemy)/.test(n.key)) console.log(n.key.padEnd(24), "shipped", (slots[n.key]?.asset??"gen").slice(0,30).padEnd(30), "| offline best", picks.get(n.key)?.slot.asset, picks.get(n.key)?.poor?"POOR":"");
