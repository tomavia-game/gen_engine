/**
 * Prompts of a revision (revise/, docs/feedback/streams/e-revise.md): the triage call
 * that reads a creator's change request against the game, and the edit calls that
 * rewrite only the sections the request touches. New text only: no prompt of the build
 * changes, so the default path's recorded prompts (elements/identity.test.ts) stay as
 * they are. Each `system` is byte-stable per section and view, so it caches.
 */
import { MUSIC_MOODS, SFX_KITS, TREATMENTS, UI_THEMES, type View } from "@gen/spec";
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
- "supported" is false only when the request needs something the engine does not have: a different kind of game (a racing game, a card game, a strategy game), multiplayer or online play, a new camera or view, physics puzzles, voice acting or recorded speech, real-world brands or people, a mechanic that none of the areas above can express, or something the message's list of what this engine cannot make for this game rules out. Be generous: anything the areas can express is supported, even when it is a large change.
- When "supported" is false, "reason" says in one plain sentence to the creator why it cannot be done, and "suggestions" gives one to three short changes they could ask for instead, in their own kind of words ("Make the final boss easier", "Add a shop in the first village"). When it is supported, "reason" is "" and "suggestions" is [].
- "rename" is true when the request renames a character, place, item, enemy, quest, mission or the game itself. "renames" lists each one: "from" is the current name exactly as the summary writes it, "to" the new name. "renameOnly" is true only when the request asks for nothing but those renames.
- "concerns" lists the ids (from the summary) of every thing the request is about: a character it names or describes ("the shopkeeper"), a boss, an enemy, an item, a place, a quest or mission. Empty when the request is about the whole game.
- "adds" is true when the request adds something the game does not have yet.
- "balance" lists one operation per thing the request wants easier or harder: target "game" (the whole game; ref ""), "boss", "enemy" or "region" with ref set to its id from the game summary; direction easier or harder; amount a_little (the default) or a_lot (only when the request says much, far, a lot or similar). Empty when the request is not about difficulty.
- A request about how fast enemies move ("slower", "faster", "too fast") is a balance operation with aspect "speed": slower is direction easier, faster is harder. A request only about how hard they hit ("hit harder") has aspect "power". Every other difficulty request has aspect "strength". A faction's fighters ("the gang's gunmen", "the police") are one operation with target "faction" and the faction's id.
- A request that turns a world setting from the game's list of world settings (longer nights, colder, hungrier, stricter police) is a "dials" entry and areas includes "balance"; such a request is a difficulty change and touches no other area. A setting the list does not have (how quickly guards notice you, how long the police search) goes in "missing" in plain words, the rest of the request is still read, and it is never a reason to mark the request unsupported.
- When the request is only about difficulty, areas is exactly ["balance"]. When it also adds or changes things (a new enemy that is tougher), list those areas too.
- "parts" splits the request into its separate asks (at most six), each with "ask" (that part in the creator's own words, short), "kind" (text: words or names; look; difficulty; add; remove; move: a thing to another place or time; rule: how the game plays, is won or lost; other) and "ref" (the id from the summary of the thing it is about, or "").
- Never write numbers for health, damage or speed: directions and amounts only.`;

/* ------------------------------------------------------------------- check */

export const CHECK_SYSTEM = `You check whether an edit to a small game made what its creator asked for. You are given the request, its parts, the change list the creator will read, and facts about what differs in the game, thing by thing. Those facts are all you know about the game.
For each part, answer:
- done: the facts show this part was made.
- partly: the facts show some of it was made and some not.
- not_done: the facts show nothing that makes this part. When the facts show nothing for a part, answer not_done. New lines of text that say a thing happens are not the thing happening: judge by what changed in the game, not by what its text says.
For partly and not_done, "reason" says in plain words what was not made, using only names and facts given here (at most 120 characters), such as "the Stag still waits on Stag Hill after the waves". Never invent a place, a thing or a number.`;

export function checkUser(request: string, parts: string[], listed: string[], facts: string[]): string {
  return [
    `The creator's request:\n"""${request}"""`,
    `Its parts:\n${parts.map((p, i) => `${i + 1}. ${p}`).join("\n")}`,
    `The change list as built:\n${listed.length ? listed.map((l) => `- ${l}`).join("\n") : "- (nothing)"}`,
    `What differs in the game, thing by thing:\n${facts.length ? facts.map((l) => `- ${l}`).join("\n") : "- (nothing)"}`,
    "Give one verdict per part, by its number.",
  ].join("\n\n");
}

export function triageUser(request: string, digest: string, earlier: string[], cannot: readonly string[] = []): string {
  return [
    `The game as it is now (ids and essentials):\n${digest}`,
    // revise/capabilities.ts: what the engine cannot make, true of this game.
    cannot.length ? `What this engine cannot make for this game:\n${cannot.map((c) => `- ${c}`).join("\n")}` : "",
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

export function reviseUser(o: { briefJson: string; digest: string; request: string; earlier: string[]; part: string; currentJson: string; others?: string; feedback?: string }): string {
  return [
    `Design brief:\n${o.briefJson}`,
    `The whole game (ids and essentials):\n${o.digest}`,
    o.earlier.length ? `Changes the creator already made (keep them done):\n${o.earlier.map((e) => `- ${e}`).join("\n")}` : "",
    `The creator's change request:\n"""${o.request}"""`,
    // The second attempt of a change the playtest could not finish (revise/again.ts); absent on a first attempt.
    o.feedback ?? "",
    o.others ? `Other entries of this part, which the request does not concern and which stay as they are (id and name only; refer to them by id, never return them):\n${o.others}` : "",
    `Current entries of the part you edit (${o.part}):\n${o.currentJson}`,
    `Return only what you change or add, and the ids to remove.`,
  ].filter(Boolean).join("\n\n");
}

/* ------------------------------------------------- direct text and look edits */

/**
 * The text editor of a revision that changes words only (revise/direct.ts): it sees the
 * lines the request concerns, each under its stable key, and returns rewrites by key and
 * renames. Byte-stable, so it caches.
 */
export function reviseTextSystem(): string {
  return `${HOUSE}

# Your job: reword a finished game
The game is already made and playable. Its creator asked for a change to its words. You receive the request (and earlier changes they made, which must stay done), the names of the game's characters, places and things, and the lines you may rewrite, each as: key | longest length | current text.
- Return in "rewrites" only the lines the request changes, each with its key exactly as given and the whole new line. Leave out every line the request does not touch: everything you leave out stays exactly as it is.
- Keep each line within its longest length. A line that tells the player what to do keeps telling them that, with the same target and place.
- Only rename a character, place or thing when the request asks for it: put it in "renames" with the current name exactly as listed and the new name. Renames are applied everywhere in code, so do not rewrite lines only to change a name.
- Never change what the game does: who gives which quest, what a step asks, what an item does. Only words.

${stageSkills("text_repair", false)}`;
}

export function reviseTextUser(o: { request: string; earlier: string[]; names: string; lines: string }): string {
  return [
    o.earlier.length ? `Changes the creator already made (keep them done):\n${o.earlier.map((e) => `- ${e}`).join("\n")}` : "",
    `The creator's change request:\n"""${o.request}"""`,
    `Names in the game (id: name):\n${o.names}`,
    `Lines you may rewrite (key | longest length | current text):\n${o.lines}`,
    "Return only the lines you change, and any renames the request asks for.",
  ].filter(Boolean).join("\n\n");
}

const vocabLines = (t: Record<string, { desc: string; enabled?: boolean }>) => Object.entries(t).filter(([, e]) => e.enabled !== false).map(([k, e]) => `- ${k}: ${e.desc}`).join("\n");

/** The look editor of a revision: art treatment, interface theme, sounds, music moods, region palettes and look tags. */
export function reviseLookSystem(palettes: string): string {
  return `${HOUSE}

# Your job: change how a finished game looks and sounds
The game is already made. Its creator asked for a change to how it looks or sounds. You receive the request and the game's current look: its art treatment, interface theme, sound kit, health display, music moods, each region's palette and the look tags of its characters and things (the words that describe how each looks; the hero is "player").
- Return "" for every single setting you do not change, and only the regions and things whose look you change.
- Look tags are short concrete words: colour, body, clothing, one detail. Keep what the request does not change about a thing.
- Use only the ids listed below.

Art treatments:
${vocabLines(TREATMENTS)}

Interface themes:
${vocabLines(UI_THEMES)}

Sound kits:
${vocabLines(SFX_KITS)}

Music moods:
${vocabLines(MUSIC_MOODS)}

Palettes:
${palettes}`;
}

export function reviseLookUser(o: { request: string; earlier: string[]; current: string }): string {
  return [
    o.earlier.length ? `Changes the creator already made (keep them done):\n${o.earlier.map((e) => `- ${e}`).join("\n")}` : "",
    `The creator's change request:\n"""${o.request}"""`,
    `The game's look now:\n${o.current}`,
    "Return only what you change.",
  ].filter(Boolean).join("\n\n");
}
