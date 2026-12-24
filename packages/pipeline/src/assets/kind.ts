/**
 * What kind of thing a slot asks for, and whether an asset is that kind of thing.
 *
 * Text scoring alone let an archetype role and one shared word decide (issue #55): a "blue-coat cop"
 * scored a kobold miner (role chaser), a "wooden crate stamped with a rye label" a rye loaf, a
 * "black six-shot revolver" a wooden sword. The picker now reads what the look says the thing IS
 * before roles or colour words count:
 *
 * - its figure (figure.ts): the species and sex of a character, an enemy, a creature or a mount;
 * - its head noun, when the noun names a kind this file knows (a crate, a revolver, a cloud, a
 *   cop, a taxi): the noun that heads the first phrase of the look, and the last noun of its name;
 * - for vehicles, the vehicle kind role, and police art for law vehicles (`siren`).
 *
 * An asset that is not that kind never wins while one that is exists; when none exists the pick is
 * returned anyway (the game must draw something) with a short reason, `kindMismatch`.
 */
import { WHEELED, vehicleHead } from "./open";
import type { Asset } from "@gen/spec";
import { stem } from "@gen/assets/search";
import { assetFigure, figureOf, fitsFigure, folkOf, isCastSlot, namesFigure, type Figure } from "./figure";
import { SETTINGS } from "./setting";
import type { SlotNeed } from "./slots";
import { craftsOf, otherTrade, sharesTrade, type Craft } from "./trade";

/** Kinds of object, by the nouns that name them. An asset is of the kind when its name, tags or roles carry one. */
const THINGS: Record<string, string[]> = {
  // A crate is not a music box or a parcel: the library has no crate icon, and saying so is better than a box of another kind.
  crate: ["crate", "crates", "carton"],
  box: ["box", "case", "kit", "medkit", "casket", "coffer", "trunk", "chest", "lockbox", "strongbox"],
  parcel: ["package", "parcel"],
  barrel: ["barrel", "keg", "cask"],
  bag: ["bag", "sack", "pouch", "satchel", "purse", "wallet"],
  bottle: ["bottle", "flask", "vial", "canteen", "jug"],
  pot: ["pot", "inkpot", "inkwell", "urn", "vase", "cauldron", "jar"],
  drink: ["cup", "mug", "tea", "coffee", "cocoa", "drink", "soda", "milk", "juice", "teacup"],
  food: ["loaf", "bread", "bun", "pie", "cake", "cookie", "biscuit", "apple", "pear", "berry", "berries", "stew", "soup", "meat", "sandwich",
    "cheese", "egg", "eggs", "candy", "pastry", "muffin", "tart", "jerky", "rice", "carrot", "cabbage", "potato", "potatoes", "melon",
    "watermelon", "corn", "roast", "skewer", "noodle", "noodles", "fruit", "vegetable", "vegetables", "mushroom", "sweet", "sweets"],
  gun: ["gun", "pistol", "revolver", "rifle", "shotgun", "carbine", "smg", "blaster", "firearm", "musket", "handgun"],
  ammo: ["ammo", "ammunition", "magazine", "bullet", "bullets", "cartridge", "cartridges", "shells"],
  blade: ["sword", "blade", "dagger", "knife", "sabre", "saber", "katana", "cutlass", "machete", "sickle", "scythe", "rapier"],
  axe: ["axe", "hatchet"],
  club: ["club", "mace", "hammer", "bat", "baton", "truncheon", "nightstick", "cudgel", "crowbar", "knuckles"],
  bow: ["bow", "crossbow", "slingshot", "sling"],
  bomb: ["bomb", "grenade", "grenades", "firebomb", "explosive", "dynamite", "molotov"],
  staff: ["staff", "wand", "sceptre", "scepter"],
  boomerang: ["boomerang", "disc", "discus", "chakram"],
  glove: ["glove", "gloves", "gauntlet", "gauntlets", "mitten", "mittens"],
  footwear: ["boot", "boots", "shoe", "shoes", "sandal", "sandals", "slipper", "slippers", "flippers"],
  armour: ["vest", "armour", "armor", "breastplate", "chainmail", "cuirass"],
  headwear: ["helmet", "hat", "cap", "hood", "crown", "goggles"],
  jewel: ["necklace", "pearl", "pearls", "locket", "amulet", "pendant", "bracelet", "brooch", "earring", "jewel", "jewels", "gem", "gems", "diamond"],
  // A small thing worn or stuck on: "chrome winged car badge" is a badge, not a car (round C, Canyon Heat's hood ornaments).
  badge: ["badge", "badges", "emblem", "emblems", "ornament", "ornaments", "medal", "medals", "sticker", "stickers", "patch", "insignia"],
  book: ["book", "books", "ledger", "tome", "journal", "diary", "notebook", "grimoire", "manual"],
  paper: ["page", "note", "letter", "deed", "ticket", "receipt", "memo", "scroll", "map", "envelope", "postcard", "photo", "photograph", "document", "paper", "slip", "list", "card"],
  key: ["key", "keys", "keycard"],
  money: ["coin", "coins", "penny", "pennies", "banknote", "banknotes", "cash", "money", "dollar", "dollars", "credit", "credits"],
  light: ["lantern", "lamp", "torch", "candle", "candles"],
  orb: ["globe", "orb", "sphere", "marble"],
  feather: ["feather", "feathers", "plume", "quill"],
  gear: ["gear", "gears", "cog", "cogs"],
  bell: ["bell", "bells", "chime", "chimes"],
  bike: ["bike", "motorbike", "motorcycle", "scooter", "hoverbike"],
  car: ["car", "sedan", "coupe", "hatchback", "roadster", "cruiser", "jeep"],
  taxi: ["taxi", "cab", "rickshaw"],
  truck: ["truck", "lorry", "hauler", "pickup", "tanker", "van"],
  boat: ["boat", "skiff", "dinghy", "canoe", "raft", "sloop", "ship", "trawler", "punt", "rowboat", "yacht", "ferry", "launch", "trawler", "speedboat", "sailboat"],
  cloud: ["cloud", "clouds", "storm", "thundercloud", "raincloud", "hail"],
  plant: ["thistle", "flower", "weed", "vine", "bush", "shrub", "sprout", "seedling", "cactus", "bramble", "moss", "gourd", "pumpkin"],
  nest: ["nest", "hive", "beehive"],
  turret: ["turret", "cannon"],
  pipe: ["pipe", "pipes", "valve", "boiler"],
  golem: ["golem", "construct", "colossus"],
};

/** The kinds of object this file knows, and the word that names each (the generated-sprite judge describes images in them: visuals/judge.ts). */
export const THING_KINDS: readonly string[] = Object.keys(THINGS);
export const thingWord = (kind: string): string | undefined => THINGS[kind]?.[0];

/**
 * The kinds of object a body can be (an enemy that is a cloud, a living book, a nest, a pipe). Worn and carried
 * things are left out: an enemy in "heavy black armor" is not a suit of armour, nor one with a lantern a lamp.
 */
const BODY_THINGS = new Set(["cloud", "plant", "nest", "turret", "pipe", "golem", "book", "pot", "box", "crate", "barrel", "bottle", "bag", "bell", "gear", "orb", "bomb"]);

/** Name heads that make an asset the holder, not what it holds: a Machine Pistol Magazine is not a gun, a Seed Pouch not a seed. */
const HOLDERS = new Set(["ammo", "box", "bag", "crate", "parcel", "pot"]);

const CONTAINERS = new Set(["box", "bag", "crate", "parcel", "pot"]);
const CONTENTS = new Set(["food", "drink", "money", "ammo"]);

/** Collective nouns whose "of" names the real thing: a cloud of bees, a pile of coins, a string of pearls. */
const COLLECTIVE = new Set(["cloud", "swarm", "flock", "pile", "stack", "heap", "string", "bundle", "pair", "bunch", "mass", "group", "cluster", "handful", "roll",
  // A container of something is that something to the player: "a small cardboard box of brass cartridges" is ammunition.
  "box", "pack", "packet", "bag", "pouch", "case", "sack", "carton", "tin", "crate"]);

/** Kinds of person that must not be drawn as each other: a gangster is not a cop. */
const PEOPLE: Record<string, string[]> = {
  police: ["cop", "cops", "police", "riot", "policeman", "policewoman", "patrolman", "constable", "sheriff", "deputy", "detective", "inspector", "marshal"],
  criminal: ["thug", "thugs", "gangster", "gunman", "mobster", "hoodlum", "goon", "gang", "criminal", "outlaw", "bandit", "crook"],
};

/** Titles that name a trade (Dr. Pell is a doctor); honorifics and ranks of royalty say nothing an asset's name should match. */
const TRADE_TITLES = new Set(["doctor", "captain", "professor", "sheriff", "governor", "mayor", "inspector", "officer", "nurse", "chef", "judge"]);

/** Titles that are one trade and no other (trade.ts reads them with the look). */
const CRAFT_TITLES = new Set(["inspector", "sheriff", "chef", "nurse"]);

/** Vehicle kinds whose law vehicles must look like the law (police art); mounts and carts have none. */
const POLICE_KINDS = new Set(["car", "fast_car", "heavy", "bike", "hover", "boat"]);

const lookup = (groups: Record<string, string[]>) => {
  const m = new Map<string, string>();
  for (const [g, ws] of Object.entries(groups)) for (const w of ws) m.set(stem(w), g);
  return m;
};
const THING_OF = lookup(THINGS);
const BODY_THING_OF = new Map([...THING_OF].filter(([, g]) => BODY_THINGS.has(g)));
const PEOPLE_OF = lookup(PEOPLE);
/** The kinds of person this file tells apart (police, criminal), and the word that names each (visuals/judge.ts). */
export const PEOPLE_KINDS: readonly string[] = Object.keys(PEOPLE);
export const peopleWord = (kind: string): string | undefined => (kind === "criminal" ? "gangster" : PEOPLE[kind]?.[2]);
const ALL_GROUPS: Record<string, string[]> = { ...THINGS, ...PEOPLE };
const GROUP_WORDS = new Map(Object.entries(ALL_GROUPS).map(([g, ws]) => [g, new Set(ws.map(stem))]));

/** Words after which a look phrase stops describing the thing itself ("cop behind a big shield", "crate stamped with..."). */
const CUT = new Set(["with", "in", "on", "of", "from", "holding", "carrying", "wearing", "behind", "made", "built", "full", "shaped", "stamped",
  "tied", "popping", "wrapped", "filled", "like", "for", "under", "over", "at", "by", "that", "who", "riding", "covered", "packed", "hanging", "inside", "into"]);

const toks = (s: string): string[] => s.toLowerCase().replace(/[’']s\b/g, "").split(/[^a-z]+/).filter(Boolean);

/**
 * The head of a phrase: its last word that names a kind, among the last two words before a cut ("thistle puff"). A creature
 * or a person met first is the head for the figure check ("storm gull" is a gull, "swamp bat" not a club),
 * unless the phrase reads people (`bodied` false: an item named "Crow Charm").
 */
function headOf(phrase: string, of: Map<string, string>, bodied: boolean, depth = 2): string | undefined {
  let t = toks(phrase);
  let cut = t.findIndex((w, i) => i > 0 && CUT.has(w));
  // "a drifting cloud of tiny sleepy bees" is bees.
  if (cut > 0 && t[cut] === "of" && COLLECTIVE.has(t[cut - 1]!)) {
    t = t.slice(cut + 1);
    cut = t.findIndex((w, i) => i > 0 && CUT.has(w));
  }
  const head = cut > 0 ? t.slice(0, cut) : t;
  for (let i = head.length - 1; i >= Math.max(0, head.length - depth); i--) {
    const w = head[i]!;
    if (of.has(stem(w))) return stem(w);
    if (bodied && of !== PEOPLE_OF && namesFigure(w)) return undefined;
  }
  return undefined;
}

export interface Kind {
  /** What the look says the thing is, in words (for the mismatch reason). */
  label: string;
  /** Species and sex the asset must agree with (characters, enemies, creatures, mounts). */
  figure?: Figure;
  /** Kind groups the asset must carry a word of (any one). */
  groups: string[];
  /** The head nouns themselves: an asset named by one ranks first among those of the kind. */
  heads: string[];
  /** The nouns of a named character's titles ("doctor" for Dr. Pell): an asset named by one ranks well ahead. */
  titles: string[];
  /** Kinds of person a character's look names ("inspector": police): art of that kind ranks ahead, without being required. */
  trades: string[];
  /**
   * The hero and named characters: the trades the whole look and the name's title name (trade.ts, #273). Art of
   * another trade is not the kind; art of the same trade ranks first; absent when the look names none.
   */
  crafts?: Craft[];
  /** Vehicles: the asset must carry one of these roles. */
  roles?: string[];
  /** Vehicles: and none of these (a cab is not drawn as a police car). */
  notRoles?: string[];
  /** Vehicles: the head word of the vehicle's name; a vehicle the library has by that name fits whatever kind it is filed under (#238). */
  named?: string;
  /** Whether a pool with nothing of the group counts as a wrong kind (vehicles: the kind role is the kind). */
  groupFlags: boolean;
}

/**
 * Which head-noun groups a slot reads. Kinds of person constrain enemies and bosses (the library has cops and gangs
 * among them); the character art has few of either, so for the hero, named characters and passers-by a trade only ranks.
 */
function groupsFor(head: string): Map<string, string>[] {
  if (head === "item" || head === "weapon") return [THING_OF];
  if (head === "enemy" || head === "boss") return [BODY_THING_OF, PEOPLE_OF];
  if (head === "vehicle") return [THING_OF];
  return [];
}

/** What kind of thing an entity slot asks for; undefined when its words name no kind this file knows. */
export function kindOf(need: SlotNeed): Kind | undefined {
  if (need.world || need.sameAs) return undefined;
  const head = need.key.split(":")[0]!;
  if (head === "proj" || head === "portrait") return undefined;
  // A figure for everything that has a body: the cast, enemies, passers-by, animals and mounts.
  const mount = head === "vehicle" && need.prefer[0] === "mount";
  const bodied = isCastSlot(need.key) || head === "enemy" || head === "ped" || head === "creature" || mount;
  const groups = new Set<string>();
  const heads = new Set<string>();
  let lookThing = false;
  const first = need.text.split(/[,;]/)[0] ?? "";
  const lookFigure = bodied && !!figureOf(first).species;
  // A body's thing words: only what a body can be.
  const things = bodied ? BODY_THING_OF : THING_OF;
  for (const of of groupsFor(head)) {
    // A body's look first: a "wooden cuckoo bird" named Cuckoo Turret is a bird. An object's name first, its look when
    // the name says nothing: "Static Grenades" are grenades, whatever "static grenades box" ends on.
    // A name's head is its last word ("Lantern Oil" is oil, not a lantern).
    const named = need.name && !bodied ? headOf(need.name, of, false, 1) : undefined;
    const phrases = bodied ? (lookFigure || headOf(first, things, true) ? [first] : [first, ...(need.name ? [need.name] : [])]) : named ? [need.name!] : [first];
    for (const phrase of phrases) {
      const h = headOf(phrase, of, bodied, phrase === first ? 2 : 1);
      if (!h) continue;
      heads.add(h);
      groups.add(of.get(h)!);
      if (phrase === first && of !== PEOPLE_OF && bodied) lookThing = true;
    }
    // A person's trade anywhere in the first phrase or the name: "plainclothes cop", "thug in pinstripe suit", "Syndicate Gunman".
    if (of === PEOPLE_OF) for (const t of [...toks(first), ...toks(need.name ?? "")]) if (PEOPLE_OF.has(stem(t))) groups.add(PEOPLE_OF.get(stem(t))!);
  }
  if (head === "item" && need.prefer[0] === "key" && heads.has(stem("card"))) groups.add("key");
  // The titles of a named character's name ("Dr." is a doctor) and the trades of a character's look help rank, never constrain.
  const titles = (head === "npc" || head === "player") && need.name ? toks(need.name).map(stem).filter((t) => TRADE_TITLES.has(t)) : [];
  const trades = new Set<string>();
  if (head === "player" || head === "npc" || head === "ped") for (const t of toks(first)) if (PEOPLE_OF.has(stem(t))) trades.add(PEOPLE_OF.get(stem(t))!);
  // The trade of the hero and of a named character, from the whole look and the title ("Inspector Wren"): only for people.
  // Of the titles only those that are a trade and nothing else: "Dr." and "Professor" are as often a scientist, a captain sails or flies.
  const crafts = (head === "player" || head === "npc") && need.kind === "character" ? craftsOf(`${titles.filter((t) => CRAFT_TITLES.has(t)).join(" ")} ${need.look ?? need.text}`) : [];
  // The look says what it is first; the name and the game's other words ("Storm Wisp" for a "little grey cloud
  // puff", "Mrs." and "her" for a woman the look leaves vague) only fill in what the look leaves open.
  let figure: Figure | undefined;
  if (bodied) {
    const look = figureOf(need.text);
    // A named character's titles give a sex, never a species: the Locust Queen is a locust, Mother Mildew a mould.
    const more = isCastSlot(need.key) ? {} : figureOf([need.name ?? "", need.about ?? ""].join(" "));
    const species = look.species ?? (lookThing ? undefined : more.species);
    const all = figureOf([need.text, need.name ?? "", need.about ?? ""].join(" "));
    const sex = look.sex ?? all.sex;
    const age = look.age ?? all.age;
    if (species || sex || age || look.folk) figure = { ...(species ? { species } : {}), ...(sex ? { sex } : {}), ...(age ? { age } : {}), ...(look.folk ? { folk: look.folk } : {}) };
  }
  // A siren vehicle is the law: police art (vehicles.ts asks for it across car kinds).
  const vehicle = head === "vehicle" && need.prefer[0] && !need.key.startsWith("vehicle:_");
  const law = vehicle && need.prefer.includes("siren");
  const roles = vehicle ? (law && POLICE_KINDS.has(need.prefer[0]!) ? ["police"] : [need.prefer[0]!]) : undefined;
  if (!figure && !groups.size && !roles && !titles.length && !trades.size && !crafts.length) return undefined;
  const label = vehicle && roles?.[0] === "police" ? `a law ${need.prefer[0]} (sirens)`
    : figure?.species ? `${an(figure.species === "human" ? "person" : figure.species)}${figure.sex ? ` (${figure.sex === "f" ? "woman" : "man"})` : ""}`
    : figure?.sex ? (figure.sex === "f" ? "a woman" : "a man")
    : figure?.age ? (figure.age === "adult" ? "a grown-up" : "a child")
    : heads.size ? an([...heads][0]!) : groups.size ? an([...groups][0]!) : an(need.prefer[0] ?? "thing");
  return { label, ...(figure ? { figure } : {}), groups: [...groups], heads: [...heads], titles, trades: [...trades], ...(crafts.length && (!figure?.species || figure.species === "human") ? { crafts } : {}), ...(roles ? { roles } : {}), ...(vehicle && !law ? { notRoles: ["police"] } : {}), ...(vehicle && !law && WHEELED.has(need.prefer[0]!) && vehicleHead(need.name) ? { named: vehicleHead(need.name)! } : {}), groupFlags: head !== "vehicle" };
}

const assetWords = new WeakMap<Asset, { all: Set<string>; name: Set<string> }>();
/**
 * An asset's words for the group check: its name, tags and roles. A word that only qualifies the name's own head
 * noun is left out of the tags ("Motorbike Helmet" is a helmet, not a bike; "Box Truck" a truck, not a box).
 */
function wordsOf(a: Asset) {
  const hit = assetWords.get(a);
  if (hit) return hit;
  const nameToks = toks(a.name).map(stem);
  const name = new Set(nameToks);
  // The name's head is its last word: a kind of thing, or a creature ("Storm Bird" is a bird, not a storm cloud).
  const last = nameToks[nameToks.length - 1] ?? "";
  const headGroup = THING_OF.get(last) ?? (namesFigure(last) ? "figure" : undefined);
  const contents = new Set(a.kind === "item" && CONTAINERS.has(headGroup ?? "") ? nameToks.slice(0, -1).filter((t) => CONTENTS.has(THING_OF.get(t) ?? "")) : []);
  const modifiers = new Set(headGroup ? nameToks.slice(0, -1).filter((t) => THING_OF.has(t) && THING_OF.get(t) !== headGroup && !contents.has(t)) : []);
  const words = [...nameToks, ...a.tags.flatMap(toks), ...a.roles.flatMap(toks)].map(stem).filter((t) => !modifiers.has(t));
  const all = new Set(headGroup && HOLDERS.has(headGroup) ? words.filter((t) => !THING_OF.has(t) || THING_OF.get(t) === headGroup || contents.has(t)) : words);
  const out = { all, name };
  assetWords.set(a, out);
  return out;
}

/**
 * The hero whose trade no library art shows (#273): the reason, else undefined. The stand-in is still drawn, and
 * the flag puts the hero first in the image queue (spend.ts), so a picture of the look is made when the game's
 * allowance has room. Named characters are not flagged for this: a plain villager may stand in for them.
 */
export function tradeMissing(need: SlotNeed, a: Asset, kind: Kind | undefined): string | undefined {
  if (need.key !== "player" || !kind?.crafts?.length || sharesTrade(a, kind.crafts)) return undefined;
  const word = kind.crafts[0]!.word;
  return `${an(word)} drawn by ${a.name} (the library has no ${word} that fits)`;
}

/** Whether the art shows the trade the look names (ranking: such art comes first). */
export const ofTrade = (a: Asset, kind: Kind | undefined): boolean => !!kind?.crafts?.length && sharesTrade(a, kind.crafts);

/** Whether an asset is in one of the kind's groups. */
export function inGroups(a: Asset, kind: Kind): boolean {
  if (!kind.groups.length) return true;
  const w = wordsOf(a).all;
  return kind.groups.some((g) => [...GROUP_WORDS.get(g)!].some((x) => w.has(x)));
}

/** Whether an asset has the body and roles the kind needs (the hard part: figure and vehicle role). */
export function hasBody(a: Asset, kind: Kind): boolean {
  if (kind.figure && !fitsFigure(a, kind.figure)) return false;
  // Another trade's tools and clothes: an inspector is not the line cook, a beekeeper not the archer (#273).
  if (kind.crafts && otherTrade(a, kind.crafts)) return false;
  if (kind.notRoles?.some((r) => a.roles.includes(r))) return false;
  if (kind.roles && !kind.roles.some((r) => a.roles.includes(r))) {
    // The library's Stagecoach is the stagecoach, though the game wrote it as `heavy` and the library files it as a `cart`.
    const byName = kind.named && a.kind === "vehicle" && !a.roles.includes("wreck") && a.roles.some((r) => WHEELED.has(r)) && (a.name.toLowerCase().match(/[a-z]+/g) ?? []).some((t) => t === kind.named || t === `${kind.named}s`);
    if (!byName) return false;
  }
  return true;
}

/** Whether an asset is the kind of thing the slot asks for. */
export const fitsKind = (a: Asset, kind: Kind): boolean => hasBody(a, kind) && inGroups(a, kind);

/** Words that say nothing about what a thing is: colours, sizes, the catalogue's own words. */
const PLAIN = new Set(["small", "tiny", "big", "large", "huge", "giant", "little", "old", "young", "new", "round", "long", "short", "tall",
  "red", "orange", "yellow", "green", "blue", "purple", "violet", "pink", "white", "black", "grey", "gray", "brown", "gold", "golden",
  "silver", "teal", "cyan", "navy", "dark", "pale", "bright", "glowing", "wide", "narrow", "low", "high", "thin", "broad", "slim",
  "man", "woman", "men", "women", "person", "people", "girl", "boy", "guy", "lady", "adult", "kid", "child", "human", "enemy", "item", "boss", "npc", "hero", "character", "icon"].map(stem));

/**
 * Ranking help inside a kind (#55): the look's own nouns in the asset's name ("Box Truck" for a cargo truck,
 * "White Suit Boss" for a man in a white suit, "Doctor" for Dr. Pell), one point each (two for the head noun) up to three. Colours and sizes do not count.
 */
export function nameBonus(a: Asset, need: SlotNeed, kind: Kind | undefined): number {
  const n = wordsOf(a).name;
  const look = new Set([...toks(need.text).map(stem), ...(kind?.heads ?? [])].filter((t) => t.length > 2 && !PLAIN.has(t)));
  // The head noun in the name counts double: a "black patched sloop" is the Pirate Sloop before the Patched Skiff.
  let hits = kind?.heads.some((h) => n.has(h)) ? 1 : 0;
  for (const t of look) if (n.has(t)) hits++;
  // The words of the look's first phrase (what the thing is: "wide grey cargo truck") in the asset's tags, half a point each up to one.
  const all = wordsOf(a).all;
  const first = toks(need.text.split(/[,;]/)[0] ?? "");
  const cut = first.findIndex((w, i) => i > 0 && CUT.has(w));
  let tagHits = 0;
  for (const t of new Set((cut > 0 ? first.slice(0, cut) : first).map(stem))) if (t.length > 2 && !PLAIN.has(t) && !n.has(t) && all.has(t)) tagHits += 0.5;
  // A title says what the character is outright: Dr. Pell is the Doctor before a knight whose words happen to match.
  const titled = kind?.titles.some((t) => n.has(t)) ? 3 : 0;
  const trade = kind?.trades.length && inGroups(a, { ...kind, groups: kind.trades }) ? 2.5 : 0; // above two colour or place words: an inspector is a detective before a cook in a red scarf
  return Math.min(3, hits) + Math.min(1, tagHits) + titled + trade;
}

/** The head noun's group check for ranking: whether the asset is named by one of the look's head nouns. */
export function headBonus(a: Asset, kind: Kind | undefined): number {
  if (!kind?.heads.length) return 0;
  const n = wordsOf(a).name;
  return kind.heads.some((h) => n.has(h)) ? 1 : 0;
}

const an = (w: string) => (/^[aeiou]/.test(w) ? `an ${w}` : `a ${w}`);

/** Heads that say only "some creature" or "some fighter": they name no thing an asset could fail to be. */
const VAGUE_HEADS = new Set(["creature", "monster", "beast", "thing", "figure", "guardian", "warrior", "soldier", "guard", "fighter", "enemy", "minion", "boss",
  "lord", "lady", "king", "queen", "prince", "princess", "master", "chief", "leader", "giant", "brute", "spirit", "being", "form", "shape", "body", "one", "eyes", "face"].map(stem));
const HEAD_STOPS = new Set(["in", "with", "wearing", "holding", "carrying", "of", "on", "at", "from", "who", "and", "riding", "under", "inside", "dressed", "shaped", "like", "made", "that", "covered", "wrapped"]);

/**
 * An enemy or boss whose look names a thing this file has no kind for (a stapler, a rubber stamp, a paper shredder,
 * a dust devil) and whose picked art is not that thing: the reason, else undefined. Round C: the Shredder was a
 * brass boiler engine and the Rubber Stamp a kobold clerk, neither flagged, so no picture was made for them.
 * Only where the look's first phrase names no species (a "small dog" is held by the figure check, and a hound is
 * a dog there) and its head is a plain noun the art's name, tags or roles do not carry.
 */
export function unnamedThing(need: SlotNeed, a: Asset): string | undefined {
  const slot = need.key.split(":")[0];
  if (slot !== "enemy" && slot !== "boss") return undefined;
  const first = need.text.split(/[,;.]/)[0] ?? "";
  if (figureOf(first).species) return undefined;
  const w = toks(first);
  const stop = w.findIndex((x, i) => i > 0 && HEAD_STOPS.has(x));
  const head = (stop > 0 ? w.slice(0, stop) : w).pop();
  if (!head || head.length < 4 || PLAIN.has(head) || VAGUE_HEADS.has(stem(head))) return undefined;
  return wordsOf(a).all.has(stem(head)) ? undefined : `${an(head)} drawn by ${a.name}`;
}

/** A named sight whose picked art carries none of the nouns of its name ("Sleeping Whale" drawn by a field hospital tent): the reason. */
export function unnamedSight(need: SlotNeed, a: Asset): string | undefined {
  if (!need.key.startsWith("landmark:") || !need.thing?.length) return undefined;
  const words = wordsOf(a).all;
  return need.thing.some((t) => words.has(stem(t))) ? undefined : `${an(need.thing[0]!)} drawn by ${a.name}`;
}

/** Why an asset is not the kind the slot asks for, in a few words ("a person drawn by Kobold Miner"). */
export function mismatchReason(a: Asset, kind: Kind): string {
  const other = kind.crafts && (!kind.figure || fitsFigure(a, kind.figure)) ? otherTrade(a, kind.crafts) : undefined;
  if (other) return `${an(kind.crafts![0]!.word)} drawn by ${a.name} (${an(other)})`;
  const folk = kind.figure?.folk && folkOf(assetFigure(a).words);
  if (folk && folk !== kind.figure!.folk) return `${kind.label} drawn by ${a.name} (${an(folk)})`;
  const what = assetFigure(a).head.species;
  const drawn = (kind.roles && !kind.roles.some((r) => a.roles.includes(r))) || kind.notRoles?.some((r) => a.roles.includes(r)) ? `${a.name} (${a.roles.filter((r) => r !== "vehicle").slice(0, 2).join(", ")})`
    : kind.figure?.species && what && what !== kind.figure.species ? `${a.name} (${an(what === "human" ? "person" : what)})` : a.name;
  return `${kind.label} drawn by ${drawn}`;
}

/**
 * Proportions of character art: the first library's people are chibi (tagged `chibi`, or from its `heroes` and
 * `npcs` batches), the modern and feedback-round casts adult (tagged `adult`, or carrying `modern` or a setting role).
 */
export function styleOf(a: Asset): "chibi" | "adult" | undefined {
  if (a.tags.includes("chibi") || (a.kind === "character" && (a.source.batch === "heroes" || a.source.batch === "npcs"))) return "chibi";
  if (a.tags.includes("adult") || a.roles.includes("modern") || a.roles.some((r) => (SETTINGS as readonly string[]).includes(r))) return "adult";
  return undefined;
}
