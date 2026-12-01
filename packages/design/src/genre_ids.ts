/**
 * Genre ids. Kept in their own module so cards and recipes can both import
 * them without a cycle.
 */
export const GENRES = [
  "action_platformer",
  "precision_platformer",
  "metroidvania_lite",
  "run_and_gun",
  "top_down_adventure",
  "dungeon_crawler",
  "roguelite_chambers",
  "survivor_arena",
  "twin_stick_shooter",
  "boss_rush",
  "story_adventure",
  "cozy_exploration",
  "stealth_puzzle",
  "collectathon",
  // Open worlds (docs/OPENWORLD.md): one seamless world with missions and a final goal.
  "city_sandbox",
  "survival_sandbox",
  "open_adventure",
] as const;

export type GenreId = (typeof GENRES)[number];

export const isGenreId = (s: string): s is GenreId => (GENRES as readonly string[]).includes(s);
