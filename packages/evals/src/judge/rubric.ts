/**
 * Judged scores exist only where code cannot measure. Judges are blind: they see a brief and
 * unnamed outputs (letters), never a model name, a price or a measured number.
 */
import type { SuiteId } from "../record";

export interface Criterion {
  id: string;
  label: string;
  /** What 1, 3 and 5 mean; the whole instruction a judge gets for this criterion. */
  scale: string;
}

const READABILITY: Criterion = {
  id: "readability", label: "Readability at game size",
  scale: "Look at the picture as small as a game draws it (about a thumbnail). 1: you cannot tell what it is. 3: you can tell what it is, but the silhouette or the important parts blur together. 5: instantly recognisable, a clear silhouette, the parts that matter (a face, a weapon, a direction) read at once.",
};
const FAITHFULNESS: Criterion = {
  id: "faithfulness", label: "Faithfulness to the brief",
  scale: "Compare with the brief only. 1: a different subject, or most of what was asked for is missing (wrong number of poses or views, wrong object). 3: the right subject with clear omissions or additions. 5: everything the brief asked for is there and nothing that contradicts it.",
};
const STYLE: Criterion = {
  id: "style", label: "Fit with the painted storybook family",
  scale: "Compare with the reference pictures from the game's library (the files named ref-*). 1: a different medium (flat vector, pixel art, photo, 3D render) or a clashing palette. 3: painterly but visibly a different hand: other outlines, shading or saturation. 5: it could sit in the same game beside the references without standing out.",
};

export const RUBRIC: Partial<Record<SuiteId, Criterion[]>> = {
  "image-gen": [STYLE, READABILITY, FAITHFULNESS],
  vector: [READABILITY, FAITHFULNESS],
};

export function rubricText(suite: SuiteId): string {
  const c = RUBRIC[suite] ?? [];
  return [
    "# Rubric",
    "",
    "You are judging pictures made for a 2D game. Each folder is one brief. `brief.md` says what was asked for. The files `A`, `B`, `C`, ... are different attempts at that brief; you do not know who made them and must not guess.",
    "Score every attempt on every criterion with a whole number from 1 to 5. Judge each attempt against the brief and the scale, not against how many attempts are good. A missing or blank picture scores 1 on everything.",
    "",
    ...c.flatMap((x) => [`## ${x.id}: ${x.label}`, "", x.scale, ""]),
    "# Answer format",
    "",
    "Write one JSON file where you are told to, exactly this shape and nothing else:",
    "",
    "```json",
    `{ "scores": { "<folder name>": { "A": { ${c.map((x) => `"${x.id}": 3`).join(", ")} }, "B": { ... } } }, "notes": { "<folder name>": "one short sentence on what decided the scores" } }`,
    "```",
    "",
  ].join("\n");
}
