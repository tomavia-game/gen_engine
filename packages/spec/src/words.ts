/**
 * How a spec name reads inside a sentence.
 *
 * Models name things in title form ("Crab King", "Fog Shallows", "Madame
 * Orrin"). Engine-written and template text must decide whether such a name
 * takes "the": "Defeat the Crab King in the Fog Shallows", but "Defeat Madame
 * Orrin in Saltmarrow". These helpers make that call the same way everywhere
 * (the simulation's instructions, the pipeline's templates and the facts shown
 * to models), so text does not read like a list of labels.
 *
 * Heuristics, not grammar: when unsure they leave the name alone, because a
 * missing article reads better than a wrong one ("the Old Bram").
 */

const startsWithThe = (name: string) => /^the\s/i.test(name);
const hasOwnDeterminer = (name: string) => /^(a|an|my|your|his|her|their|our)\s/i.test(name) || /^\S+['’]s?\s/.test(name) || /^\d/.test(name);
const words = (name: string) => name.trim().split(/\s+/);
const last = (name: string) => words(name).pop()!.replace(/[^A-Za-z]/g, "").toLowerCase();
const first = (name: string) => words(name)[0]!.replace(/[^A-Za-z]/g, "").toLowerCase();

/** Titles and epithets that start a personal name: "Madame Orrin", "Old Bram", "King Morrow". */
const HONORIFICS = new Set([
  "king", "queen", "lord", "lady", "sir", "dame", "madame", "madam", "captain", "doctor", "dr", "old", "young", "mother", "father",
  "baron", "baroness", "count", "countess", "duke", "duchess", "prince", "princess", "mister", "mr", "mrs", "ms", "miss", "saint",
  "general", "admiral", "professor", "uncle", "aunt", "auntie", "granny", "grandma", "grandpa", "brother", "sister", "big", "little",
  "master", "mistress", "chief", "boss", "emperor", "empress", "judge", "mayor", "sheriff", "commander", "colonel", "major",
  "sergeant", "warden", "elder", "papa", "mama", "don", "dona", "officer", "detective", "agent", "mad", "fat", "tiny", "one",
  "governor", "inspector", "director", "marshal", "senator", "bishop", "abbot", "overseer", "foreman", "lieutenant", "constable",
  "doc", "chancellor", "magistrate", "consul", "regent", "earl", "abbess", "vicar", "reverend", "nurse", "coach",
]);

/** Offices whose holder is "the" one ("the Warden's Vault", "the Governor's Spire"), unlike a person ("Bram's Dock"). */
const ROLES = new Set([
  "warden", "governor", "king", "queen", "lord", "duke", "duchess", "baron", "baroness", "emperor", "empress", "mayor", "sheriff",
  "captain", "judge", "keeper", "prince", "princess", "bishop", "abbot", "admiral", "general", "commander", "chancellor", "magistrate",
  "regent", "earl", "count", "countess", "overseer", "foreman", "inspector", "director", "marshal", "senator", "constable", "harbourmaster", "harbormaster",
]);
/** "Warden's Vault": a possessive whose owner is an office. */
const roleOwned = (name: string) => {
  const m = /^(\S+?)['’]s\s/.exec(name);
  return !!m && ROLES.has(m[1]!.toLowerCase());
};

/** Words that describe a place rather than name it: "Last Lighthouse", "Drowned Pier", "Old Quarter". */
const PLACE_ADJECTIVES = new Set([
  "last", "great", "old", "lost", "sunken", "drowned", "frozen", "grand", "ancient", "forgotten", "hidden", "broken", "burning",
  "upper", "lower", "inner", "outer", "deep", "high", "dark", "royal", "central", "eastern", "western", "northern", "southern",
  "first", "second", "third", "final", "lonely", "silent", "hollow", "haunted", "flooded", "ruined", "abandoned", "misty", "foggy",
  "wild", "whispering", "sleeping", "endless", "burnt", "scorched", "shattered", "crumbling", "buried", "floating", "glass",
]);

/** Kinds of place that read as "the <modifier> <kind>" when a modifier comes first: "the Ember Spire", "the Iron Forest". */
const PLACE_NOUNS = new Set([
  "lighthouse", "tower", "castle", "keep", "citadel", "fortress", "library", "temple", "cathedral", "chapel", "palace", "spire",
  "sanctum", "vault", "hoard", "forge", "foundry", "factory", "mill", "market", "harbor", "harbour", "quarter", "district", "bazaar",
  "arena", "colosseum", "observatory", "academy", "laboratory", "lab", "workshop", "greenhouse", "garden", "orchard", "forest",
  "jungle", "swamp", "marsh", "bog", "desert", "tundra", "wasteland", "sea", "ocean", "reef", "abyss", "void", "underworld",
  "catacomb", "crypt", "graveyard", "cemetery", "sewer", "pit", "chasm", "canyon", "gorge", "volcano", "crater", "glacier",
  "mine", "cavern", "grotto", "labyrinth", "maze", "station", "depot", "shipyard", "boneyard", "junkyard", "stair", "stairs",
  "bridge", "gate", "wall", "throne", "nest", "hive", "lair", "den", "pier", "wharf", "causeway", "frontier", "expanse",
  "room", "chamber", "atrium", "cellar", "attic", "basement", "courtyard", "corridor", "tunnel", "passage", "archive", "armory",
  "face", "belfry", "loft", "gallery", "hangar", "platform", "dome", "office", "lobby", "kitchen", "parlor", "parlour", "ballroom",
  "boathouse", "steeple", "clocktower", "works", "floor", "deck",
]);

/** First words that make a place name proper: "Mount Kessel", "Port Avalon", "New Harrow". */
const PLACE_PREFIXES = new Set(["mount", "mt", "lake", "port", "fort", "camp", "cape", "point", "new", "san", "santa", "saint", "st", "isla", "loch", "glen", "ben"]);

/** Plural last words that still make a proper place name: "Palm Heights", "Cedar Falls", "Twin Oaks". */
const PROPER_PLURALS = new Set(["heights", "springs", "falls", "acres", "estates", "oaks", "pines", "gables", "commons", "downs", "mews", "sands"]);

const lowerThe = (name: string) => `the${name.slice(3)}`;

/** A character's name inside a sentence: "Old Bram", "the Miller" (only when the spec wrote "The Miller"). */
export function personInSentence(name: string): string {
  const n = name.trim();
  return startsWithThe(n) ? lowerThe(n) : n;
}

/**
 * A boss's name inside a sentence. A descriptive title takes "the" ("the Crab
 * King", "the Stopped Heart"); a personal name does not ("Skimwick", "Madame
 * Orrin", "Gorm the Unbroken").
 */
export function bossInSentence(name: string, hint: { person?: boolean } = {}): string {
  const n = name.trim();
  if (!n) return n;
  // A boss who is also a character of the game ("Victor Krall", an npc with the boss's id or name) is a person.
  if (hint.person) return personInSentence(n);
  if (startsWithThe(n)) return lowerThe(n);
  if (roleOwned(n)) return `the ${n}`;
  if (hasOwnDeterminer(n)) return n;
  const w = words(n);
  if (w.length < 2) return n;
  if (/\sthe\s/i.test(n) || /,/.test(n)) return n; // "Gorm the Unbroken", "Vexa, Queen of Ash"
  if (HONORIFICS.has(first(n))) return n;
  return `the ${n}`;
}

/** A boss who is also one of the game's characters (same id or same name) is a person: "Defeat Victor Krall". */
export function bossIsPerson(boss: { id: string; name: string }, npcs: readonly { id: string; name: string }[]): boolean {
  const name = boss.name.trim().toLowerCase();
  if (!npcs.some((n) => n.id === boss.id || n.name.trim().toLowerCase() === name)) return false;
  // A descriptive title stays a title even when a character carries it: "the Hollow King", "the Ink Warden".
  // A personal name ("Victor Krall") or a title before a name ("Madame Orrin") is a person.
  const w = words(boss.name.trim());
  return !(w.length >= 2 && !startsWithThe(boss.name.trim()) && TITLE_WORDS.has(last(boss.name)) && !HONORIFICS.has(first(boss.name)));
}

/** Last words that make a boss's name a title ("Hollow King", "Ink Warden"), not a personal name. */
const TITLE_WORDS = new Set([
  "king", "queen", "warden", "keeper", "mother", "father", "lord", "lady", "master", "mistress", "knight", "witch", "wizard", "prince",
  "princess", "emperor", "empress", "baron", "duke", "matriarch", "patriarch", "tyrant", "beast", "guardian", "sentinel", "watcher",
  "shepherd", "hermit", "golem", "dragon", "owl", "ram", "stag", "hound", "wolf", "serpent", "spider", "heart", "giant", "chief", "boss",
]);

/**
 * A region's or district's name inside a sentence. Plural and descriptive
 * names take "the" ("the Fog Shallows", "the Last Lighthouse", "the Ember
 * Spire"); names that read as proper do not ("Gull Rock", "Lowmarsh Village",
 * "Saltmarrow", "Bram's Dock").
 */
export function placeInSentence(name: string): string {
  const n = name.trim();
  if (!n) return n;
  if (startsWithThe(n)) return lowerThe(n);
  if (roleOwned(n)) return `the ${n}`;
  if (hasOwnDeterminer(n)) return n;
  const w = words(n);
  if (w.length < 2) return n;
  if (/\s(of|on|in|at|by|under|over|beyond)\s/i.test(n)) return /^(isle|isles|city|town|village|land|lands|kingdom|realm|vale|valley|bay|gulf|house|hall|halls|temple|tower|sea|forest|plains|fields|court|garden|gardens|well|shrine|tomb|cave|caves|mines|ruins|heart|edge|end)$/.test(first(n)) ? `the ${n}` : n;
  if (PLACE_PREFIXES.has(first(n)) || HONORIFICS.has(first(n)) && !PLACE_ADJECTIVES.has(first(n))) return n;
  const l = last(n);
  // Shallows, Halls, Vaults, Cliffs, Yards take "the"; neighbourhood-style plurals read as proper ("Palm Heights", "Cedar Falls").
  const plural = /[^su]s$/.test(l) && !/(ss|us|is)$/.test(l) && !PROPER_PLURALS.has(l);
  if (plural || PLACE_ADJECTIVES.has(first(n)) || PLACE_NOUNS.has(l)) return `the ${n}`;
  return n;
}

const ON_WORDS = /\b(road|path|trail|bridge|route|street|way|shore|shores|beach|coast|isle|island|islet|islands|ridge|ridges|cliff|cliffs|deck|decks|plain|plains|rooftops|roofs|plateau|slope|slopes|causeway|walk|boardwalk|ramparts|wall|walls|pier|wharf|sandbar)$/i;
const AT_WORDS = /\b(summit|crown|peak|top|gate|gates|door|dais|spire|pinnacle|crest|brink|edge|threshold|dock|docks|crossing|crossroads)$/i;

/** Being somewhere, with the right preposition: "in the Fog Shallows", "on the Marsh Road", "at Beacon Summit". */
export function inPlace(regionName: string): string {
  const name = placeInSentence(regionName);
  const base = name.replace(/\s*\(.*\)$/, "");
  if (ON_WORDS.test(base)) return `on ${name}`;
  if (AT_WORDS.test(base)) return `at ${name}`;
  return `in ${name}`;
}

/* Plurals shared by the sim's guide and the pipeline's text templates, so both say "Raw Fish", not "Raw Fishs". */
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

/**
 * "Lost Page" -> "Lost Pages", "Letter for Fen" -> "Letters for Fen", "Berry" -> "Berries".
 * A trailing label ("Relay Mast A", "Pump 2") names one of a set only when the game has its
 * siblings (Relay Mast A, B and C): the caller passes the names it knows, and the plural is then
 * the set's noun ("Relay Masts"). A lone labelled name is pluralised as written: "Plan Bs",
 * "Vitamin Cs" (never "Plans" or "Vitamins", which name something else).
 */
export function plural(name: string, siblings: readonly string[] = []): string {
  const label = /^(.*[A-Za-z]{2,})\s+(?:[A-Z]|\d+|[IVX]{1,4})$/.exec(name.trim());
  if (label && !/\s(of|for|from|to|in|with|on|at|under)\s/.test(` ${label[1]} `)) {
    const base = label[1]!;
    const set = siblings.some((x) => x.trim() !== name.trim() && new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+(?:[A-Z]|\\d+|[IVX]{1,4})$`).test(x.trim()));
    if (set) return plural(base);
  }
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
