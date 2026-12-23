import { splitSentences, type GameSpec } from "@gen/spec";

const DIFFERS = /\b(different|new|random(?:i[sz]ed)?|changing|shuffled|reshuffled|unique|fresh)\s+(?:\w+\s+){0,2}?(chain of rooms|rooms?|layouts?|maps?|chains?|dungeons?|worlds?|floors?|paths?|mazes?)\b|\b(rooms?|layouts?|maps?|floors?)\s+(?:\w+\s+)?(change|changes|shuffle|shuffles|rearrange|rearranges|are never the same|is never the same)\b|\bnever the same (rooms?|layout|map|run)\b/i;
const RUN_CONTEXT = /\b(runs?|fall|falls|fell|die|dies|dying|death|every time|each time|again|restart|retry)\b/i;

export function runPromiseSentences(text: string): string[] {
  return splitSentences(text).filter((s) => DIFFERS.test(s) && RUN_CONTEXT.test(s));
}

const EVERY = /\b(after|with|for|on)\s+(each|every)\s+(cleared\s+|new\s+)?(rooms?|fights?|battles?|waves?|floors?|clears?|kills?|bosses|boss|wins?|victor(?:y|ies))\b|\b(each|every)\s+(cleared\s+)?(rooms?|fights?|battles?|waves?|floors?)\s+(lets|gives|grants|earns|unlocks|brings)\b|\bclear\s+(each|every)\s+(rooms?|fights?|waves?|floors?)\s+to\s+(pick|choose|get|earn|gain|unlock)\b/i;
const BOSSY = /\b(boss|bosses|wins?|victor(?:y|ies))\b/i;
const UPGRADE_WORDS = /\b(pick|choose|chooses|picks|upgrades?|power[- ]?ups?|boons?|perks?|cards?|stronger|refolds?)\b/i;

export function upgradeNoun(spec: GameSpec): string {
  const lasts = spec.upgrades.map((u) => u.name.trim().split(/\s+/).pop() ?? "").filter((w) => /^[A-Z][a-z]+$/.test(w));
  const counts = new Map<string, number>();
  for (const w of lasts) counts.set(w, (counts.get(w) ?? 0) + 1);
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] * 2 >= spec.upgrades.length && spec.upgrades.length > 1 ? best[0] : "upgrade";
}

export const offersAfterBoss = (spec: GameSpec) => spec.rules.some((r) => r.on === "boss_defeated" && r.do.some((a) => (a.do as string) === "offer_upgrade"));

export const offersAfterRoom = (spec: GameSpec) => spec.rules.some((r) => (r.on as string) === "room_cleared" && !r.once && r.do.some((a) => (a.do as string) === "offer_upgrade"));

const ROOMY = /\b(rooms?|fights?|battles?|floors?|clears?)\b/i;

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

export function draftTruth(sentence: string): string {
  return sentence
    .replace(/\bclear\s+(each|every)\s+(rooms?|fights?|waves?|floors?)\s+to\s+(pick|choose|get|earn|gain|unlock)\b/i, (m) => `${/^C/.test(m) ? "Level" : "level"} up to ${m.split(/\s+/).pop()}`)
    .replace(/\b(each|every)\s+(cleared\s+)?(rooms?|fights?|battles?|waves?|floors?)\s+(lets|gives|grants|earns|unlocks|brings)\b/i, (m, e: string) => `${/^[A-Z]/.test(e) ? "Each" : "each"} level-up ${m.split(/\s+/).pop()}`)
    .replace(/\b(after|with|for|on)\s+(each|every)\s+(cleared\s+|new\s+)?(rooms?|fights?|battles?|waves?|floors?|clears?|kills?|bosses|boss|wins?|victor(?:y|ies))\b/i, "on each level-up");
}
