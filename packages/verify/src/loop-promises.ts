/**
 * Text that promises a loop the engine does not run (round C, Fox Fold):
 * - `run`: a different, new or random chain of rooms (layout, world) on each run or after a fall. Every run of a
 *   game is the same world: the browser builds it from (spec, seed). "Dying starts a fresh run" is true and passes.
 * - `draft`: an upgrade choice after every room, fight, wave or floor when the draft of three opens only on a
 *   level-up (progression.xp). A game whose rule offers the draft after a boss (`offer_upgrade` on
 *   `boss_defeated`) keeps "after each boss" promises.
 * Pure string work; the pipeline's text pass rewrites what these find (text/templates.ts).
 */
import { splitSentences, type GameSpec } from "@gen/spec";

/** Rooms, a layout or a world that differ between runs. */
const DIFFERS = /\b(different|new|random(?:i[sz]ed)?|changing|shuffled|reshuffled|unique|fresh)\s+(?:\w+\s+){0,2}?(chain of rooms|rooms?|layouts?|maps?|chains?|dungeons?|worlds?|floors?|paths?|mazes?)\b|\b(rooms?|layouts?|maps?|floors?)\s+(?:\w+\s+)?(change|changes|shuffle|shuffles|rearrange|rearranges|are never the same|is never the same)\b|\bnever the same (rooms?|layout|map|run)\b/i;
/** ...tied to a run, a fall or "every time". */
const RUN_CONTEXT = /\b(runs?|fall|falls|fell|die|dies|dying|death|every time|each time|again|restart|retry)\b/i;

/** Sentences that promise the rooms change between runs. */
export function runPromiseSentences(text: string): string[] {
  return splitSentences(text).filter((s) => DIFFERS.test(s) && RUN_CONTEXT.test(s));
}

/** "after every room", "each cleared room lets you", "clear each room to pick" (rooms, fights, waves, floors, kills). */
const EVERY = /\b(after|with|for|on)\s+(each|every)\s+(cleared\s+|new\s+)?(rooms?|fights?|battles?|waves?|floors?|clears?|kills?|bosses|boss|wins?|victor(?:y|ies))\b|\b(each|every)\s+(cleared\s+)?(rooms?|fights?|battles?|waves?|floors?)\s+(lets|gives|grants|earns|unlocks|brings)\b|\bclear\s+(each|every)\s+(rooms?|fights?|waves?|floors?)\s+to\s+(pick|choose|get|earn|gain|unlock)\b/i;
const BOSSY = /\b(boss|bosses|wins?|victor(?:y|ies))\b/i;
const UPGRADE_WORDS = /\b(pick|choose|chooses|picks|upgrades?|power[- ]?ups?|boons?|perks?|cards?|stronger|refolds?)\b/i;

/** The noun the game's own upgrades share ("Fold" when most are "... Fold"), else "upgrade". */
export function upgradeNoun(spec: GameSpec): string {
  const lasts = spec.upgrades.map((u) => u.name.trim().split(/\s+/).pop() ?? "").filter((w) => /^[A-Z][a-z]+$/.test(w));
  const counts = new Map<string, number>();
  for (const w of lasts) counts.set(w, (counts.get(w) ?? 0) + 1);
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] * 2 >= spec.upgrades.length && spec.upgrades.length > 1 ? best[0] : "upgrade";
}

/** Whether a rule offers the draft after each boss (the pipeline's boss-rush repair). */
export const offersAfterBoss = (spec: GameSpec) => spec.rules.some((r) => r.on === "boss_defeated" && r.do.some((a) => (a.do as string) === "offer_upgrade"));

/**
 * Whether a rule offers the draft after every cleared room (`offer_upgrade` on `room_cleared`, compile/rooms.ts in
 * the pipeline; games played at SIM_ROOM_CLEARED or later, #221). Such a game keeps "after every room" promises.
 */
export const offersAfterRoom = (spec: GameSpec) => spec.rules.some((r) => (r.on as string) === "room_cleared" && !r.once && r.do.some((a) => (a.do as string) === "offer_upgrade"));

/** What a cleared room is: a room, its fight, a clear (and a floor, which a chain of rooms calls its rooms). Waves and kills are not rooms. */
const ROOMY = /\b(rooms?|fights?|battles?|floors?|clears?)\b/i;

/** Sentences that promise a draft after every room/fight when the draft opens only on a level-up. */
export function draftPromiseSentences(spec: GameSpec, text: string): string[] {
  if (!spec.progression.xp) return [];
  const noun = upgradeNoun(spec);
  const nounRe = new RegExp(`\\b${noun}s?\\b`, "i");
  const bossOk = offersAfterBoss(spec);
  const roomOk = offersAfterRoom(spec);
  return splitSentences(text).filter((s) => {
    const m = EVERY.exec(s);
    if (!m || !(UPGRADE_WORDS.test(s) || nounRe.test(s))) return false;
    return !(bossOk && BOSSY.test(m[0])) && !(roomOk && ROOMY.test(m[0]));
  });
}

/** A promise sentence said as what is true: the choice comes on each level-up. */
export function draftTruth(sentence: string): string {
  return sentence
    .replace(/\bclear\s+(each|every)\s+(rooms?|fights?|waves?|floors?)\s+to\s+(pick|choose|get|earn|gain|unlock)\b/i, (m) => `${/^C/.test(m) ? "Level" : "level"} up to ${m.split(/\s+/).pop()}`)
    .replace(/\b(each|every)\s+(cleared\s+)?(rooms?|fights?|battles?|waves?|floors?)\s+(lets|gives|grants|earns|unlocks|brings)\b/i, (m, e: string) => `${/^[A-Z]/.test(e) ? "Each" : "each"} level-up ${m.split(/\s+/).pop()}`)
    .replace(/\b(after|with|for|on)\s+(each|every)\s+(cleared\s+|new\s+)?(rooms?|fights?|battles?|waves?|floors?|clears?|kills?|bosses|boss|wins?|victor(?:y|ies))\b/i, "on each level-up");
}
