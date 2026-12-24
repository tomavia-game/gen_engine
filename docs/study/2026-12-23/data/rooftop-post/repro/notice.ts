import { readFileSync } from "node:fs";
import * as u from "../../../../packages/pipeline/src/stages/unsupported";
const c = JSON.parse(readFileSync("study-runs/f/rooftop-post/config.json", "utf8"));
for (const [k, f] of Object.entries(u)) if (typeof f === "function") { for (const args of [[c.prompt], [c.prompt, "side"], [c.prompt, { view: "side" }]]) { try { console.log(k, JSON.stringify((f as any)(...args))?.slice(0, 500)); } catch (e: any) { console.log(k, "ERR", e.message.slice(0, 80)); } } }
