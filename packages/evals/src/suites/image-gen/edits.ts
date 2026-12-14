/**
 * The edit items of the image-gen suite: the product's state pictures (docs/feedback/streams/b-visuals.md,
 * `packages/pipeline/src/visuals/stateImages.ts`). A state picture is an EDIT: the game's own sprite goes in,
 * and the same character comes back in a pose the sprite lacks, on a transparent background.
 *
 * Only two poses earn a picture in the product today (`POSE` in stateImages.ts): `hurt` and `tell` (the
 * wind-up before an attack). So the suite edits three fixed base sprites, each into both poses:
 *
 *   hero  a humanoid hero (library `chr_knight_pim`): the product edits a custom hero into its hurt pose;
 *         `tell` is not earned for a hero today, but the same prompt builder writes it and B asked for it.
 *   jar   an odd-bodied enemy (library `enm_inkpot`, a round inkpot on stubby feet): the case that failed in
 *         B's real job, where an edit of a legless paste pot grew arms and legs.
 *   wolf  a four-legged enemy (library `enm_fb_grey_wolf`).
 *
 * Each base is the asset's idle frame, cropped and trimmed once from the library and kept here as a WebP
 * (`edit-bases/`), so an item does not change when the library does. The product stores a generated sprite
 * as one trimmed idle frame, and edits that file; these fixtures have the same shape.
 *
 * Changing a base file or the product's edit prompt changes the item's `input` (it carries the file's sha256
 * and the prompt), so results before and after are not compared.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { AnimName, Asset, GameSpec } from "@gen/spec";
import { statePrompt, type EarnedImage } from "@gen/pipeline/visuals/stateImages";
import type { VisualNeed } from "@gen/pipeline/visuals/reach";

export interface EditBase {
  id: "hero" | "jar" | "wolf";
  /** The library asset whose idle frame the fixture is. */
  assetId: string;
  kind: "character" | "enemy";
  /** The library's description of the asset (what the judge is told the left picture is). */
  desc: string;
  /** Fixture file name in `edit-bases/`. */
  file: string;
}

export const EDIT_BASES: EditBase[] = [
  { id: "hero", assetId: "chr_knight_pim", kind: "character", file: "hero.webp", desc: "a small knight in silver armour with a red plume and a short sword (a playable hero)" },
  { id: "jar", assetId: "enm_inkpot", kind: "enemy", file: "jar.webp", desc: "a tipped round glass inkpot on stubby feet with a cork hat, black ink sloshing from its open neck (an enemy with no arms and almost no legs)" },
  { id: "wolf", assetId: "enm_fb_grey_wolf", kind: "enemy", file: "wolf.webp", desc: "a big grey timber wolf with a thick ruff, bared teeth and amber eyes (a four-legged enemy)" },
];

/** The poses the product makes (stateImages.ts `POSE`), with the words the judge reads. */
export const EDIT_POSES: { frame: AnimName; words: string }[] = [
  { frame: "hurt", words: "the hurt pose (hit and recoiling)" },
  { frame: "tell", words: "the wind-up pose just before attacking" },
];

export interface Edit {
  id: string;
  label: string;
  base: EditBase;
  frame: AnimName;
  words: string;
}

export const EDITS: Edit[] = EDIT_BASES.flatMap((base) =>
  EDIT_POSES.map((p) => ({ id: `edit-${base.id}-${p.frame}`, label: `Edit: ${base.id} ${p.frame === "tell" ? "wind-up" : p.frame}`, base, frame: p.frame, words: p.words })),
);

/** Every base faces right and the product's games here are side view. */
export const EDIT_VIEW: GameSpec["meta"]["view"] = "side";
/** The only part of a spec `editImage` reads. */
export const EDIT_SPEC = { meta: { view: EDIT_VIEW } } as GameSpec;

const files = new Map<string, Uint8Array>();
export function baseFile(base: EditBase): Uint8Array {
  let f = files.get(base.id);
  if (!f) files.set(base.id, (f = new Uint8Array(readFileSync(new URL(`./edit-bases/${base.file}`, import.meta.url)))));
  return f;
}

export const baseSha = (base: EditBase): string => createHash("sha256").update(baseFile(base)).digest("hex");

/** The `EarnedImage` the product would hand `editImage` for this edit. Only `slot` (the label) and `frame` reach the request. */
export function earnedOf(edit: Edit): EarnedImage {
  const slot = `evals:${edit.base.id}`;
  const need: VisualNeed = { state: edit.frame === "tell" ? "enemy.tell" : "hurt", subject: edit.base.id, why: "eval", seen: 100, slots: [slot], frame: edit.frame };
  const asset = { id: `gen:${slot}`, kind: edit.base.kind, name: edit.base.id, file: edit.base.file, frames: {} } as unknown as Asset;
  return { need, slot, asset, frame: edit.frame };
}

/** The product's request for this edit, as `editImage` sends it (stateImages.ts). */
export const EDIT_REQUEST = { size: "1024x1024", quality: "medium", transparent: true, format: "png" } as const;

/** What a run hashes for an edit, and the judge's brief: the input, the ask in the product's own prompt words, the request. */
export function editInput(edit: Edit): string {
  return [
    "State picture: an image EDIT of a game sprite, through the product's own call (stateImages.ts editImage).",
    "The left picture is the input; the right picture is the model's result, trimmed and scaled to the input's height as the game draws it.",
    `Input: ${edit.base.desc}; the idle frame of library asset ${edit.base.assetId}, kept as a fixture (sha256 ${baseSha(edit.base).slice(0, 16)}).`,
    `Asked for: ${edit.words}.`,
    `Request: edit of the input; size ${EDIT_REQUEST.size}; quality ${EDIT_REQUEST.quality}; transparent ${EDIT_REQUEST.transparent}; format ${EDIT_REQUEST.format}.`,
    `Prompt: ${statePrompt(earnedOf(edit), EDIT_VIEW)}`,
  ].join("\n");
}
