import type { ArtSpec, GameSpec, Guidance, NpcMemory } from "@gen/spec";
import type { Concept } from "../../idea/concept";
import type { IdeaParts } from "../../idea/parts";

export interface IdeaFields {
  signature?: GameSpec["signature"];
  shape?: GameSpec["shape"];
  endings?: GameSpec["endings"];
  scars?: GameSpec["scars"];
  memory?: Record<string, NpcMemory>;
  guidance?: Guidance;
  art?: ArtSpec;
}

export interface IdeaSection {
  concept?: Concept;
  parts?: IdeaParts;
  fields?: IdeaFields;
}

export type IdeaWorld = Pick<GameSpec, "start" | "player" | "regions" | "items" | "npcs" | "objects" | "enemies" | "bosses" | "quests" | "rules" | "dialogues" | "win"> & {
  meta: Pick<GameSpec["meta"], "view" | "title">;
  shape?: GameSpec["shape"];
  open?: GameSpec["open"];
};

export type Fix = (msg: string) => void;
