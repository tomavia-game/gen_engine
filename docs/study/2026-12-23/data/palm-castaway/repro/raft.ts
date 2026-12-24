// Put the Raft Dock's altar and the two delivery stages back as the model wrote them, and ask the count check why it refused them.
import { readFileSync } from "node:fs";
import "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { checkWorldCounts } from "../../../../packages/verify/src/dynamic/world";

const spec = JSON.parse(readFileSync("study-runs/f/palm-castaway/bundle.json", "utf8")).spec;
const altar = (gate: boolean) => ({ id: "raft_altar", type: "altar", name: "Raft Dock", look: { tags: "half-built raft" }, region: "wreck_beach", at: "raft_dock", ...(gate ? { gate: { kind: "items", ref: "raft_part", n: 3 } } : {}), item: "", flag: "raft_built", text: "", hidden: false });
const put = (gate: boolean, early: boolean) => {
  const s = structuredClone(spec);
  s.objects.push(altar(gate));
  const stage = (n: number, text: string) => ({ text, objective: { type: "deliver", ref: "raft_part", to: "raft_altar", n }, then: [] });
  if (early) s.quests.find((q: any) => q.id === "stone_for_a_pick").stages.push(stage(1, "Bring the Raft Part to the Raft Dock"));
  s.quests.find((q: any) => q.id === "the_sail_of_magmaw").stages.push(stage(3, "Bring the Sail and Raft Parts to the Raft Dock"));
  return s;
};
for (const [name, gate, early] of [["as written", true, true], ["without the early delivery", true, false], ["without the altar's gate", false, true]] as const) {
  const s = put(gate, early); const w = buildWorld(s, s.meta.seed);
  const r = checkWorldCounts(s, w, { fix: true });
  console.log("##", name); for (const i of r.issues) if (/raft/.test(i.message + i.path)) console.log("  ", i.severity, i.code, i.path, i.message, "|", i.hint);
}
