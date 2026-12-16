/**
 * The detective evidence record compiled, with more people to question before the stage that opens the
 * accusation when the questioning left room: a quest of QUEST_STAGES_MAX stages, for tests.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { QUEST_STAGES_MAX, parseSpec, type GameSpec } from "@gen/spec";
import { compile, type Authoring } from "./compile";
import { stepPhrase } from "../text/templates";

function authored(): Authoring {
  const j = JSON.parse(readFileSync(fileURLToPath(new URL("./fixtures/detective-evidence.sections.json", import.meta.url)), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}

/** The compiled detective with two more people to question, to the cap. */
export function sixteen(): GameSpec {
  const s = compile(authored()).spec;
  const q = s.quests.find((x) => x.id === s.win.ref)!;
  // Only up to the cap: since every suspect can be named (#36) the compiled quest may already be full.
  const talked = new Set(q.stages.filter((st) => st.objective.type === "talk").map((st) => st.objective.ref));
  const extra = ["mrs_fitch", "tobias_reed"].filter((ref) => !talked.has(ref)).slice(0, Math.max(0, QUEST_STAGES_MAX - q.stages.length)).map((ref) => {
    const objective = { type: "talk", ref, to: "", n: 1 } as GameSpec["quests"][number]["stages"][number]["objective"];
    return { text: stepPhrase(s, objective), objective, then: [] } as GameSpec["quests"][number]["stages"][number];
  });
  // Before the stage that sets the accusation's flag, so the accusation still waits for every step.
  const at = q.stages.length - 2;
  q.stages.splice(at, 0, ...extra);
  for (const r of s.rules) if (r.on === "quest_stage" && r.ref === q.id && r.n > at) r.n += extra.length;
  return parseSpec(s);
}

