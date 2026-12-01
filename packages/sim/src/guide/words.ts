/**
 * Plain-English helpers for engine-written text: articles, plurals, counts and
 * compass words. Everything here is pure string work on names from the spec, so
 * the sentences built from it can only ever say what the spec and world say.
 */

const PREPOSITIONS = [" of ", " for ", " from ", " to ", " in ", " with ", " on ", " at ", " under "];

const IRREGULAR: Record<string, string> = {
  man: "men", woman: "women", child: "children", mouse: "mice", tooth: "teeth", foot: "feet", goose: "geese",
  person: "people", leaf: "leaves", knife: "knives", wolf: "wolves", loaf: "loaves", thief: "thieves", elf: "elves",
  dwarf: "dwarves", half: "halves", life: "lives", wife: "wives", ox: "oxen", die: "dice", cactus: "cacti",
};
const INVARIANT = new Set(["fish", "sheep", "deer", "moose", "series", "species", "gold", "silver", "money", "dust", "ore", "glass", "ash", "salt", "sand", "honey", "wool", "silk", "bread", "meat", "tea", "ink", "wax"]);

function pluralWord(word: string): string {
  const lower = word.toLowerCase();
  const keep = (s: string) => (word[0] === word[0]!.toUpperCase() ? s[0]!.toUpperCase() + s.slice(1) : s);
  if (IRREGULAR[lower]) return keep(IRREGULAR[lower]!);
  for (const [one, many] of Object.entries(IRREGULAR)) if (lower.endsWith(one) && lower.length > one.length + 2) return word.slice(0, word.length - one.length) + many;
  if (INVARIANT.has(lower)) return word;
  if (/ss$/i.test(word)) return `${word}es`;
  if (/[^aeiou]s$/i.test(word) || /[aeiou]{2}s$/i.test(word)) return word; // already plural: "Boots", "Embers"
  if (/(ch|sh|x|z)$/i.test(word)) return `${word}es`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  if (/[^aeiou]o$/i.test(word) && /(potato|tomato|hero|echo)$/i.test(word)) return `${word}es`;
  return `${word}s`;
}

/** "Lost Page" -> "Lost Pages", "Letter for Fen" -> "Letters for Fen", "Berry" -> "Berries". */
export function plural(name: string): string {
  let cut = -1;
  for (const p of PREPOSITIONS) {
    const i = name.indexOf(p);
    if (i > 0 && (cut < 0 || i < cut)) cut = i;
  }
  const head = cut > 0 ? name.slice(0, cut) : name;
  const tail = cut > 0 ? name.slice(cut) : "";
  const m = /^(.*?)([A-Za-z]+)([^A-Za-z]*)$/.exec(head);
  if (!m) return name;
  return `${m[1]}${pluralWord(m[2]!)}${m[3]}${tail}`;
}

/** "a" or "an" for the word that follows. */
export function aOrAn(word: string): string {
  const w = word.trim().toLowerCase();
  if (/^(uni|use|usu|uti|eu|one|once)/.test(w)) return "a";
  if (/^(hour|honest|honou?r|heir)/.test(w)) return "an";
  return /^[aeiou]/.test(w) ? "an" : "a";
}

const startsWithThe = (name: string) => /^the\s/i.test(name);
const possessive = (name: string) => /['’]s\b/.test(name);

/** A proper name inside a sentence: "The Miller" -> "the Miller"; "Pell" stays "Pell". */
export function proper(name: string): string {
  return startsWithThe(name) ? `the${name.slice(3)}` : name;
}

/** A named thing with the definite article unless it already has one or is possessive: "the Beacon Key", "Fen's Bakery". */
export function definite(name: string): string {
  if (startsWithThe(name)) return `the${name.slice(3)}`;
  if (possessive(name)) return name;
  return `the ${name}`;
}

/** A name that is already plural ("Stamps", "Ember Boots") takes no "a". */
export function looksPlural(name: string): boolean {
  const head = name.split(/ (?:of|for|from|to|in|with|on|at|under) /)[0]!.trim();
  return /[^aeiousy]s$/i.test(head) || /[aeiou][^aeiou]?es$/i.test(head) && !/(ness|less|ss)$/i.test(head);
}

/** One of something, indefinite: "a Marsh Slime", "an Ember Shard", "Stamps". */
export function indefinite(name: string): string {
  if (startsWithThe(name)) return `the${name.slice(3)}`;
  if (possessive(name) || looksPlural(name)) return name;
  return `${aOrAn(name)} ${name}`;
}

/** "3 Lost Pages" or "a Lost Page". */
export function count(n: number, name: string): string {
  return n === 1 ? indefinite(name) : `${n} ${plural(name)}`;
}

/** Progress suffix for counted goals: " (1 of 3)", or "" when the goal is a single thing. */
export function progressOf(have: number, goal: number): string {
  return goal > 1 ? ` (${Math.max(0, Math.min(have, goal))} of ${goal})` : "";
}

export function capitalize(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}

/** Join sentence parts, making sure the result starts with a capital and ends with a full stop. */
export function sentence(s: string): string {
  const t = capitalize(s.trim().replace(/\s+/g, " "));
  if (!t) return t;
  return /[.!?]["”]?$/.test(t) ? t : `${t}.`;
}

/** "a, b and c". */
export function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const ON_WORDS = /\b(road|path|trail|bridge|route|street|way|shore|shores|beach|coast|isle|island|islet|islands|ridge|ridges|cliff|cliffs|deck|decks|plain|plains|rooftops|roofs|plateau|slope|slopes|causeway|walk|boardwalk|ramparts|wall|walls)$/i;
const AT_WORDS = /\b(summit|crown|peak|top|gate|gates|door|dais|spire|pinnacle|crest|brink|edge|threshold)$/i;

/** The right preposition and name for being somewhere: "in Lowmarsh Village", "on the Marsh Road", "at Beacon Summit". */
export function inPlace(regionName: string): string {
  const name = proper(regionName);
  const base = name.replace(/\s*\(.*\)$/, "");
  if (ON_WORDS.test(base)) return `on ${name}`;
  if (AT_WORDS.test(base)) return `at ${name}`;
  return `in ${name}`;
}

/** The preposition alone for leaving a place: "from the Pinewood". */
export function fromPlace(regionName: string): string {
  return `from ${proper(regionName)}`;
}

/** Compass word for a direction vector in world tiles (y grows down). */
export function compass(dx: number, dy: number): string {
  const a = Math.atan2(-dy, dx);
  const oct = Math.round(a / (Math.PI / 4));
  return ["east", "northeast", "north", "northwest", "west", "southwest", "south", "southeast"][(oct + 8) % 8]!;
}
