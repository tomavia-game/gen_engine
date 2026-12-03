/**
 * Which skills each model stage loads. The skill bodies go into the stage's
 * cached system prompt (see skills/index.ts). To give a stage a new skill,
 * add its folder under skills/, regenerate the bundle and list it here.
 *
 * Open-world games (docs/OPENWORLD.md) load more: the open-world stages
 * (brief_open, sandbox, crafting, missions) have their own lists, and the
 * existing stages add the design skills in OPEN_STAGE_SKILLS to their open-world
 * system prompt variant. Prompts of other games are unchanged.
 */
import { designSkillsBlock, skillsBlock } from "../skills";

export const PROMPT_STAGES = [
  "brief", "skeleton", "narrative", "encounters", "tables", "text_repair", "comprehension", "repair",
  "brief_open", "sandbox", "crafting", "missions", "story", "streets", "wild",
] as const;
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
  // Open-world stages: names only (places, vehicles, factions, blocks) and mission text.
  brief_open: [PLAIN],
  sandbox: [PLAIN, "writing-item-and-ability-text"],
  crafting: [PLAIN, "writing-item-and-ability-text"],
  missions: [PLAIN, "writing-objectives"],
  // The story bible: act intros, ending text, and the cast's voices that dialogue is written from.
  story: [PLAIN, "writing-briefings", "writing-endings", "writing-directive-dialogue"],
  // Fleshed-out parts (docs/FLESHOUT.md): bystander lines, notes and item text; animal and food names.
  streets: [PLAIN, "writing-directive-dialogue", "writing-item-and-ability-text"],
  wild: [PLAIN, "writing-item-and-ability-text"],
};

/** Design skills an open-world game's stage loads (on top of STAGE_SKILLS). */
export const OPEN_STAGE_SKILLS: Record<PromptStage, readonly string[]> = {
  brief: ["openworld-layout", "mission-chains", "traversal-vehicles"],
  // The regions part, and the rules that share this prompt.
  skeleton: ["openworld-layout", "sandbox-systems"],
  // Givers' first words and the chain they brief (open worlds write deeper dialogue and barks from the story bible).
  narrative: ["openworld-onboarding", "mission-chains"],
  encounters: [],
  tables: ["openworld-onboarding"],
  text_repair: [],
  comprehension: [],
  repair: ["mission-design"],
  brief_open: ["openworld-layout", "traversal-vehicles"],
  // Vehicles, factions, passers-by (their lines and nerve), guns, armour; side jobs and places to buy.
  sandbox: ["sandbox-systems", "traversal-vehicles", "side-activities"],
  // Blocks, tools and recipes, and with them food, crops, animals and fishing.
  crafting: ["survival-loop", "traversal-vehicles"],
  missions: ["mission-design", "mission-chains", "openworld-onboarding", "side-activities", "survival-loop"],
  // Acts, turning points, the rival, choices, endings, and the side content of each act.
  story: ["mission-chains", "openworld-onboarding", "side-activities"],
  // Fleshed-out parts (docs/FLESHOUT.md): passers-by, side jobs, places to buy; animals, foods, crops.
  streets: ["sandbox-systems", "side-activities"],
  wild: ["survival-loop", "traversal-vehicles"],
};

/** The skills block for a stage, empty when it loads none. `open` adds the open-world design skills. */
export function stageSkills(stage: PromptStage, open = false): string {
  const writing = skillsBlock(STAGE_SKILLS[stage]);
  if (!open) return writing;
  return [writing, designSkillsBlock(OPEN_STAGE_SKILLS[stage])].filter(Boolean).join("\n\n");
}
