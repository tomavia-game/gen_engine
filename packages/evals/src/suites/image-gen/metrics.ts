import type { EvalItem, MetricDef } from "../../record";
import type { SummaryPlan } from "../../summary";

/**
 * The columns of the "image-gen" suite, in two blocks that are never mixed: "sheets" (the nine briefs, every model)
 * and "edits" (the six state-picture edits, only the models that can edit). A sheet column keeps its id and is
 * computed over sheet items only; an edit column's id starts with "edit." and is computed over edit items only, from
 * the per-item value of the same name without the prefix (PLAN below is the one place that decides this).
 * Pure data and pure functions: the site's index is built from it without loading the suite's code.
 */
export const METRICS: MetricDef[] = [
  // Cost and time.
  { id: "generationSeconds", label: "Seconds per image", about: "Seconds the image request took, from sending it to receiving the picture (the last attempt when the client retried).", unit: "seconds", better: "lower", kind: "measured", category: "speed_generation", scope: "sheets" },
  { id: "usablePerImage", label: "Usable sprites", about: "Sprites or frames a result yields when it passes every library check (a pose sheet's frames, a vehicle's six views, a sheet's objects, one texture or backdrop); 0 when any check fails.", unit: "count", better: "higher", kind: "measured", scope: "sheets" },
  { id: "usdPerUsable", label: "Dollars per usable sprite", about: "Per item, dollars for the image divided by its usable sprites; for a run, all dollars spent divided by all usable sprites, so an image that yields nothing still costs.", unit: "usd", better: "lower", kind: "measured", category: "cost", ratio: { num: "usd", den: "usablePerImage" }, scope: "sheets" },
  { id: "secondsPerUsable", label: "Seconds per usable sprite", about: "Per item, generation seconds divided by usable sprites; for a run, all generation seconds divided by all usable sprites.", unit: "seconds", better: "lower", kind: "measured", ratio: { num: "generationSeconds", den: "usablePerImage" }, scope: "sheets" },
  // The library's own checks.
  { id: "checksPassed", label: "Passes library checks", about: "1 when the library's own processing (processJobImage) accepts the image with no problem that would make it regenerate: sprite count, cut-offs, touching sprites, transparent background, frame heights, seams. Over the nine sheet briefs only; the state-picture edits have their own block (edit.keptBase).", unit: "share", better: "higher", kind: "measured", category: "validity", scope: "sheets" },
  { id: "sliceOk", label: "Slices right", about: "1 when the sheet splits into exactly the sprites the brief asks for, each in its own cell.", unit: "share", better: "higher", kind: "measured", scope: "sheets" },
  { id: "spritesFound", label: "Sprites found", about: "Separate sprites the library's slicer found in the image.", unit: "count", better: "none", kind: "measured", scope: "sheets" },
  { id: "boundsOk", label: "Inside bounds", about: "1 when no sprite is cut off by the image edge or touches another, and a backdrop reaches the bottom and both sides.", unit: "share", better: "higher", kind: "measured", scope: "sheets" },
  { id: "backgroundOk", label: "Background passes", about: "1 when the library finds no opaque background (sheets), no filled sky (backdrops) and no holes (textures).", unit: "share", better: "higher", kind: "measured", scope: "sheets" },
  { id: "backgroundClean", label: "Clear background", about: "Share of the area that must be empty which is fully transparent: the outer 2% ring of a sheet, the top quarter of a backdrop.", unit: "share", better: "higher", kind: "measured", scope: "sheets" },
  { id: "seam", label: "Seam score", about: "The library's seam score of the shipped WebP of a texture (worse of both axes) or backdrop (horizontal): the jump across the wrap edge over the typical interior jump. The library's own pass mark (1.6 textures, 1.8 backdrops) is applied before encoding, so this can sit slightly above it on a passing result.", unit: "ratio", better: "lower", kind: "measured", scope: "sheets" },
  { id: "seamOk", label: "Seams pass", about: "1 when the processed texture or backdrop tiles without a visible seam by the library's check.", unit: "share", better: "higher", kind: "measured", scope: "sheets" },
  { id: "frames", label: "Frames", about: "Distinct frames in the processed result.", unit: "count", better: "none", kind: "measured", scope: "sheets" },
  { id: "framesOk", label: "Frame count right", about: "1 when the processed result has the frames the brief asks for and the library's frame-height checks pass.", unit: "share", better: "higher", kind: "measured", scope: "sheets" },
  // Complexity at game scale.
  { id: "edgeDensity", label: "Edge density", about: "Share of opaque pixels on a luminance edge (Sobel magnitude above 0.5, a step of about 32 of 255), measured on each sprite scaled to the size the library stores it for its kind.", unit: "share", better: "none", kind: "measured", scope: "sheets" },
  { id: "colors", label: "Colours", about: "Distinct colours among opaque pixels after keeping 5 bits per channel, per sprite at game scale.", unit: "count", better: "none", kind: "measured", scope: "sheets" },
  { id: "entropy", label: "Entropy", about: "Shannon entropy in bits (0 to 8) of the luminance histogram of opaque pixels, per sprite at game scale.", unit: "score", better: "none", kind: "measured", scope: "sheets" },
  { id: "complexity", label: "Visual complexity", about: "Mean of edge density, log2(1 + colours) / 15 and entropy / 8, each 0 to 1, per sprite at game scale. Detail, not quality: more is not better art.", unit: "score", better: "higher", kind: "measured", category: "complexity", scope: "sheets" },
  // Consistency across the frames of one subject.
  { id: "heightSpread", label: "Frame height spread", about: "(tallest - shortest) / tallest of the frames of a pose or direction sheet (the plan view left out).", unit: "share", better: "lower", kind: "measured", scope: "sheets" },
  { id: "framePaletteDistance", label: "Frame palette distance", about: "Mean total-variation distance between the 3-bit colour histograms of every pair of frames of one subject.", unit: "share", better: "lower", kind: "measured", scope: "sheets" },
  { id: "footSpread", label: "Foot-line spread", about: "Largest difference of the frames' lowest opaque rows within one sheet row (jump frames left out), over the median frame height.", unit: "share", better: "lower", kind: "measured", scope: "sheets" },
  { id: "frameConsistency", label: "Frame consistency", about: "1 minus the mean of height spread, frame palette distance and foot-line spread (each capped at 1): 1 means every frame of the subject matches.", unit: "score", better: "higher", kind: "measured", scope: "sheets" },
  // Palette.
  { id: "paletteDistance", label: "Distance to library palette", about: "Mean of the total-variation distance between the hue/saturation/value histogram of the result and that of up to 60 library assets of the same kind, and the distance of its representative colours from the library's; 0 is identical.", unit: "score", better: "lower", kind: "measured", scope: "sheets" },
  // State-picture edits (edits.ts, edit-measure.ts): the six edit items only.
  { id: "edit.keptBase", label: "Kept the outline and palette of the input", about: "Share of edits that pass the measured checks against their input sprite: one figure on a clean background, a size near the base's (not tiny, not blown up), a shape and foot line near the base's, colours near the base's, and not an unchanged copy. A measurement of outline and colour, not a likeness verdict: an edit can pass it and still be another character (see the judges' column beside it). Not part of \"Passes library checks\".", unit: "share", better: "higher", kind: "measured", scope: "edits" },
  { id: "edit.judgedSameCharacter", label: "Still the same character (judges)", about: "Share of edits that both blind judges accept as the same character in the asked pose: a judge accepts when it scores faithfulness 3 or more (3: the right subject with clear omissions or additions). Computed from each edit's stored faithfulness scores; with more judges, every judge must accept.", unit: "share", better: "higher", kind: "judged", scope: "edits", judgedBy: "two blind judges per item (Claude Fable sub-agents that see the brief and unnamed outputs)" },
  { id: "edit.usable", label: "Usable edits", about: "Share of edits a game could use: it passes the measured checks (edit.keptBase) AND both judges accept it as the same character (edit.judgedSameCharacter). Combines a measured and a judged part, so it exists only for judged runs.", unit: "share", better: "higher", kind: "judged", scope: "edits", judgedBy: "code for the measured checks, and two blind judges per item (Claude Fable sub-agents that see the brief and unnamed outputs)" },
  { id: "edit.seconds", label: "Seconds per edit", about: "Wall-clock seconds per edit item, from the request to the last measurement.", unit: "seconds", better: "lower", kind: "measured", scope: "edits" },
  { id: "edit.generationSeconds", label: "Seconds per edit request", about: "Seconds the edit request itself took.", unit: "seconds", better: "lower", kind: "measured", scope: "edits" },
  { id: "edit.usd", label: "Dollars per edit", about: "Metered spend per edit at list prices.", unit: "usd", better: "lower", kind: "measured", scope: "edits" },
  { id: "edit.stateCheckPassed", label: "Product's state check", about: "1 when the product's own state-picture check (checkStateImage in @gen/pipeline/visuals/imageCheck) accepts the edit; absent when that check is not in the tree (flag stateCheck: independent).", unit: "share", better: "higher", kind: "measured", scope: "edits" },
  { id: "edit.sizeRatio", label: "Size against the base", about: "The figure's box in the picture over the base sprite's box, as a linear scale (square root of the areas' ratio); an edit passes between 1 and 10 (below 1 the game would draw it smaller than the base; the ranked pictures sit at 2.7 to 3.5).", unit: "ratio", better: "none", kind: "measured", scope: "edits" },
  { id: "edit.heightRatio", label: "Shape change", about: "The edited figure's height over its width, divided by the base sprite's; 1 is the same proportions, an edit passes between 1/1.5 and 1.5.", unit: "ratio", better: "none", kind: "measured", scope: "edits" },
  { id: "edit.footOffset", label: "Foot shift", about: "With the edit scaled to the base's height and bottom-aligned (as the game's atlas draws it), how far the feet's centre moves relative to the figure's centre, in base widths; an edit passes up to 0.25.", unit: "ratio", better: "lower", kind: "measured", scope: "edits" },
  { id: "edit.basePaletteDistance", label: "Palette distance to the base", about: "The suite's palette distance (hue/saturation/value histograms and representative colours) between the edit and its base sprite; 0 is identical.", unit: "score", better: "lower", kind: "measured", scope: "edits" },
  { id: "edit.baseHistogramDistance", label: "Colour distance to the base", about: "Total-variation distance between the 3-bit colour histograms of the edit and its base sprite: a proxy for the same character (lower is closer; an edit passes up to 0.6). It is not a likeness judgement.", unit: "share", better: "lower", kind: "measured", scope: "edits" },
  { id: "edit.changedShare", label: "Changed from the input", about: "Share of the figure's pixels that differ from the base sprite (opacity, or a colour channel by more than 48 of 255) after scaling to the base's height and aligning on the foot centre; under 0.1 the model handed the input back and the edit fails as unchanged.", unit: "share", better: "none", kind: "measured", scope: "edits" },
  { id: "edit.solidityRatio", label: "Solidity against the base", about: "The edit's opaque area over its convex hull's area, divided by the base's: below 1 the outline gained parts sticking out. A noisy hint, reported and never part of any pass.", unit: "ratio", better: "none", kind: "measured", scope: "edits" },
  { id: "edit.limbGain", label: "Thin parts gained (noisy hint)", about: "Thin parts (pieces an opening of 4% of the height removes, at least 0.3% of the height squared) in the edit minus those in the base. A noisy hint, not a verdict, and never part of any pass: the flag limbSuspect (two or more gained) fired on 9 of 18 edits of gpt-image-2.6-flare and 6 of 18 of gpt-image-2.6-sunburst in the ranked runs, heroes and wolves included; on the inkpot's hurt pose it fired on 3 of 3 for Flare and 0 of 3 for Sunburst. The judges, not this count, are what tell a limb-growing inkpot apart. Flags are per item and repetition.", unit: "count", better: "none", kind: "measured", scope: "edits" },
];

/** A judge accepts an edit as the same character from this faithfulness score up (the rubric's 3: the right subject). */
export const SAME_CHARACTER_ACCEPT = 3;

const isEdit = (it: EvalItem) => it.item.startsWith("edit-");

/** 1 when every judge scored the edit's faithfulness `SAME_CHARACTER_ACCEPT` or more; undefined for a sheet or an unjudged edit. */
export function judgedSameCharacter(it: EvalItem): number | undefined {
  const f = it.judged?.faithfulness;
  if (!isEdit(it) || !f || !f.scores.length) return undefined;
  return f.scores.every((s) => s >= SAME_CHARACTER_ACCEPT) ? 1 : 0;
}

/** 1 when the edit passes the measured checks (keptBase) and the judges accept it; undefined until it is judged. */
export function usableEdit(it: EvalItem): number | undefined {
  const same = judgedSameCharacter(it);
  const kept = it.metrics.keptBase;
  if (same === undefined || kept === undefined) return undefined;
  return kept && same ? 1 : 0;
}

/** Which items feed which block, and the per-item values made when summarising. Applied by `summariseWith`. */
export const PLAN: SummaryPlan = {
  scopes: {
    sheets: { items: (it) => !isEdit(it), prefix: "" },
    edits: { items: isEdit, prefix: "edit." },
  },
  derived: { judgedSameCharacter, usable: usableEdit },
};
