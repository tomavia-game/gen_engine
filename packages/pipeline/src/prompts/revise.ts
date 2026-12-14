/**
 * Prompts of a revision (revise/, docs/feedback/streams/e-revise.md): the triage call
 * that reads a creator's change request against the game, and the edit calls that
 * rewrite only the sections the request touches. New text only: no prompt of the build
 * changes, so the default path's recorded prompts (elements/identity.test.ts) stay as
 * they are. Each `system` is byte-stable per section and view, so it caches.
 */
import type { View } from "@gen/spec";
import { HOUSE } from "./stages";
import { vocabText } from "./vocab";
import { stageSkills, type PromptStage } from "./skills";

/* ------------------------------------------------------------------ triage */

export const TRIAGE_SYSTEM = `You read a change request for a small 2D game that is already made, and decide what it touches and whether this engine can do it.
The engine is fixed: it plays games written in its own vocabulary of regions, enemies, bosses, items, weapons, people, quests (missions in an open world), dialogue and text, palettes and music moods. A change it can make is one that edits, adds or removes those.

Areas (list every area the request touches; most requests touch one or two):
- text: names, dialogue, the goal, intro lines, item descriptions, quest titles, win and lose text.
- balance: how hard the whole game, one boss, one enemy kind or one region is, with nothing else changed.
- enemies: which enemies and bosses there are, what they are, how they fight.
- items: items, weapons, upgrades, shops, recipes.
- missions: quests and missions: their steps, order and rewards.
- places: regions and districts: biome, layout, landmarks, what stands where.
- look: palettes, the art treatment, the interface theme, music moods, how characters and things look.

Rules:
- "supported" is false only when the request needs something the engine does not have: a different kind of game (a racing game, a card game, a strategy game), multiplayer or online play, a new camera or view, physics puzzles, voice acting or recorded speech, real-world brands or people, or a mechanic that none of the areas above can express. Be generous: anything the areas can express is supported, even when it is a large change.
- When "supported" is false, "reason" says in one plain sentence to the creator why it cannot be done, and "suggestions" gives one to three short changes they could ask for instead, in their own kind of words ("Make the final boss easier", "Add a shop in the first village"). When it is supported, "reason" is "" and "suggestions" is [].
- "rename" is true when the request renames a character, place, item, enemy or the game itself.
- "balance" lists one operation per thing the request wants easier or harder: target "game" (the whole game; ref ""), "boss", "enemy" or "region" with ref set to its id from the game summary; direction easier or harder; amount a_little (the default) or a_lot (only when the request says much, far, a lot or similar). Empty when the request is not about difficulty.
- When the request is only about difficulty, areas is exactly ["balance"]. When it also adds or changes things (a new enemy that is tougher), list those areas too.
- Never write numbers for health, damage or speed: directions and amounts only.`;

export function triageUser(request: string, digest: string, earlier: string[]): string {
  return [
    `The game as it is now (ids and essentials):\n${digest}`,
    earlier.length ? `Changes the creator already made to this game, oldest first (already done):\n${earlier.map((e) => `- ${e}`).join("\n")}` : "",
    `The creator's new change request:\n"""${request}"""`,
    "Read the request.",
  ].filter(Boolean).join("\n\n");
}

/* -------------------------------------------------------------------- edit */

/** The skills each section's editor loads (the stage that first wrote it). */
const SECTION_SKILLS: Record<string, PromptStage> = {
  skeleton: "skeleton", narrative: "narrative", encounters: "encounters", tables: "tables",
  briefOpen: "brief_open", sandbox: "sandbox", crafting: "crafting", missions: "missions", streets: "streets", wild: "wild",
};

/**
 * The editor of one section. `section` is the authoring stage ("skeleton", "narrative",
 * "encounters", "tables", or an open-world section); a "text" editor may change wording
 * and names but nothing that changes how the game plays, a "look" editor look tags only.
 */
export function reviseSystem(view: View, open: boolean, section: string, mode: "free" | "text" | "look"): string {
  const job = mode === "text"
    ? `- This request changes words only. Change names and player-facing text (names, titles, descriptions, dialogue lines, intro, goal, win and lose text). Never change ids, numbers, tiers, kinds, positions, references, conditions or actions, never add or remove entries, and leave "remove" empty.`
    : mode === "look"
    ? `- This request changes how things look. Change only look tags (the words that describe how a character or thing looks). Never change anything else, never add or remove entries, and leave "remove" empty.`
    : `- Change, add or remove entries as the request needs, and nothing else. A new entry has a new lower_snake_case id that no existing entry uses; every reference uses an id from the game summary or one you add. To remove an entry, put its id in "remove" and do not return it.`;
  // Editors that may change only words or look tags never choose vocabulary: they go without its listing (most of the prompt).
  const vocab = mode === "free" ? `\n\n${vocabText(view, ["all"], open)}` : "";
  return `${HOUSE}${vocab}

# Your job: revise a finished game
The game is already made and playable. Its creator asked for one change. You receive the design brief, a summary of the whole game, the creator's request (and earlier changes they made, which must stay done), and the current entries of the part of the game you edit.
- Return only the entries you change or add, each complete with every field. Everything you leave out stays exactly as it is, so leave out every entry the request does not touch.
- A field that is a single value (not a list) is always returned: return its current value unless the request changes it. A list of plain lines (such as intro lines) is returned whole when you change it, or empty when you do not.
${job}
- Keep the game the same game: its names, story, places and style stay as they are unless the request asks to change them. Keep every id you return exactly as it is.
- When a change touches something written elsewhere (a renamed person is named in dialogue), change it here only if it is in your part; other parts are edited separately.
- Player-facing text follows the skills below: plain, specific, short, telling the player what to do, using the game's own names.
- Tiers are 1 to 5; never write raw numbers for health, damage or speed.

${stageSkills(SECTION_SKILLS[section] ?? "repair", open)}`;
}

export function reviseUser(o: { briefJson: string; digest: string; request: string; earlier: string[]; part: string; currentJson: string }): string {
  return [
    `Design brief:\n${o.briefJson}`,
    `The whole game (ids and essentials):\n${o.digest}`,
    o.earlier.length ? `Changes the creator already made (keep them done):\n${o.earlier.map((e) => `- ${e}`).join("\n")}` : "",
    `The creator's change request:\n"""${o.request}"""`,
    `Current entries of the part you edit (${o.part}):\n${o.currentJson}`,
    `Return only what you change or add, and the ids to remove.`,
  ].filter(Boolean).join("\n\n");
}
