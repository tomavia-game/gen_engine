/**
 * The five fixed prompts of the "games" suite. Original ideas with no existing game or franchise
 * named, so the intake reads them as a creator would write them. None asks for mature themes, so
 * no 18+ confirmation is needed and every line-up gets the same content policy.
 *
 * `fixture` is the reference game a dry run stands in for the generated one (no model is called);
 * the fifth prompt reuses the top-view fixture.
 */
import type { SuiteItem } from "../../suite";

export interface GamePrompt {
  id: string;
  label: string;
  prompt: string;
  /** Design-sheet answers by what they decide (camera, size, ...), as smoke's "[answers]" takes them. Empty: the intake's defaults. */
  answers: Record<string, string>;
  /** Why this prompt is in the set. Shown nowhere; kept for whoever changes the set. */
  why: string;
  fixture: "side_emberwake" | "top_lanternfox" | "open_saltmarrow" | "open_sundered_vale";
}

/** Like smoke runs: one world seed for every game, so two line-ups build the same prompt on the same seed. */
export const SEED = 1234;

export const PROMPTS: GamePrompt[] = [
  {
    id: "side",
    label: "Side view: clock tower platformer",
    prompt: "A side-scrolling platformer where a lamplighter's apprentice climbs a stopped clock tower, relighting its lamps and restarting its gears before endless night falls on the town below.",
    answers: {},
    why: "A regional side-view game: the cheapest whole game, and the one where generated geometry most often needs the repair ladder.",
    fixture: "side_emberwake",
  },
  {
    id: "top",
    label: "Top view: orchard valley adventure",
    prompt: "A top-down adventure where a young beekeeper searches a misty orchard valley for the stolen queen bee, trading with farmers and outsmarting a gang of wasp bandits.",
    answers: {},
    why: "A regional top-view game with people to talk to, a shop and a boss: dialogue, quests and items all get written.",
    fixture: "top_lanternfox",
  },
  {
    id: "city",
    label: "Open world: courier city",
    prompt: "An open-world city game where you are a bike courier in a rainy harbour city, racing deliveries across its districts, beating rival courier crews to the best routes and saving up to buy your own depot.",
    answers: {},
    why: "An open-world city with vehicles, factions, money and property, asked for without crime or weapons so no 18+ confirmation is involved.",
    fixture: "open_saltmarrow",
  },
  {
    id: "survival",
    label: "Open world: moorland survival",
    prompt: "An open-world survival game on a chain of windswept moorland islands where you gather driftwood and stone, craft better tools, build a shelter and keep warm through stormy nights.",
    answers: {},
    why: "An open-world survival game: gathering, crafting tiers, building and night pressure, the other sandbox family.",
    fixture: "open_sundered_vale",
  },
  {
    id: "new-area",
    label: "New area: cloud-sea airship docks",
    prompt: "A top-down adventure in a village of airship docks and rope bridges floating above a sea of clouds, where a young sky-herder must bring runaway cloud-whales home before a storm front arrives.",
    answers: {},
    why: "A setting the art library is thin on (sky_islands is its smallest biome: about 75 assets, two characters, one boss, no airships but a dock), to see how matching copes and what goes missing.",
    fixture: "top_lanternfox",
  },
];

export const ITEMS: SuiteItem[] = PROMPTS.map((p) => ({
  id: p.id,
  label: p.label,
  // Everything that decides the game besides the models: hashed into the run's inputs.
  input: JSON.stringify({ prompt: p.prompt, answers: p.answers, seed: SEED }),
}));

export const promptOf = (id: string): GamePrompt => {
  const p = PROMPTS.find((x) => x.id === id);
  if (!p) throw new Error(`games: unknown item "${id}"`);
  return p;
};
