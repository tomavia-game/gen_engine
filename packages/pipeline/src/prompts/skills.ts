import { designSkillsBlock, skillsBlock } from "../skills";

export const PROMPT_STAGES = [
  "brief", "skeleton", "narrative", "encounters", "tables", "text_repair", "comprehension", "repair",
  "brief_open", "sandbox", "crafting", "missions", "story", "streets", "wild", "parts",
] as const;
export type PromptStage = (typeof PROMPT_STAGES)[number];

const PLAIN = "plain-game-language";
const SIGNS = "signs-of-ai-writing";
const NAMES = "names-and-titles";
const STAKES = "story-stakes";

export const STAGE_SKILLS: Record<PromptStage, readonly string[]> = {
  brief: [STAKES, PLAIN, SIGNS, NAMES, "writing-briefings"],
  skeleton: [PLAIN, SIGNS, NAMES, "writing-objectives", "writing-feedback-text"],
  narrative: [PLAIN, SIGNS, "writing-directive-dialogue", "writing-item-and-ability-text"],
  encounters: [PLAIN, SIGNS, "writing-directive-dialogue"],
  tables: [PLAIN, SIGNS, "writing-briefings", "writing-item-and-ability-text", "writing-endings"],
  text_repair: [PLAIN, SIGNS, "writing-objectives", "writing-briefings", "writing-directive-dialogue", "writing-feedback-text", "writing-item-and-ability-text", "writing-endings"],
  comprehension: [],
  repair: [PLAIN, SIGNS, "writing-objectives", "writing-directive-dialogue"],
  brief_open: [STAKES, PLAIN, SIGNS, NAMES],
  sandbox: [PLAIN, SIGNS, "writing-item-and-ability-text"],
  crafting: [PLAIN, SIGNS, "writing-item-and-ability-text"],
  missions: [STAKES, PLAIN, SIGNS, NAMES, "writing-objectives"],
  story: [STAKES, PLAIN, SIGNS, NAMES, "writing-briefings", "writing-endings", "writing-directive-dialogue"],
  streets: [PLAIN, SIGNS, "writing-directive-dialogue", "writing-item-and-ability-text"],
  wild: [PLAIN, SIGNS, "writing-item-and-ability-text"],
  parts: [PLAIN, SIGNS, "writing-endings", "writing-directive-dialogue"],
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
  parts: [],
};

export function stageSkills(stage: PromptStage, open = false): string {
  const writing = skillsBlock(STAGE_SKILLS[stage]);
  if (!open) return writing;
  return [writing, designSkillsBlock(OPEN_STAGE_SKILLS[stage])].filter(Boolean).join("\n\n");
}
