import type { Run } from "../stages/context";
import type { ImageRequest } from "../providers/types";
import { scrubText } from "../protected";

export const IMAGE_STANDING_LINE = "The picture shows no existing character, franchise, brand, logo or real person.";

export function imagePrompt(prompt: string): string {
  return `${scrubText(prompt)} ${IMAGE_STANDING_LINE}`;
}

export function sendImage(run: Pick<Run, "models">, req: ImageRequest): ReturnType<Run["models"]["image"]> {
  return run.models.image({ ...req, prompt: imagePrompt(req.prompt) });
}
