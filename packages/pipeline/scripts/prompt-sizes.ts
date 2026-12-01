/** Print the character size of each stage's stable prompt prefix (roughly 4 characters per token). */
import { briefSystem, encountersSystem, INTAKE_SYSTEM, narrativeSystem, skeletonSystem, tablesSystem, designKnowledge } from "../src/prompts/stages";
import { vocabText } from "../src/prompts/vocab";

for (const view of ["side", "top"] as const) {
  console.log(view, {
    intake: INTAKE_SYSTEM.length, brief: briefSystem(view).length, skeleton: skeletonSystem(view).length,
    narrative: narrativeSystem(view).length, encounters: encountersSystem(view).length, tables: tablesSystem(view).length,
    vocab: Object.fromEntries((["player", "enemies", "world", "logic", "look"] as const).map((p) => [p, vocabText(view, [p]).length])),
    knowledge: designKnowledge(view, ["metroidvania_lite"], ["boss"], 6).length,
  });
}
