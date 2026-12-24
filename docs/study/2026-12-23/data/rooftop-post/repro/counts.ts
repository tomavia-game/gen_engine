// Put "5 Letters" back in the title line and Pim's line and run the text pass's count rule: five deliveries of one letter each read as "1".
import { readFileSync } from "node:fs";
import "../../../../packages/sim/src/index";
import { fixQuotedCounts } from "../../../../packages/pipeline/src/text/final";
import { askedCounts } from "../../../../packages/verify/src/promises";
const spec = structuredClone(JSON.parse(readFileSync("study-runs/f/rooftop-post/bundle.json", "utf8")).spec);
spec.meta.tagline = "Run and leap across seaside rooftops to deliver 5 Letters before the Post Office closes.";
spec.win.text = "You delivered all 5 Letters."; spec.dialogues[0].nodes[1].text = "You have 5 Letters in total.";
console.log("counts the game asks of a Letter:", askedCounts(spec, "letter"), "in", spec.quests[0].stages.filter((s: any) => s.objective.type === "deliver").length, "deliver stages");
console.log(fixQuotedCounts(spec)); console.log(spec.meta.tagline, "|", spec.win.text, "|", spec.dialogues[0].nodes[1].text);
