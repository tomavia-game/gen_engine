/**
 * The one way an image request leaves the pipeline (stream B, m2 item 1). Every image prompt carries game text
 * written by a model (a sprite's look and an item's or weapon's name, the brief's title-card scene, the hero's
 * look, the tone), and the asset job paints from the PREVIEW spec, before `renameProtected` renames the compiled
 * one (stages/repair.ts). So the prompt is scrubbed of protected names here, before the first call, and ends with
 * the standing line. This is our own rule applied up front, not a second try after a refusal: what happens after a
 * refusal does not change (the picture is dropped once and never asked for again).
 *
 * `imageNames.test.ts` fails when any `models.image(` call in the pipeline's source bypasses `sendImage`.
 */
import type { Run } from "../stages/context";
import type { ImageRequest } from "../providers/types";
import { scrubText } from "../protected";

/** The line every image prompt ends with: the picture shows nothing that already exists. */
export const IMAGE_STANDING_LINE = "The picture shows no existing character, franchise, brand, logo or real person.";

/** The prompt as sent: protected names replaced by their stand-ins (the look words around them stay), then the standing line. */
export function imagePrompt(prompt: string): string {
  return `${scrubText(prompt)} ${IMAGE_STANDING_LINE}`;
}

/** Send one image request through the run's models (and whatever wrappers they carry), with its prompt made safe. */
export function sendImage(run: Pick<Run, "models">, req: ImageRequest): ReturnType<Run["models"]["image"]> {
  return run.models.image({ ...req, prompt: imagePrompt(req.prompt) });
}
