/**
 * Which skills each model stage loads. The skill bodies go into the stage's
 * cached system prompt (see skills/index.ts). To give a stage a new skill,
 * add its folder under skills/, regenerate the bundle and list it here.
 */
import { skillsBlock } from "../skills";

export const PROMPT_STAGES = ["brief", "skeleton", "narrative", "encounters", "tables", "text_repair", "comprehension", "repair"] as const;
export type PromptStage = (typeof PROMPT_STAGES)[number];

const PLAIN = "plain-game-language";

export const STAGE_SKILLS: Record<PromptStage, readonly string[]> = {
  // Title, tagline and the cast's roles; the brief also seeds quest shapes.
  brief: [PLAIN, "writing-briefings"],
  // Quest and stage titles, region banners, sign text, and (sharing this prompt) rule toasts and banners.
  skeleton: [PLAIN, "writing-objectives", "writing-feedback-text"],
  narrative: [PLAIN, "writing-directive-dialogue", "writing-item-and-ability-text"],
  // Boss intro, phase barks and defeat lines.
  encounters: [PLAIN, "writing-directive-dialogue"],
  tables: [PLAIN, "writing-briefings", "writing-item-and-ability-text", "writing-endings"],
  text_repair: [PLAIN, "writing-objectives", "writing-briefings", "writing-directive-dialogue", "writing-feedback-text", "writing-item-and-ability-text", "writing-endings"],
  // The comprehension check plays a new player; it must not be taught the house style.
  comprehension: [],
  repair: [PLAIN, "writing-objectives", "writing-directive-dialogue"],
};

/** The skills block for a stage, empty when it loads none. */
export function stageSkills(stage: PromptStage): string {
  return skillsBlock(STAGE_SKILLS[stage]);
}
