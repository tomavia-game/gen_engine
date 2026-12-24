// calmPeace empties the regions at compile; the enemies' entries stay, so nothing counts them as gone. What the text pass would do if they were pruned.
import { readFileSync } from "node:fs";
import { tidyLeftovers } from "../../../../packages/pipeline/src/stages/leftovers";
import { refreshText } from "../../../../packages/pipeline/src/text/stale";
import { goneNames } from "../../../../packages/verify/src/index";
const spec = JSON.parse(readFileSync("study-runs/f/ramen-run/bundle.json","utf8")).spec;
const lines=(s:any)=>[s.regions[2].intro,s.dialogues[2].nodes[1].text,s.dialogues[3].nodes[0].text,s.dialogues[3].nodes[1].text];
const asLadder = tidyLeftovers(structuredClone(spec), spec);
console.log("as the ladder calls it (before = the compiled spec): enemies left", asLadder.spec.enemies.map((e:any)=>e.id), asLadder.changes, "gone names", goneNames(spec, asLadder.spec));
const r0=structuredClone(asLadder.spec); refreshText(r0 as any, spec); console.log(lines(r0));
const pruned = structuredClone(spec); pruned.enemies = [];
refreshText(pruned as any, spec); console.log("with the unplaced enemies pruned: gone", goneNames(spec, pruned)); console.log(lines(pruned));
import { namesPhrase } from "../../../../packages/verify/src/index";
console.log("plural matched by namesPhrase:", namesPhrase("Watch for Gull Pests.", "Gull Pest"), "singular:", namesPhrase("Watch for the Gull Pest.", "Gull Pest"));
import { keepMechanicPromises } from "../../../../packages/pipeline/src/text/mechanics";
import { fallback } from "../../../../packages/pipeline/src/text/stale";
const m = structuredClone(spec); console.log("with the enemy, gift and source detectors on:", keepMechanicPromises(m, fallback as any, undefined, new Set(["enemy","gift","source"]) as any)); console.log(lines(m));
