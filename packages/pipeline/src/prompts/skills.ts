import { designSkillsBlock, skillsBlock } from "../skills";

export const PROMPT_STAGES = [
  "brief", "skeleton", "narrative", "encounters", "tables", "text_repair", "comprehension", "repair",
  "brief_open", "sandbox", "crafting", "missions", "story", "streets", "wild",
] as const;
export type PromptStage = (typeof PROMPT_STAGES)[number];

const PLAIN = "plain-game-language";

export const STAGE_SKILLS: Record<PromptStage, readonly string[]> = {
  brief: [PLAIN, "writing-briefings"],
  skeleton: [PLAIN, "writing-objectives", "writing-feedback-text"],
  narrative: [PLAIN, "writing-directive-dialogue", "writing-item-and-ability-text"],
  encounters: [PLAIN, "writing-directive-dialogue"],
  tables: [PLAIN, "writing-briefings", "writing-item-and-ability-text", "writing-endings"],
  text_repair: [PLAIN, "writing-objectives", "writing-briefings", "writing-directive-dialogue", "writing-feedback-text", "writing-item-and-ability-text", "writing-endings"],
  comprehension: [],
  repair: [PLAIN, "writing-objectives", "writing-directive-dialogue"],
  brief_open: [PLAIN],
  sandbox: [PLAIN, "writing-item-and-ability-text"],
  crafting: [PLAIN, "writing-item-and-ability-text"],
  missions: [PLAIN, "writing-objectives"],
  story: [PLAIN, "writing-briefings", "writing-endings", "writing-directive-dialogue"],
  streets: [PLAIN, "writing-directive-dialogue", "writing-item-and-ability-text"],
  wild: [PLAIN, "writing-item-and-ability-text"],
};

export const OPEN_STAGE_SKILLS: Record<PromptStage, readonly string[]> = {
  brief: ["openworld-layout", "mission-chains", "traversal-vehicles"],
  skeleton: ["openworld-layout", "sandbox-systems"],
  narrative: ["openworld-onboarding", "mission-chains"],
  encounters: [],
  tables: ["openworld-onboarding"],
  text_repair: [],
  comprehension: [],
  repair: ["mission-design"],
  brief_open: ["openworld-layout", "traversal-vehicles"],
  sandbox: ["sandbox-systems", "traversal-vehicles", "side-activities"],
  crafting: ["survival-loop", "traversal-vehicles"],
  missions: ["mission-design", "mission-chains", "openworld-onboarding", "side-activities", "survival-loop"],
  story: ["mission-chains", "openworld-onboarding", "side-activities"],
  streets: ["sandbox-systems", "side-activities"],
  wild: ["survival-loop", "traversal-vehicles"],
};

export function stageSkills(stage: PromptStage, open = false): string {
  const writing = skillsBlock(STAGE_SKILLS[stage]);
  if (!open) return writing;
  return [writing, designSkillsBlock(OPEN_STAGE_SKILLS[stage])].filter(Boolean).join("\n\n");
}
