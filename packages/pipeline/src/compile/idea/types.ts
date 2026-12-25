import type { ArtSpec, GameSpec, Guidance, NpcMemory, Quest } from "@gen/spec";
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

export interface IdeaWorld {
  start: string;
  regions: GameSpec["regions"];
  items: GameSpec["items"];
  npcs: GameSpec["npcs"];
  objects: GameSpec["objects"];
  bosses: GameSpec["bosses"];
  quests: Quest[];
  rules: GameSpec["rules"];
  dialogues: GameSpec["dialogues"];
}

export type Fix = (msg: string) => void;
