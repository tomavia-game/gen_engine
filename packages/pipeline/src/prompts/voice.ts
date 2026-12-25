import { varietyBlock, voiceBlock } from "@gen/design";
import type { TextStyle } from "@gen/spec";
import type { JsonRequest, Models } from "../providers/types";

const NOT_WRITING = new Set([
  "intake", "comprehension", "comprehension_missions", "asset_match", "visual", "content_review", "pace_check",
  "revise_triage", "revise_check", "revise_look", "text_repair", "text_again", "text_people",
]);

export function writesText(label: string): boolean {
  return !NOT_WRITING.has(label) && !/^text_(?:editor|rewrite|facts)/.test(label);
}

const NAMES_THINGS = /^(?:brief|story|skeleton|missions|streets|wild|sandbox)/;

export function withTextStyle(models: Models, style: TextStyle | null, seed = ""): Models {
  const block = style ? voiceBlock(style) : "";
  if (!block) return models;
  const hand = seed ? varietyBlock(seed) : "";
  const apply = <R extends JsonRequest>(req: R): R =>
    (writesText(req.label) ? { ...req, user: [req.user, hand && NAMES_THINGS.test(req.label) ? hand : "", block].filter(Boolean).join("\n\n") } : req);
  return {
    json: <T>(req: JsonRequest) => models.json<T>(apply(req)),
    vision: (req) => models.vision(req),
    moderate: (text) => models.moderate(text),
    image: (req) => models.image(req),
    routing: () => models.routing(),
  };
}
