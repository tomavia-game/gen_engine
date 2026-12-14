/**
 * Dials a revision can turn (docs/feedback/streams/e-revise.md, "Dials a revision can turn"): a
 * request that only turns a setting the spec holds as a tier is a direct edit, like "make the boss
 * easier" (the round's lead's ruling). Two kinds:
 *
 * - World dials: one tier of `spec.open` each (the length of a day, night danger, hunger and cold
 *   drain, how quickly crimes raise the wanted level, what falling costs). A dial set to 0 is a
 *   system the game does not have (no hunger at all), and turning it on is not a dial: the request
 *   is told the game has no setting for it.
 * - A faction's fighters: the tiers of the enemies that belong to it ("the gang's gunmen hit harder"
 *   is the power tier of the gang's members).
 *
 * What people ask for that no tier holds (how quickly guards notice you, how long the police search)
 * is named back in plain words (`missing`), never faked with another tier and never a reason to
 * rebuild the game. Tiers and directions only: no number is read from or written for a model.
 */
import type { GameSpec } from "@gen/spec";
import type { BalanceOp } from "./balance";

export const WORLD_DIALS = ["day_length", "night_danger", "hunger", "cold", "police", "death_cost"] as const;
export type WorldDial = (typeof WORLD_DIALS)[number];

interface DialDef {
  /** The spec path, for the docs and the guard (confine.ts BALANCE_LEAF). */
  path: string;
  /** The tier now, or undefined when this game has no such setting (not an open world, or the system is off). */
  get(s: GameSpec): number | undefined;
  set(s: GameSpec, v: number): void;
  min: number;
  /** What it sets, in a few plain words ("This game has no setting for <plain>."). */
  plain: string;
  /** The change-list line when the tier went up, and down. */
  up: string;
  down: string;
  /** The words of a request that turn it, within one clause. */
  words: RegExp;
  /** Words of the same clause that turn it down; otherwise it goes up. */
  downWords: RegExp;
}

const open = (s: GameSpec) => s.open;

export const DIALS: Record<WorldDial, DialDef> = {
  day_length: {
    path: "open.clock.dayLength", min: 1,
    get: (s) => open(s)?.clock.dayLength,
    set: (s, v) => void (s.open!.clock.dayLength = v),
    plain: "how long days and nights are",
    up: "Days and nights are longer now.", down: "Days and nights are shorter now.",
    words: /\b(days?|nights?)\b[^,;.]*?\b(longer|shorter)\b|\b(longer|shorter) (days?|nights?)\b/i,
    downWords: /\bshorter\b/i,
  },
  night_danger: {
    path: "open.clock.nights", min: 1,
    get: (s) => (open(s) && open(s)!.clock.nights > 0 ? open(s)!.clock.nights : undefined),
    set: (s, v) => void (s.open!.clock.nights = v),
    plain: "how dangerous nights are",
    up: "Nights are more dangerous now.", down: "Nights are less dangerous now.",
    words: /\b(nights?|night ?time|after dark)\b[^,;.]*?\b(dangerous|deadly|scar(y|ier)|safer|calmer|harder|easier|tougher)\b|\b(more|less|fewer) (monsters|enemies|danger) (at night|after dark)\b/i,
    downWords: /\b(less|fewer|safer|calmer|easier)\b/i,
  },
  hunger: {
    path: "open.needs.hunger", min: 1,
    get: (s) => (open(s)?.needs?.hunger ? open(s)!.needs!.hunger : undefined),
    set: (s, v) => void (s.open!.needs!.hunger = v),
    plain: "how quickly you get hungry",
    up: "You get hungry faster now.", down: "You get hungry more slowly now.",
    words: /\b(hunger|hungry|hungrier|starv\w*)\b/i,
    downWords: /\b(less|slower|slowly|not so|gentler|easier|fewer)\b/i,
  },
  cold: {
    path: "open.needs.warmth", min: 1,
    get: (s) => (open(s)?.needs?.warmth ? open(s)!.needs!.warmth : undefined),
    set: (s, v) => void (s.open!.needs!.warmth = v),
    plain: "how hard the cold hits",
    up: "The cold drains you faster now.", down: "The cold drains you more slowly now.",
    words: /\b(cold|colder|freez\w*|warmth|warmer|chill\w*)\b/i,
    downWords: /\b(warmer|less|milder|not so|slower|gentler|easier)\b/i,
  },
  police: {
    path: "open.wanted.heat", min: 1,
    get: (s) => (open(s)?.wanted.faction ? open(s)!.wanted.heat : undefined),
    set: (s, v) => void (s.open!.wanted.heat = v),
    plain: "how strict the police are",
    up: "Crimes raise your wanted level faster now.", down: "Crimes raise your wanted level more slowly now.",
    words: /\bwanted (level|stars?)\b|\b(police|cops|the law)\b[^,;.]*?\b(strict(er)?|harsh(er)?|lenient|forgiving|relaxed)\b/i,
    downWords: /\b(slower|slowly|less|lenient|forgiving|relaxed|easier|fewer)\b/i,
  },
  death_cost: {
    path: "open.deathCost", min: 0,
    get: (s) => open(s)?.deathCost,
    set: (s, v) => void (s.open!.deathCost = v),
    plain: "what falling costs you",
    up: "Falling costs you more money now.", down: "Falling costs you less money now.",
    words: /\bdeath (penalty|cost)\b|\b(lose|losing|cost|costs)\b[^,;.]*?\b(money|cash)\b[^,;.]*?\b(die|dying|death|fall|falling)\b/i,
    downWords: /\b(less|lower|smaller|nothing|easier)\b/i,
  },
};

/** What people ask for that no tier of the spec holds: never turned, always named back. */
const NO_DIAL: { plain: string; words: RegExp }[] = [
  {
    plain: "how quickly enemies notice you",
    words: /\b(?:(?:quick|fast|slow|soon)(?:er)?\s+to\s+)?(?:notice|spot|detect)(?:s|ed|ing)?\b(?:\s+(?:me|you|the player))?(?:\s+(?:quicker|faster|sooner|slower|more quickly|less quickly))?|\b(?:perception|alertness)\b/gi,
  },
  {
    plain: "how long the police search for you",
    words: /\bsearch(?:es|ing)?\b(?:\s+for\s+(?:me|you))?\s+(?:for\s+)?(?:longer|shorter|less|more)\b|\b(?:longer|shorter)\s+search(?:es)?\b|\bgive up\s+(?:sooner|later|faster|slower)\b|\bkeep (?:searching|looking|hunting)\b/gi,
  },
];

/** The words for a law faction's people, and a gang's. */
const KIND_WORDS: Record<string, RegExp> = {
  law: /\b(police|cops?|guards?|security|patrols?|officers?|the law)\b/i,
  gang: /\b(gangs?|gangsters?|gunmen|thugs|mobsters?|hoods)\b/i,
};

const POWER_WORDS = /\bhit(s|ting)?\s+(harder|softer|less hard|hard)\b|\b(more|less) damage\b|\bhurt (more|less)\b/i;
const SPEED_WORDS = /\b(slower|faster|slow(s|ed)? down|speed(s|ed)? up|quicker|less fast|not so fast|too fast|too slow)\b/i;
const STRENGTH_WORDS = /\b(easier|harder|weaker|stronger|tougher|less damage|more damage|health|hit points|deadlier)\b/i;
const EASIER = /\b(easier|weaker|softer|less damage|less hard|hurt less|forgiving|too hard|slower|slow(s|ed)? down)\b/i;
const MUCH = /\b(much|far|a lot|way|lots|really|very)\b/i;

/** Clauses of a request: a dial's direction is read within its own clause. */
const clauses = (r: string) => r.split(/[,;.!?]|\band\b|\bbut\b|\bso\b/i).map((c) => c.trim()).filter(Boolean);

export interface DialReading {
  /** World and faction operations (BalanceOp target "world" or "faction"). */
  ops: BalanceOp[];
  /** Plain names of settings the request asks for that this game does not have. */
  missing: string[];
  /** The request without the phrases of settings it does not have (so "quicker to notice" is not read as speed). */
  rest: string;
}

/** Whether this game has the world dial (an open world with the system on). */
export const hasDial = (spec: GameSpec, dial: WorldDial) => DIALS[dial].get(spec) !== undefined;

/** The factions whose fighters a request names, by name or by the word for their kind ("the gang", "the police"). */
export function factionsIn(spec: GameSpec, request: string): string[] {
  const enemyIds = new Set(spec.enemies.map((e) => e.id));
  const out: string[] = [];
  for (const f of spec.factions ?? []) {
    if (!f.members.some((m) => enemyIds.has(m))) continue;
    const byName = new RegExp(`\\b${f.name.trim().replace(/^the\s+/i, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(request);
    const kind = KIND_WORDS[f.kind];
    if (byName || (kind && kind.test(request))) out.push(f.id);
  }
  return out;
}

/** The dials a request turns, the faction fighters it makes harder or easier, and what it asks for that the game has no setting for. */
export function readDials(spec: GameSpec, request: string): DialReading {
  const missing: string[] = [];
  let rest = request;
  for (const n of NO_DIAL) {
    if (n.words.test(rest)) missing.push(n.plain);
    n.words.lastIndex = 0;
    rest = rest.replace(n.words, " ");
  }
  const ops: BalanceOp[] = [];
  const steps = (MUCH.test(request) ? 2 : 1) as 1 | 2;
  for (const dial of WORLD_DIALS) {
    const def = DIALS[dial];
    const clause = clauses(rest).find((c) => def.words.test(c));
    if (!clause) continue;
    if (!hasDial(spec, dial)) {
      if (!missing.includes(def.plain)) missing.push(def.plain);
    } else ops.push({ target: "world", ref: dial, direction: def.downWords.test(clause) ? "easier" : "harder", steps });
    // The dial's own words are not read again as a difficulty request ("nights harder" is not the whole game).
    rest = rest.replace(clause, " ");
  }
  // A faction's fighters made harder or easier: only with difficulty words, not a mere mention of the gang.
  if (POWER_WORDS.test(rest) || STRENGTH_WORDS.test(rest) || SPEED_WORDS.test(rest)) {
    const power = POWER_WORDS.test(rest);
    const speed = !power && SPEED_WORDS.test(rest) && !STRENGTH_WORDS.test(rest);
    for (const id of factionsIn(spec, rest)) {
      ops.push({ target: "faction", ref: id, direction: EASIER.test(rest) ? "easier" : "harder", steps, ...(power ? { aspect: "power" as const } : speed ? { aspect: "speed" as const } : {}) });
    }
  }
  return { ops, missing, rest: rest.replace(/\s+/g, " ").trim() };
}

/** Plain names of what a model said the game has no setting for, in the same words as the keyword reader where it can. */
export function canonicalMissing(xs: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of xs) {
    const x = String(raw ?? "").trim().replace(/[.!]+$/, "");
    if (!x) continue;
    const known = NO_DIAL.find((n) => {
      n.words.lastIndex = 0;
      const hit = n.words.test(x) || (n.plain.includes("notice") && /\b(notice|spot|detect|percept|alert|aware)/i.test(x)) || (n.plain.includes("search") && /\bsearch/i.test(x));
      n.words.lastIndex = 0;
      return hit;
    });
    const name = known ? known.plain : x.charAt(0).toLowerCase() + x.slice(1);
    if (name.length <= 80 && !out.includes(name)) out.push(name);
  }
  return out;
}

/** The line a creator reads for a setting the game does not have. */
export const missingLine = (plain: string) => `This game has no setting for ${plain}.`;

/** Turn one world dial; returns a note when the tier moved. */
export function turnDial(s: GameSpec, dial: WorldDial, d: number): string | undefined {
  const def = DIALS[dial];
  const was = def.get(s);
  if (was === undefined) return undefined;
  const next = Math.max(def.min, Math.min(5, Math.round(was + d)));
  if (next === was) return undefined;
  def.set(s, next);
  return `${def.path}: ${was} -> ${next}`;
}

/** One plain line per world dial that moved between two versions of a game. */
export function dialLines(before: GameSpec, after: GameSpec): string[] {
  const out: string[] = [];
  for (const dial of WORLD_DIALS) {
    const def = DIALS[dial];
    const a = def.get(before);
    const b = def.get(after);
    if (a === undefined || b === undefined || a === b) continue;
    out.push(b > a ? def.up : def.down);
  }
  return out;
}

/** The plain line of every dial in a game, for the reader's prompt: which settings this game has. */
export function dialSummary(spec: GameSpec): string {
  const have = WORLD_DIALS.filter((d) => hasDial(spec, d));
  return have.length ? `World settings this game has (dials): ${have.join(", ")}.` : "World settings this game has (dials): none.";
}
