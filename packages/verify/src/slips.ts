import { bossIsPerson, maskTextNames, plural, splitSentences, type GameSpec } from "@gen/spec";
import { askedCounts } from "./promises";
import { startsWithVerb } from "./text";
import type { KindedText } from "./text-style";

type Spec = GameSpec;

const NUMBERS = "two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
export const NUMBER = `\\d{1,3}|${NUMBERS.join("|")}|a dozen`;
export const valueOf = (word: string) => (/^\d+$/.test(word) ? Number(word) : /dozen/i.test(word) ? 12 : NUMBERS.indexOf(word.toLowerCase()) + 2);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const looksPlural = (name: string): boolean => /[^aiosu]s$/i.test(name.trim());
export const several = (name: string, siblings: readonly string[] = []): string => (looksPlural(name) ? name : plural(name, siblings));

export interface WrongCount { path: string; text: string; said: string; asked: number }

export function wrongCounts(spec: Spec): WrongCount[] {
  const out: WrongCount[] = [];
  const plurals = [...spec.items, ...spec.enemies].map((x) => x.name).filter(looksPlural);
  const article = plurals.length ? new RegExp(`\\b(an? )(?:${plurals.map(escape).join("|")})\\b`) : null;
  const check = (path: string, text: string, asked: number, re: RegExp) => {
    const m = re.exec(text);
    if (m && valueOf(m[1]!) !== asked) out.push({ path, text, said: m[1]!, asked });
    else if (article?.test(text)) out.push({ path, text, said: article.exec(text)![1]!.trim(), asked });
  };
  const collectible = spec.open?.explore?.collectible ?? "";
  const nameOf = (id: string) => [...spec.items, ...spec.enemies].find((x) => x.id === (id === "collectible" ? collectible : id))?.name ?? "";
  const things = (name: string) => new RegExp(`\\b(${NUMBER}) (?:[\\w'’-]+ ){0,2}${escape(name.split(" ").pop()!.replace(/s$/, ""))}(?:e?s)?\\b`, "i");
  spec.quests.forEach((q, qi) => {
    q.stages.forEach((s, si) => check(`quests[${qi}].stages[${si}].text`, s.text, Math.max(1, s.objective.n), new RegExp(`^[A-Za-z]+ (${NUMBER}) `)));
    const counted = [...new Map(q.stages.flatMap((s) => (nameOf(s.objective.ref) ? [[s.objective.ref, Math.max(1, s.objective.n)] as const] : []))).entries()];
    const last = (ref: string) => nameOf(ref).split(" ").pop()!.toLowerCase().replace(/s$/, "");
    const alone = counted.filter(([ref]) => counted.filter(([other]) => last(other) === last(ref)).length === 1);
    for (const [ref, asked] of alone.filter(([, n]) => n > 1)) for (const [path, text] of [[`quests[${qi}].title`, q.title], [`quests[${qi}].desc`, q.desc]] as const) check(path, text, asked, things(nameOf(ref)));
  });
  spec.items.forEach((it, i) => {
    const asked = [...askedCounts(spec, it.id), ...(it.id === collectible ? spec.quests.flatMap((q) => q.stages.filter((s) => s.objective.type === "discover" && s.objective.ref === "collectible").map((s) => Math.max(1, s.objective.n))) : [])];
    if (new Set(asked).size !== 1 || !it.desc) return;
    const own = new RegExp(`(?:^|[.!?] |all )(${NUMBER})(?: of them| more)?(?: (?:are|were|remain|left|lie|went)\\b| ${escape(it.name)})`, "i");
    const set = new RegExp(`\\bset of (${NUMBER})\\b`, "i");
    check(`items[${i}].desc`, it.desc, asked[0]!, set.test(it.desc) ? set : own);
  });
  return out;
}

export function shieldHolder(spec: Spec, boss: string, phase: number): string {
  const attack = spec.bosses.find((b) => b.id === boss)?.phases[phase - 1]?.attacks.find((a) => a.pattern === "shield_phase");
  return attack ? spec.enemies.find((e) => e.id === attack.minion)?.name ?? "glowing pylon" : "";
}

const HABIT_OF_FOE = /\b(?:charges?|swings?|dives?|blocks?|covers? (?:its|his|her|their)|aims?|(?:swing|move|turn|aim|walk|hit)s? slowly|straight lines?|(?:get|go|stay|hit \w+) (?:from )?(?:behind|around)|red line|explodes?|spits?|reloads?|(?:before|after) (?:it|he|she|they) (?:fires?|shoots?|swings?|hits?|jumps?|lands?))\b/i;
const formsOf = (name: string) => [name, several(name), name.split(" ").pop()!, several(name.split(" ").pop()!)].filter((n) => n.length > 3).map((n) => n.toLowerCase());

export function tipShares(spec: Spec, line: string): boolean {
  const foes = spec.enemies.flatMap((e) => formsOf(e.name));
  const parts = splitSentences(line);
  const isTip = parts.map((s) => HABIT_OF_FOE.test(s) && foes.some((f) => new RegExp(`\\b${escape(f)}\\b`, "i").test(s)));
  return isTip.indexOf(true) > 0 || (isTip[0] === true && parts.length > 2);
}

export function vaguePhaseBanners(spec: Spec): { path: string; text: string }[] {
  return spec.rules.flatMap((r, ri) => (r.on === "boss_phase" && !r.if.length ? r.do.flatMap((a, ai) => (a.do === "banner" && a.text.trim() && !saysWhatToDo(a.text) ? [{ path: `rules[${ri}].do[${ai}].text`, text: a.text }] : [])) : []));
}

const SUMMONS = /\b(?:come|meet|get|go|ride|head|drive|hurry|walk|run|bring|take|buy|find|follow|keep)\b/i;

export function callsToStep(spec: Spec, calls: readonly KindedText[]): KindedText[] {
  const places = spec.regions.flatMap((r) => [r.name, ...r.landmarks.map((l) => l.name)]).map((n) => n.replace(/^the /i, ""));
  return calls.filter((l) => splitSentences(l.text).some((s) => SUMMONS.test(s) && !/\bnot\b|n['’]t\b/i.test(s) && places.some((p) => s.includes(p))));
}

const FIGHT_VERB = /^(?:dodge|break|smash|hit|strike|shoot|burn|stay|keep|get|jump|duck|run|hide|watch|move|stand|wait|knock|cut|grab|throw|aim|step|roll|climb|light|don['’]t|do not)\b/i;
const saysWhatToDo = (text: string) => FIGHT_VERB.test(text.trim()) || startsWithVerb(text, true);

const TITLED = /^(?:the|sir|dame|old|captain|sheriff|doctor|dr\.?|mr\.?|mrs\.?|ms\.?|lady|lord|saint|big|little|young)$/i;
const ORDINARY = new Set(["will", "may", "hope", "mark", "grace", "faith", "rich", "courier", "knight"]);

export function playerNames(spec: Spec): string[] {
  const full = spec.player.name.trim();
  const others = new Set([...spec.npcs, ...spec.bosses, ...spec.regions, ...spec.regions.flatMap((r) => r.landmarks)].flatMap((x) => x.name.split(/\s+/)));
  const parts = full.split(/\s+/).filter((w) => w.length > 2 && /^[A-Z]/.test(w) && !TITLED.test(w) && !others.has(w) && !ORDINARY.has(w.toLowerCase()));
  return [...new Set([full, ...parts])].filter(Boolean).sort((a, b) => b.length - a.length);
}

export function overnamed(spec: Spec, lines: readonly KindedText[]): KindedText[] {
  const names = playerNames(spec);
  const says = new RegExp(`\\b(?:${names.map(escape).join("|")})\\b`);
  const foes = new Set(spec.bosses.filter((b) => bossIsPerson(b, spec.npcs)).map((b) => b.name));
  const seats = new Set<string>();
  const people = new Set<string>();
  return lines.filter((l) => {
    if (!l.spoken || l.kind === "choice" || !says.test(l.text.replace(/’/g, "'"))) return false;
    const seat = l.kind === "boss" || foes.has(l.speaker ?? "") ? "opponent" : l.kind === "dialogue" ? "meeting" : "alarm";
    if (seats.has(seat) || people.has(l.speaker ?? "")) return true;
    seats.add(seat);
    people.add(l.speaker ?? "");
    return false;
  });
}

export const hasPlayerName = (spec: Spec, text: string): boolean => maskTextNames(text, playerNames(spec)) !== text;

const LITTLE = new Set("the and her his its their with for from that this then into onto over again is are was were has have had not you your they them she him who out off all one own been will".split(" "));
const stems = (text: string) => new Set((text.replace(/[’‘]/g, "'").toLowerCase().match(/[a-z']{3,}/g) ?? []).map((w) => w.replace(/'s$/, "").replace(/(?:ing|ed|es|s)$/, "")).filter((w) => !LITTLE.has(w)));
const SAME_SENTENCE = 0.5;

export function sameSentence(a: string, b: string): boolean {
  const [x, y] = [stems(a), stems(b)];
  const both = [...x].filter((w) => y.has(w)).length;
  return both >= 3 && both / Math.min(x.size, y.size) >= SAME_SENTENCE;
}
