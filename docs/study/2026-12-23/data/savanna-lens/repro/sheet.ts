// The design sheet of an open world whose genre is not an open-world kind (cozy_exploration): which options are
// preselected, and what an untouched sheet is turned into. No model call.
import { designChoices, sheetFromIntake, axesFromChoice } from "../../../../packages/pipeline/src/authoring/axes";
const choice: any = { view: "top", genre: "cozy_exploration", combat: "none", structure: "open_world", progression: "collection", narrative: "some", tone: "cozy", length: "standard", difficulty: "relaxed" };
// What intake was sure of: everything but the length, which it asked in its own words (as in result.json).
const { length: _l, ...known } = choice;
const s = sheetFromIntake({} as any, known, choice);
const defaults = Object.fromEntries(s.questions.map((q) => [q.id, q.default]));
console.log("preselected:", defaults);
const axes = axesFromChoice(choice, { toneWords: "", secondaryGenre: "", tags: [], references: [] } as any);
const state: any = { v: 3, axes, choice, known, questions: s.questions, questionAxis: s.questionAxis };
for (const [name, a] of Object.entries({ "nothing sent": {}, "every preselected answer sent back": defaults, "the study's answers (camera=chase, features sent)": { camera: "chase", size: "M", difficulty: "relaxed", tone: "cozy", features: "animals,bystanders,secrets" }, "genre=open_adventure": { ...defaults, genre: "open_adventure" } })) {
  const d = designChoices(state, a as any);
  console.log(name, "->", { genre: d.axes.genre, camera: d.camera ?? "(none: overhead)", size: d.size, features: d.features });
}
