import type { Asset } from "@gen/spec";

const SPECIES: Record<string, string[]> = {
  lion: ["lion", "lions", "lioness"],
  leopard: ["leopard", "leopards", "cheetah", "cheetahs"],
  elephant: ["elephant", "elephants"],
  giraffe: ["giraffe", "giraffes"],
  rhino: ["rhino", "rhinos", "rhinoceros"],
  zebra: ["zebra", "zebras"],
  hippo: ["hippo", "hippos", "hippopotamus"],
  antelope: ["antelope", "antelopes", "gazelle", "gazelles", "impala", "wildebeest"],
  cat: ["cat", "cats", "kitten", "kitty", "tabby", "feline", "tomcat"],
  dog: ["dog", "dogs", "puppy", "pup", "hound", "canine", "corgi", "terrier", "pooch"],
  fox: ["fox", "foxes", "vixen"],
  wolf: ["wolf", "wolves", "werewolf"],
  bat: ["bat", "bats"],
  rabbit: ["rabbit", "rabbits", "bunny", "bunnies", "hare"],
  owl: ["owl", "owls", "owlet", "owlets"],
  bird: ["bird", "birds", "crow", "crows", "raven", "sparrow", "robin", "parrot", "chick", "pigeon", "hawk", "eagle", "owl", "duck", "penguin", "chicken", "hen", "rooster", "seagull", "gull", "quail", "pheasant", "cuckoo", "magpie", "wren", "finch", "heron", "stork", "goose", "swan"],
  mouse: ["mouse", "mice", "rat", "rats", "rodent", "hamster", "vole", "shrew", "gerbil"],
  mole: ["mole", "moles"],
  bear: ["bear", "bears", "cub", "panda"],
  raccoon: ["raccoon", "racoon"],
  otter: ["otter", "otters"],
  frog: ["frog", "frogs", "toad", "newt", "salamander", "axolotl"],
  turtle: ["turtle", "tortoise"],
  pig: ["pig", "piglet", "boar", "hog"],
  deer: ["deer", "fawn", "stag", "elk", "reindeer"],
  goat: ["goat", "goats"],
  sheep: ["sheep", "lamb", "lambs", "ewe", "ram"],
  horse: ["horse", "horses", "pony", "stallion", "mare", "foal", "steed", "mule", "donkey", "mustang", "bronco", "colt", "filly", "gelding"],
  camel: ["camel", "dromedary"],
  cow: ["cow", "cows", "bull", "ox", "calf", "cattle", "bison", "buffalo", "yak"],
  weasel: ["weasel", "marten", "stoat", "ferret", "mink"],
  scarecrow: ["scarecrow", "scarecrows"],
  gargoyle: ["gargoyle", "gargoyles"],
  squirrel: ["squirrel", "chipmunk"],
  hedgehog: ["hedgehog"],
  badger: ["badger"],
  lizard: ["lizard", "gecko", "iguana", "chameleon", "kobold", "kobolds"],
  snake: ["snake", "serpent", "viper", "cobra"],
  dragon: ["dragon", "drake", "wyvern", "dragonling"],
  slime: ["slime", "blob", "jelly", "germ", "germs", "bacterium", "bacteria", "microbe", "microbes", "amoeba"],
  ghost: ["ghost", "spirit", "phantom", "specter", "spectre", "wraith", "spook", "wisp", "sprite"],
  skeleton: ["skeleton", "skeletal", "undead"],
  robot: ["robot", "robots", "android", "automaton", "droid", "mech", "bot", "cyborg", "golem", "drone"],
  alien: ["alien", "martian", "extraterrestrial"],
  monkey: ["monkey", "ape", "gorilla", "chimp", "baboon", "baboons"],
  fish: ["fish", "shark", "octopus", "squid", "crab"],
  shrimp: ["shrimp", "prawn", "lobster", "crayfish"],
  seahorse: ["seahorse"],
  whale: ["whale", "orca", "dolphin", "narwhal"],
  starfish: ["starfish"],
  insect: ["bee", "bees", "beetle", "ant", "ants", "spider", "spiders", "moth", "moths", "butterfly", "butterflies", "insect", "mite", "mites", "aphid", "wasp", "beetles", "locust", "grasshopper", "cricket", "weevil", "cockroach", "centipede", "bug", "bugs", "ladybug", "dragonfly", "firefly"],
  worm: ["worm", "worms", "bookworm", "caterpillar", "grub", "larva", "maggot"],
  snail: ["snail", "slug"],
  beaver: ["beaver", "marmot", "groundhog"],
  troll: ["troll", "trolls", "ogre", "ogres", "yeti"],
  goblin: ["goblin", "imp", "gremlin"],
  mushroom: ["mushroom", "fungus", "toadstool"],
  plant: ["plant", "tree", "treant", "sapling", "stump"],
};

export const WILD = new Set(["lion", "leopard", "elephant", "giraffe", "rhino", "zebra", "hippo", "antelope"]);
export const SPECIES_KINDS: readonly string[] = Object.keys(SPECIES).filter((s) => !WILD.has(s));

const PEOPLE = new Set([
  "person", "human", "girl", "boy", "man", "woman", "men", "women", "kid", "child", "teen", "teenager", "lady", "guy", "gentleman",
  "lad", "lass", "youth", "knight", "wizard", "witch", "sorcerer", "sorceress", "soldier", "princess", "prince", "king", "queen", "farmer",
  "pirate", "ninja", "samurai", "detective", "driver", "courier", "mechanic", "doctor", "nurse", "officer", "cop", "monk", "nun", "priest",
  "grandma", "grandpa", "granny", "mother", "father", "mom", "mum", "dad", "mama", "papa", "brother", "sister", "aunt", "uncle", "chef",
  "police", "policeman", "policewoman", "patrolman", "constable", "sheriff", "deputy", "inspector", "marshal", "trooper", "guard", "guards",
  "watchman", "porter", "bellhop", "butler", "maid", "servant", "scribe", "scribes", "archivist", "librarian", "scholar", "professor", "teacher",
  "student", "jeweller", "jeweler", "cook", "baker", "butcher", "trader", "merchant", "shopkeeper", "vendor", "clerk", "hermit", "shepherd",
  "shepherdess", "thug", "thugs", "gangster", "gunman", "mobster", "hoodlum", "goon", "bandit", "thief", "outlaw", "dockhand", "dockworker",
  "worker", "sailor", "captain", "fisherman", "fisher", "hunter", "ranger", "archer", "scientist", "engineer", "pilot", "aviator", "governor",
  "mayor", "chief", "lieutenant", "gardener", "blacksmith", "smith", "tailor", "innkeeper", "bartender", "barkeep", "waiter", "waitress",
  "dancer", "singer", "musician", "bard", "actor", "actress", "writer", "painter", "artist", "mage", "warlock", "druid", "cleric", "paladin",
  "adventurer", "explorer", "traveller", "traveler", "wanderer", "settler", "villager", "peasant", "noble", "nobleman", "duke", "duchess",
  "baron", "baroness", "countess", "emperor", "empress", "commuter", "rider", "clubber", "pedestrian", "businessman", "businesswoman",
  "gentlewoman", "heiress", "widow", "nanny", "postman", "postwoman", "mercenary", "raider", "cultist", "smuggler", "dealer", "bodyguard",
  "bouncer", "boxer", "wrestler", "mechanic", "farmhand", "miner", "trapper", "gunslinger", "cowboy", "cowgirl", "pawnbroker", "bruiser",
  "castaway", "castaways", "survivor", "photographer", "firefighter", "fireman",
  "seller", "monger", "rifleman", "sniper", "marksman", "gunner", "lookout", "brawler", "enforcer", "henchman", "henchmen", "sergeant", "sarge",
]);

const FEMALE = new Set(["girl", "woman", "women", "lady", "female", "she", "her", "queen", "princess", "mother", "mom", "mum", "mama", "grandma", "grandmother", "granny", "sister", "daughter", "aunt", "wife", "sorceress", "witch", "heroine", "lass", "gal", "nun", "madam", "mrs", "ms", "miss", "matron",
  "actress", "waitress", "duchess", "countess", "baroness", "empress", "shepherdess", "hostess", "heiress", "widow", "bride", "policewoman", "businesswoman", "postwoman", "postmistress", "cowgirl", "gentlewoman", "maid",
  "bun", "lipstick", "gown", "dress", "skirt"]);
const MALE = new Set(["boy", "man", "men", "male", "he", "his", "him", "king", "prince", "father", "dad", "papa", "grandpa", "grandfather", "brother", "son", "uncle", "husband", "sorcerer", "lad", "guy", "gentleman", "sir", "lord", "monk", "priest", "mr",
  "mister", "widower", "groom", "duke", "baron", "emperor", "nobleman", "policeman", "businessman", "postman", "cowboy", "beard", "bearded", "moustache", "mustache", "patrolman", "fisherman", "gunman", "watchman", "butler"]);

const NOT_HEAD = new Set(["mask", "masked", "ear", "ears", "eared", "tail", "tailed", "print", "pattern", "shaped", "hat", "hood", "hoodie", "costume", "onesie", "plush", "toy", "charm", "pin", "badge", "emblem", "logo", "companion", "pet", "familiar", "sidekick", "skull", "fur", "feather", "feathers", "scale", "scales", "pelt", "hide", "leather", "bone", "bones", "head",
  "farmer", "keeper", "herder", "hunter", "tamer", "rider", "catcher", "trainer", "charmer", "handler", "breeder", "slayer", "whisperer", "wrangler",
  "nest", "lamp", "house", "statue", "figurine", "puppet", "kite", "hill", "colony",
  "seller", "monger", "dealer", "buyer", "cook",
  "beetle", "seal"]);
const NOT_AFTER = new Set(["with", "and", "his", "her", "their", "carrying", "holding", "riding"]);

const SPECIES_OF = new Map<string, string>();
for (const [k, words] of Object.entries(SPECIES)) for (const w of words) if (!SPECIES_OF.has(w) || w === k) SPECIES_OF.set(w, k);

export interface Figure {
  species?: string;
  sex?: "f" | "m";
  age?: "child" | "adult";
  folk?: string;
}

const FOLK = new Map<string, string>([["human", "human"], ["dwarf", "dwarf"], ["dwarves", "dwarf"], ["dwarven", "dwarf"], ["elf", "elf"], ["elves", "elf"], ["elven", "elf"],
  ["gnome", "gnome"], ["gnomes", "gnome"], ["orc", "orc"], ["orcs", "orc"], ["halfling", "halfling"]]);
export const folkOf = (w: Iterable<string>): string | undefined => {
  for (const t of w) if (FOLK.has(t)) return FOLK.get(t);
  return undefined;
};

const ADULT = new Set(["man", "men", "woman", "women", "beard", "bearded", "moustache", "mustache", "old", "elderly", "aged", "grandma", "grandpa", "granny",
  "grandmother", "grandfather", "adult", "mr", "mrs", "husband", "wife", "widow", "widower", "middle"]);
const CHILD = new Set(["child", "children", "kid", "kids", "toddler", "baby", "schoolboy", "schoolgirl"]);

const words = (text: string): string[] => text.toLowerCase().replace(/[’']s\b/g, " 's").match(/'s|[a-z]+/g) ?? [];

const CLOTHES = new Set(["shirt", "trousers", "jacket", "blouse", "jeans", "shorts", "skirt", "dress", "overalls", "hoodie", "sweater", "waistcoat", "cardigan", "dungarees"]);
const WORN = new Set([...CLOTHES, "headband", "scarf", "barefoot", "gloves", "tie", "apron", "belt", "socks", "sneakers", "sandals"]);
const clothed = (w: string[]): boolean => w.some((t) => CLOTHES.has(t)) && new Set(w.filter((t) => WORN.has(t))).size >= 2;

export const plainClothes = (text: string): boolean => clothed(words(text));

export function figureOf(text: string): Figure {
  const w = words(text.replace(/[,;.:!?()]/g, ` ${BREAK} `));
  let species: string | undefined;
  for (let i = 0; i < w.length && !species; i++) {
    const t = w[i]!;
    if (w[i + 1] === "'s") continue;
    if (PEOPLE.has(t)) {
      species = "human";
      for (let j = i + 1; j < w.length && w[j] !== BREAK && !PHRASE_END.has(w[j]!); j++) {
        const s = beast(w, j);
        if (s) { species = s; break; }
      }
    } else species = beast(w, i);
  }
  if (!species && clothed(w)) species = "human";
  const f = w.some((t) => FEMALE.has(t)), m = w.some((t) => MALE.has(t));
  const grown = w.some((t) => ADULT.has(t)), young = w.some((t) => CHILD.has(t));
  const folk = folkOf(w);
  return { ...(species ? { species } : {}), ...(f !== m ? { sex: f ? "f" as const : "m" as const } : {}), ...(grown !== young ? { age: grown ? "adult" as const : "child" as const } : {}), ...(folk ? { folk } : {}) };
}

const BREAK = "zzbreak";
const PHRASE_END = new Set(["with", "in", "on", "holding", "carrying", "riding", "wearing", "and", "behind", "from", "beside", "near"]);

function beast(w: string[], i: number): string | undefined {
  const t = w[i]!;
  if (w[i + 1] === "'s" || !SPECIES_OF.has(t) || NOT_HEAD.has(w[i + 1] ?? "") || NOT_AFTER.has(w[i - 1] ?? "") || NOT_AFTER.has(w[i - 2] ?? "")) return undefined;
  return SPECIES_OF.get(t);
}

const assetFigures = new WeakMap<Asset, { head: Figure; words: Set<string> }>();

export function assetFigure(a: Asset): { head: Figure; words: Set<string> } {
  const hit = assetFigures.get(a);
  if (hit) return hit;
  const desc = a.desc.replace(/suits? the [^.;]*archetypes?/gi, "");
  const nw = words(a.name);
  const named = nw.map((t, i) => beast(nw, i)).find((x): x is string => !!x && x !== "human")
    ?? a.roles.map((r) => SPECIES_OF.get(r)).find((x): x is string => !!x && !(a.roles.includes("humanoid") && PEOPLE.has(nw[nw.length - 1] ?? "")));
  const base = figureOf(`${a.name}. ${desc}`);
  const own = named ? { ...base, species: named } : base;
  const head = own.species ? own : { ...figureOf(a.tags.filter((t) => !a.roles.includes(t)).join(" ")), ...(own.sex ? { sex: own.sex } : {}) };
  const out = { head: own.species ? own : head, words: new Set(words(`${a.name}. ${desc}. ${a.tags.join(" ")}`)) };
  assetFigures.set(a, out);
  return out;
}

export function fitsFigure(a: Asset, fig: Figure): boolean {
  const { head, words: aw } = assetFigure(a);
  if (fig.species === "human") {
    if (a.roles.includes("animal") || (head.species && head.species !== "human")) return false;
    if (a.kind === "boss" && !a.roles.includes("humanoid")) return false;
    if (a.kind === "enemy" && !a.roles.includes("humanoid") && head.species !== "human") return false;
  } else if (fig.species) {
    const want = SPECIES[fig.species]!;
    const same = head.species ? head.species === fig.species || want.includes(head.species) : want.some((t) => aw.has(t));
    if (!same) return false;
  }
  if (!fig.species && (fig.sex || fig.age === "adult") && a.kind === "character" && (a.roles.includes("animal") || (head.species && head.species !== "human"))) return false;
  if (fig.folk) {
    const drawn = folkOf(aw);
    if (drawn && drawn !== fig.folk) return false;
  }
  if (fig.sex) {
    const f = [...aw].some((t) => FEMALE.has(t)), m = [...aw].some((t) => MALE.has(t));
    if (fig.sex === "f" ? m && !f : f && !m) return false;
  }
  if (fig.age === "adult" && (a.roles.includes("child") || a.tags.includes("child") || a.tags.includes("kid"))) return false;
  if (fig.age === "child" && a.tags.includes("adult")) return false;
  return true;
}

export const SKIN_TURN = 15;
export const hasSkin = (a: Asset): boolean => a.kind === "character" || a.kind === "creature" || assetFigure(a).head.species === "human";
export const skinHue = (a: Asset, hue: number): number => (hasSkin(a) && Math.abs(hue) > SKIN_TURN ? 0 : hue);

export const isCastSlot = (key: string): boolean => key === "player" || key.startsWith("npc:") || key.startsWith("boss:");

const TITLES: Record<string, string> = {
  mr: "mr", mister: "mr", mrs: "mrs", ms: "ms", miss: "miss", madam: "madam", madame: "madam", dr: "doctor", doc: "doctor", doctor: "doctor",
  lady: "lady", lord: "lord", sir: "sir", dame: "lady", granny: "granny", grandma: "grandma", grandpa: "grandpa", gramps: "grandpa",
  captain: "captain", governor: "governor", mayor: "mayor", professor: "professor", prof: "professor", sheriff: "sheriff", inspector: "inspector",
  king: "king", queen: "queen", prince: "prince", princess: "princess", uncle: "uncle", aunt: "aunt", auntie: "aunt", father: "father",
  mother: "mother", sister: "sister", brother: "brother", officer: "officer", nurse: "nurse", chef: "chef", judge: "judge",
};

export function titleWords(name: string): string {
  return words(name).map((t) => TITLES[t]).filter(Boolean).join(" ");
}

const HE = new Set(["he", "him", "his", "himself"]);
const SHE = new Set(["she", "her", "hers", "herself"]);

export function pronounSex(name: string, own: string[], text: string[], others: string[]): Figure["sex"] {
  let f = 0, m = 0;
  const count = (ws: string[]) => {
    for (const t of ws) {
      if (HE.has(t)) m++;
      else if (SHE.has(t)) f++;
    }
  };
  for (const s of own) count(words(s));
  const re = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  const rivals = others.filter((o) => o && o !== name && !name.includes(o) && !o.includes(name)).map((o) => new RegExp(`\\b${o.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`));
  for (const block of text) {
    for (const s of block.split(/(?<=[.!?])\s+/)) {
      const at = s.search(re);
      if (at < 0 || rivals.some((r) => r.test(s))) continue;
      count(words(s.slice(at + name.length)));
    }
  }
  if (f > m * 2 && f > 0) return "f";
  if (m > f * 2 && m > 0) return "m";
  return undefined;
}

export const namesFigure = (word: string): boolean => SPECIES_OF.has(word) || PEOPLE.has(word);
