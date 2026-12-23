/**
 * Kinds of game the engine cannot make yet, found in the prompt without a model (issue #8).
 *
 * A tower defense prompt used to become an arena shooter without a word: intake mapped it onto
 * the nearest axes and the brief dropped what the vocabulary could not build. Now intake reads the
 * prompt against this short list first. On a hit the design sheet says so before anything is
 * spent: a notice (IntakeOutput.notice, stored as Job.notice and shown above the sheet's
 * questions) names what cannot be made and the closest game that can, the genre question comes
 * first and offers only the closest genres, and the run records the substitution as a note in the
 * job's report. The prompts of every other game are unchanged.
 */
import { axisById, vocabFor } from "@gen/design";
import { ABILITIES, type AbilityId, type OnboardingQuestion, type View } from "@gen/spec";
import type { AxisChoice } from "../authoring/axes";
import { clip } from "../util/text";

export interface Unsupported {
  /** What was asked for, in plain words ("tower defense"). */
  asked: string;
  /** What the engine has no way to build ("placing and upgrading towers along a path"). */
  missing: string;
  /** Closest genre ids the engine makes, best first. */
  closest: string[];
}

interface Kind extends Unsupported {
  re: RegExp;
}

const KINDS: Kind[] = [
  {
    asked: "tower defense", missing: "placing and upgrading towers along a path", closest: ["survivor_arena", "twin_stick_shooter"],
    re: /\btower[\s-]*defen[cs]e\b|\b(place|placing|build|building|upgrade|upgrading) (and upgrade |and build )?(defen[cs]e )?(towers|turrets)\b/,
  },
  {
    asked: "match-3 puzzles", missing: "a board of tiles to swap and match", closest: ["stealth_puzzle", "collectathon"],
    re: /\bmatch[\s-]?(3|three)\b|\b(swap|swapping|match|matching) (\w+ )?(gems|jewels|candies|tiles|blocks) (to|in rows|in a row)\b/,
  },
  {
    asked: "card games", missing: "cards, decks and hands to play", closest: ["roguelite_chambers", "boss_rush"],
    re: /\b(card (game|battler|battles?)|deck[\s-]?build(er|ing)?|trading cards?|collectible cards?|solitaire|poker|blackjack)\b/,
  },
  {
    asked: "rhythm games", missing: "playing in time to music", closest: ["action_platformer", "twin_stick_shooter"],
    re: /\brhythm (game|action|battles?|based|shooter|platformer)\b|\bdance (game|battles?|off)\b|\b(on|to) the beat\b/,
  },
  {
    asked: "racing games", missing: "a race track with laps and a starting grid", closest: ["city_sandbox", "action_platformer"],
    re: /\b(racing (game|sim|simulator|league)|kart rac\w*|race car game|formula (one|1)|drift(ing)? game|motorsport)\b/,
  },
  {
    asked: "strategy games", missing: "commanding units or armies", closest: ["survival_sandbox", "roguelite_chambers"],
    re: /\b(real[\s-]?time strategy|rts|turn[\s-]?based (strategy|tactics)|4x|grand strategy|strategy game|tactics game|command (an|your) army|chess)\b/,
  },
  {
    asked: "fighting games", missing: "one-on-one versus fights with combos", closest: ["boss_rush", "action_platformer"],
    re: /\b(fighting game|versus fighter|1v1|one[\s-]on[\s-]one (fights?|duels?|battles?))\b/,
  },
  {
    asked: "sports games", missing: "a sports match with teams and a score", closest: ["collectathon", "action_platformer"],
    re: /\b(football|soccer|basketball|tennis|golf|hockey|baseball|volleyball|cricket|rugby) (game|match|team|league|season)\b/,
  },
];

/** Words just before a match that make it not a request ("not a tower defense", "instead of a card game"). */
const DENIED = /\b(not|no|never|without|instead of|rather than|unlike|isn't|isnt)\b[^.,;]{0,12}$/;

/** The kind of game the prompt asks for that the engine cannot make, or null. */
export function unsupportedRequest(prompt: string): Unsupported | null {
  const p = prompt.toLowerCase();
  for (const k of KINDS) {
    const m = k.re.exec(p);
    if (!m || DENIED.test(p.slice(Math.max(0, m.index - 24), m.index))) continue;
    const genres = new Set(axisById("genre").options.map((o) => o.id));
    const closest = k.closest.filter((g) => genres.has(g));
    if (!closest.length) continue;
    return { asked: k.asked, missing: k.missing, closest };
  }
  return null;
}

const genreOption = (id: string) => axisById("genre").options.find((o) => o.id === id);

/** The sentence the design sheet leads with. */
export function unsupportedNotice(u: Unsupported, genre: string): string {
  const g = genreOption(genre);
  return `We can't make ${u.asked} yet: that takes ${u.missing}, which this engine does not have. The closest we can make is "${g?.label ?? genre}": ${(g?.desc ?? "").replace(/\.$/, "")}. Pick it below or change your idea.`;
}

/**
 * The intake result for an unsupported request: the genre guess moved to the closest genre, the notice
 * the design sheet leads with, and the genre question first, asking which of the closest games to make.
 */
export function applyUnsupported(u: Unsupported, choice: AxisChoice, questions: OnboardingQuestion[]): { choice: AxisChoice; notice: string; questions: OnboardingQuestion[] } {
  const genre = u.closest.includes(choice.genre) ? choice.genre : u.closest[0]!;
  const options = u.closest.map((id) => genreOption(id)).filter((o) => !!o).map((o) => ({ id: o!.id, label: o!.label, hint: o!.desc }));
  const old = questions.find((q) => q.id === "genre");
  const ask: OnboardingQuestion = {
    ...(old ?? { group: "Play" }),
    id: "genre", kind: "one", text: clip(`We can't make ${u.asked} yet. Which of these should we make instead?`, 140),
    options, default: genre, help: `That takes ${u.missing}, which this engine does not have yet.`,
  };
  delete ask.advanced;
  return {
    choice: { ...choice, genre },
    notice: clip(unsupportedNotice(u, genre), 400),
    questions: [ask, ...questions.filter((q) => q.id !== "genre")],
  };
}

/** The run's note in the job report, and the line the brief reads among the creator's choices. */
export function unsupportedNote(u: Unsupported, genre: string): string {
  return `the prompt asked for ${u.asked}, which this engine cannot make yet (no ${u.missing}); made the closest game the creator picked: ${genreOption(genre)?.label ?? genre}`;
}

/**
 * Kinds of game the engine makes only in part (#101). The game is still made as asked, with
 * no genre moved; the sheet leads with what the creator will and will not get, before anything
 * is spent (the same IntakeOutput.notice as above).
 */
const PARTIAL: { re: RegExp; notice: string }[] = [
  {
    re: /\b(mysteries|mystery|detectives?|whodunn?it|deduc(e|tion|tions)|murder mystery|interrogat(e|ion|ions)|inspector|sleuth|solve (the|a) (case|crime|theft|murder))\b/,
    notice: "A mystery is made as a story adventure. Questioning someone is talking to them and choosing what to say, and clues are items you find and show or hand over. There is no evidence board, and the ending is a win or a loss.",
  },
];

/** The notice for a request the engine makes only in part, or "" (#101). */
export function partialNotice(prompt: string): string {
  const p = prompt.toLowerCase();
  for (const k of PARTIAL) {
    const m = k.re.exec(p);
    if (m && !DENIED.test(p.slice(Math.max(0, m.index - 24), m.index))) return k.notice;
  }
  return "";
}

interface Move {
  name: string;
  word: string;
  direct?: RegExp;
  has?: AbilityId;
  closest: AbilityId[];
}

const MOVES: Move[] = [
  { name: "sprint", word: "sprint(?:ing)?", has: "sprint", closest: ["dash"] },
  { name: "slide", word: "slid(?:e|ing)", direct: /\b(?:power|knee|floor)[ -]slid(?:e|ing)\b|\bslid(?:e|ing) (?:under|beneath|below)\b/g, closest: ["dash"] },
  { name: "swing", word: "swing(?:ing)?", direct: /\bswing(?:ing)? (?:over|across|between) (?!(?:my|your|his|her|their)\b)|\bswing(?:ing)? (?:from|on) (?:a |the )?(?:ropes?|vines?|hooks?|branch(?:es)?|chains?)\b|\brope[ -]swing(?:s|ing)?\b/g, closest: ["glide", "double_jump", "vault"] },
  { name: "grappling hook", word: "grappl(?:e|ing)", direct: /\bgrappl(?:e|ing)[ -](?:hook|gun|line)\b/g, closest: ["glide", "double_jump", "climb"] },
  { name: "wall run", word: "wall[ -]?run(?:ning)?", direct: /\bwall[ -]?run(?:s|ning)?\b/g, closest: ["wall_jump"] },
];

const MOVE_NAMES: Partial<Record<AbilityId, string>> = { dash: "a dash", glide: "a glide", double_jump: "a double jump", wall_jump: "a wall jump", vault: "a leap over small gaps", climb: "climbing ladders and riding zip lines" };

const MOVE_WORD = `(?:${MOVES.map((m) => m.word).join("|")}|run(?:ning)?|(?:wall|double)[ -]?jump(?:s|ing)?|jump(?:s|ing)?|(?:air |mid-air )?dash(?:es|ing)?|glid(?:e|ing)|climb(?:ing)?|roll(?:ing)?|vault(?:ing)?)`;
const JOIN = "(?:,? (?:and|or|then) |, ?)";
const ENDS = "(?=\\s*(?:$|[.,;:!?]|(?:and|or|then|over|across|under|between|through|past|along|to)\\b))";
const DENIED_MOVES = new RegExp(`(?:\\b(?:not|no|never|without|instead of|rather than|don't|can't|cannot)(?: (?:any|a|the))?) (?:${MOVE_WORD}${JOIN})*$`);

function asksForMove(p: string, m: Move): boolean {
  const listed = new RegExp(`\\b${MOVE_WORD}${JOIN}(${m.word})${ENDS}|\\b(${m.word})${JOIN}(?=${MOVE_WORD}${ENDS})`, "g");
  return [listed, ...(m.direct ? [m.direct] : [])].some((re) =>
    [...p.matchAll(re)].some((hit) => !DENIED_MOVES.test(p.slice(0, hit.index)) && !DENIED_MOVES.test(p.slice(0, hit.index + (hit[1] ? hit[0].lastIndexOf(hit[1]) : 0)))));
}

export function missingMoves(prompt: string, view: View, open = false): { name: string; closest: string[] }[] {
  const p = prompt.toLowerCase().replace(/\s+/g, " ");
  const engine = new Set<string>(vocabFor(ABILITIES, view, open));
  return MOVES.filter((m) => !(m.has && engine.has(m.has)) && asksForMove(p, m)).map((m) => ({ name: m.name, closest: m.closest.filter((a) => engine.has(a)).map((a) => MOVE_NAMES[a]!) }));
}

const listWords = (xs: string[], last = "and") => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${last} ${xs[xs.length - 1]}`);

export function movesNotice(prompt: string, view: View, open = false): string {
  const missing = missingMoves(prompt, view, open);
  if (!missing.length) return "";
  const groups = new Map<string, string[]>();
  for (const m of missing) {
    const use = listWords(m.closest, "or");
    groups.set(use, [...(groups.get(use) ?? []), m.name]);
  }
  const lines = [...groups].map(([use, names]) => (use ? `The closest to ${listWords(names)} is ${use}.` : `Nothing it has comes close to ${listWords(names)}.`));
  const where = open ? "an open world" : view === "side" ? "a game seen from the side" : "a game seen from above";
  return `This engine does not have every move you asked for. Missing in ${where}: ${listWords(missing.map((m) => m.name))}. ${lines.join(" ")}`;
}

export function movesPreference(prompt: string, view: View, open = false): string {
  const missing = missingMoves(prompt, view, open).map((m) => m.name);
  return missing.length ? `The prompt asks for moves this engine does not have: ${listWords(missing)}. The player never gets them. Where another ability takes their place, call it by its own name, and never use the word for a missing move in the plan or in the game's text.` : "";
}
