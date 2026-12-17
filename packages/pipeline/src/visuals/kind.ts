/**
 * Wrong-kind matches (the visual plan's base-art part; the round's study, finding 7).
 *
 * A text score says how many words a picked asset shares with the look tags; it does not say whether the
 * asset is the same KIND of thing. The study's open worlds shipped a 1930s patrolman drawn as a kobold, a
 * gangster drawn as a police officer, a man in a white suit drawn as a molten golem, a hover-bike drawn as
 * a bubble car, sky-goats drawn as horses, and one boss with two looks, all with scores the picker
 * accepted. This file judges a resolved slot against what the spec says the thing is, offline, from the
 * need's look words and the asset's roles, tags, name and description:
 *
 *   nature    a person, an animal (and which), a machine, a spirit or a monster: a person drawn as
 *             anything else, or an animal drawn as another animal, is the wrong kind
 *   law       a police officer for a character the spec does not make law, or a gangster for a cop
 *   setting   a fantasy, tribal or space figure (or a pirate ship) in a modern game; a space figure in a
 *             game that names nothing from space
 *   vehicle   a law vehicle without police art; a bike, truck, boat or ridden animal drawn as another shape
 *   object    an item or weapon of one class drawn as another (a revolver as a sword, a crate as a loaf)
 *   one look  one character (an NPC and a boss with the same name) drawn with two different assets
 *
 * Pure and deterministic; a few milliseconds a game. It reads no pick internals, so it runs on any stored
 * bundle (scripts/visual-plan.ts --bundle) as well as inside the pipeline. The picker itself is stream I's
 * (assets/offline.ts, assets/open.ts); this is the report's check, not a second picker.
 */
import type { Asset, GameSpec } from "@gen/spec";
import { openTables } from "@gen/spec";
import { figureOf, fitsFigure } from "../assets/figure";
import { fitsKind, kindOf, mismatchReason, tradeMissing } from "../assets/kind";
import type { SlotNeed } from "../assets/slots";

/** What a slot's need says, as far as this check needs it. */
export interface KindNeed {
  key: string;
  kind: string;
  text: string;
}

export interface KindContext {
  /** The game is set in a modern or period city (a city open world, or modern words in its text). */
  modern: boolean;
  /** The game names space, aliens, robots or the future: space figures belong. */
  scifi: boolean;
  /** Vehicle id to its kind and whether it is a law vehicle. */
  vehicles: Map<string, { kind: string; siren: boolean }>;
  /** Slot key to the other slot keys of the same character (an NPC and a boss of one name). */
  sameCharacter: Map<string, string[]>;
}

const words = (text: string): string[] => text.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z]+/g) ?? [];

/* ------------------------------------------------------------------ nature */

/** Animal words to a species key. Kept here (not in figure.ts, which the picker owns) so the check can grow without moving the picker. */
const ANIMALS: Record<string, string[]> = {
  cat: ["cat", "cats", "kitten", "kitty", "tabby", "feline", "tomcat", "lynx"],
  dog: ["dog", "dogs", "puppy", "pup", "hound", "canine", "corgi", "terrier"],
  fox: ["fox", "foxes", "vixen"],
  wolf: ["wolf", "wolves"],
  rabbit: ["rabbit", "rabbits", "bunny", "hare", "hares"],
  bird: ["bird", "birds", "crow", "raven", "sparrow", "robin", "parrot", "chick", "pigeon", "hawk", "eagle", "owl", "duck", "penguin", "chicken", "hen", "rooster", "gull", "seagull", "quail", "pheasant", "roc", "goose", "heron", "stork", "crane", "swan", "magpie", "finch"],
  mouse: ["mouse", "mice", "rat", "rats", "rodent", "hamster"],
  bear: ["bear", "bears", "cub", "panda"],
  weasel: ["marten", "weasel", "ferret", "stoat", "mink", "otter"],
  frog: ["frog", "frogs", "toad"],
  turtle: ["turtle", "tortoise"],
  pig: ["pig", "piglet", "boar", "hog", "swine"],
  deer: ["deer", "fawn", "stag", "elk", "reindeer", "moose"],
  goat: ["goat", "goats", "kid", "billy"],
  sheep: ["sheep", "lamb", "lambs", "ewe", "ram"],
  horse: ["horse", "horses", "pony", "stallion", "mare", "colt", "foal"],
  cattle: ["cow", "cows", "ox", "oxen", "bull", "cattle", "yak", "bison", "buffalo"],
  lizard: ["lizard", "gecko", "iguana", "chameleon", "salamander"],
  snake: ["snake", "serpent", "viper", "cobra"],
  fish: ["fish", "shark", "octopus", "squid", "crab", "ray", "manta", "eel", "whale", "dolphin"],
  insect: ["bee", "beetle", "ant", "spider", "moth", "butterfly", "insect", "wasp"],
  monkey: ["monkey", "ape", "gorilla", "chimp"],
  squirrel: ["squirrel", "chipmunk"],
  camel: ["camel", "llama", "alpaca"],
  dragon: ["dragon", "drake", "wyvern"],
};
const ANIMAL_OF = new Map<string, string>();
for (const [k, ws] of Object.entries(ANIMALS)) for (const w of ws) if (!ANIMAL_OF.has(w)) ANIMAL_OF.set(w, k);
// "kid" is far more often a child than a young goat.
ANIMAL_OF.delete("kid");
ANIMAL_OF.delete("billy");

const MACHINE = new Set(["robot", "robots", "android", "automaton", "droid", "mech", "bot", "cyborg", "drone", "drones", "turret", "machine", "construct", "golem", "statue", "scarecrow"]);
const SPIRIT = new Set(["spirit", "spirits", "ghost", "phantom", "specter", "spectre", "wraith", "wisp", "elemental", "cloud", "puff", "storm"]);
const MONSTER = new Set(["slime", "blob", "jelly", "kobold", "goblin", "imp", "demon", "troll", "ogre", "orc", "alien", "skeleton", "zombie", "monster", "beast", "gremlin", "mushroom", "ooze", "lich"]);
const PEOPLE = new Set([
  "person", "human", "girl", "boy", "man", "woman", "men", "women", "kid", "child", "children", "teen", "lady", "guy", "gentleman", "lad", "lass", "youth",
  "knight", "wizard", "witch", "soldier", "princess", "prince", "king", "queen", "farmer", "pirate", "ninja", "detective", "driver", "courier", "mechanic",
  "doctor", "nurse", "officer", "cop", "cops", "monk", "priest", "grandma", "grandpa", "granny", "mother", "father", "brother", "sister", "chef",
  "thug", "thugs", "gangster", "mobster", "gunman", "hitman", "dockhand", "docker", "worker", "watchman", "guard", "guards", "patrolman", "policeman",
  "shepherd", "trader", "merchant", "keeper", "hermit", "governor", "chief", "clerk", "dealer", "owner", "rider", "captain", "boss", "pawnbroker",
  "bruiser", "dockworker", "member", "bartender", "shopkeeper", "vendor", "sailor", "fisherman", "miner", "smith", "blacksmith", "hunter", "ranger", "thief", "bandit",
  "mayor", "sheriff", "deputy", "agent", "spy", "nun", "elder", "uncle", "aunt", "student", "teacher", "scientist", "engineer", "pilot", "warden",
  "marksman", "sniper", "trooper", "gunner", "enforcer", "henchman", "goon", "crook", "smuggler", "baker", "butcher", "tailor",
]);

export type Nature = { k: "human" } | { k: "animal"; species: string } | { k: "machine" } | { k: "spirit" } | { k: "monster" };

/** What the need's look words say the thing is: the first word that names a nature (the head of the description). */
export function needNature(text: string): Nature | undefined {
  const w = words(text);
  for (let i = 0; i < w.length; i++) {
    const t = w[i]!;
    // "a girl with a goat", "riding a horse": the animal is not the character.
    if (["with", "riding", "carrying", "holding", "and"].includes(w[i - 1] ?? "") || ["with", "riding", "carrying", "holding", "and"].includes(w[i - 2] ?? "")) continue;
    // "goat hoof charm", "fox mask": a worn or carried thing.
    if (["mask", "masked", "hoof", "skull", "fur", "feather", "feathers", "charm", "costume", "plush", "badge", "crest", "print", "tail", "ears", "hat", "tattoo", "tat", "emblem", "logo", "pin", "head"].includes(w[i + 1] ?? "")) continue;
    if (PEOPLE.has(t)) return { k: "human" };
    const sp = ANIMAL_OF.get(t);
    if (sp) return { k: "animal", species: sp };
    if (MACHINE.has(t)) return { k: "machine" };
    // "cloud sheep", "storm goat": a weather word naming an animal's kind, not a spirit.
    if (SPIRIT.has(t) && !ANIMAL_OF.has(w[i + 1] ?? "") && !ANIMAL_OF.has((w[i + 1] ?? "").replace(/s$/, ""))) return { k: "spirit" };
    if (MONSTER.has(t)) return { k: "monster" };
  }
  return undefined;
}

/** What an asset depicts, from its roles first (the library's own classing), then its name and tags. */
export function assetNature(a: Asset): Nature | undefined {
  const r = new Set(a.roles);
  const t = new Set([...words(a.name), ...a.tags.flatMap(words)]);
  const has = (s: Set<string>) => [...t].some((x) => s.has(x));
  const species = () => [...words(a.name), ...a.tags.flatMap(words)].map((x) => ANIMAL_OF.get(x)).find(Boolean);
  if (r.has("animal") || r.has("creature")) {
    const sp = species();
    // A sheep villager in a shawl is still a sheep.
    if (sp) return { k: "animal", species: sp };
  }
  if (r.has("robot") || r.has("construct") || r.has("machine") || has(MACHINE)) return { k: "machine" };
  if (r.has("alien") || t.has("alien")) return { k: "monster" };
  if (r.has("spirit") || r.has("ghost") || r.has("elemental") || has(SPIRIT)) return { k: "spirit" };
  if (has(MONSTER) || r.has("slime")) return { k: "monster" };
  const sp = species();
  if (sp && !has(PEOPLE)) return { k: "animal", species: sp };
  if (r.has("humanoid") || r.has("npc") || r.has("hero") || has(PEOPLE)) return { k: "human" };
  return undefined;
}

const natureName = (n: Nature) => (n.k === "animal" ? `a ${n.species}` : n.k === "human" ? "a person" : `a ${n.k}`);

/** A nature mismatch, or undefined. Monsters, spirits and machines blur into each other; people and animals do not. */
function natureMismatch(want: Nature | undefined, got: Nature | undefined): string | undefined {
  if (!want || !got) return undefined;
  if (want.k === "human" && got.k !== "human") return `a person drawn as ${natureName(got)}`;
  if (want.k === "animal") {
    if (got.k === "animal" && got.species !== want.species) return `${natureName(want)} drawn as ${natureName(got)}`;
    if (got.k === "human") return `${natureName(want)} drawn as a person`;
    return undefined;
  }
  if (got.k === "human" && (want.k === "machine" || want.k === "spirit" || want.k === "monster")) return `${natureName(want)} drawn as a person`;
  if (got.k === "animal" && (want.k === "machine" || want.k === "spirit")) return `${natureName(want)} drawn as ${natureName(got)}`;
  return undefined;
}

/* --------------------------------------------------------------------- law */

const LAW_NEED = new Set(["cop", "cops", "police", "policeman", "patrolman", "officer", "officers", "detective", "sheriff", "deputy", "marshal", "trooper", "constable", "riot", "warden", "guard", "guards", "security", "soldier", "agent", "lawman", "inspector", "sergeant", "enforcer"]);
const CRIME_NEED = new Set(["thug", "thugs", "gangster", "mobster", "gunman", "hitman", "henchman", "goon", "criminal", "gang", "bandit", "smuggler", "outlaw", "crook", "bootlegger", "racketeer"]);
const isLawAsset = (a: Asset) => a.roles.includes("law") || a.roles.includes("police");
const isCrimeAsset = (a: Asset) => a.roles.includes("criminal") || a.roles.includes("gang");

function lawMismatch(text: string, a: Asset): string | undefined {
  const w = new Set(words(text));
  const law = [...w].some((x) => LAW_NEED.has(x));
  const crime = [...w].some((x) => CRIME_NEED.has(x));
  if (isLawAsset(a) && !law && (crime || [...w].some((x) => PEOPLE.has(x)))) return crime ? "a gangster drawn as a police officer" : "drawn as a police officer";
  if (isCrimeAsset(a) && law && !crime) return "law drawn as a gangster";
  return undefined;
}

/* ----------------------------------------------------------------- setting */

const FANTASY_ASSET = new Set(["fantasy", "medieval", "tribal", "jungle", "kobold", "elf", "dwarf", "castle", "dungeon", "crypt", "pirate", "villager"]);
const SPACE_ASSET = new Set(["alien", "space", "scifi", "spaceship"]);
const MODERN_TEXT = /\b(neon|cyber\w*|sci-?fi|futur\w*|megacity|corporate|modern|skyscraper\w*|city|cities|downtown|street|streets|police|cops?|gangsters?|mob|mafia|19[0-9]0s|20[0-9]0s|car|cars|gun|guns|pistol|revolver)\b/;
const SCIFI_TEXT = /\b(space|alien\w*|sci-?fi|robot\w*|android\w*|cyber\w*|futur\w*|hover\w*|laser\w*|starship|galaxy|planet\w*|mech\w*|drone\w*|neon)\b/;

function settingMismatch(a: Asset, ctx: KindContext): string | undefined {
  const marks = new Set([...a.roles, ...a.tags.flatMap(words), ...a.biomes]);
  if (!ctx.scifi && [...marks].some((m) => SPACE_ASSET.has(m))) return "a space or alien figure in a game with no space in it";
  // A modern asset that also says "fantasy" (a cozy modern shop) is not a fantasy figure.
  if (ctx.modern && !marks.has("modern") && !marks.has("scifi") && [...marks].some((m) => FANTASY_ASSET.has(m))) return "a fantasy figure in a modern setting";
  return undefined;
}

/* ---------------------------------------------------------------- vehicles */

const BIKE = new Set(["bike", "motorbike", "motorcycle", "scooter", "moped", "chopper", "bicycle", "cycle"]);
const TRUCK = new Set(["truck", "lorry", "hauler", "flatbed", "cargo", "tanker", "semi"]);
const PICKUP = new Set(["pickup"]);
const BOAT = new Set(["boat", "skiff", "launch", "ship", "sloop", "yacht", "raft", "barge", "canoe", "ferry", "sail", "dinghy", "trawler", "tug"]);
const CAR = new Set(["car", "sedan", "coupe", "hatchback", "roadster", "cab", "taxi", "cruiser", "limo", "limousine", "wagon", "jeep"]);
const vshape = (w: string[]): string[] => {
  const out = new Set<string>();
  for (const x of w) {
    if (BIKE.has(x)) out.add("bike");
    if (TRUCK.has(x)) out.add("truck");
    if (PICKUP.has(x)) out.add("pickup");
    if (BOAT.has(x)) out.add("boat");
    if (CAR.has(x)) out.add("car");
    const sp = ANIMAL_OF.get(x);
    if (sp) out.add(`animal:${sp}`);
  }
  return [...out];
};

/** Vehicle kinds that are an animal or drawn by one: no era and no police paint applies to them. */
export const isBeastVehicle = (kind: string | undefined): boolean => kind === "mount" || kind === "cart";

/** The law's part of a vehicle check, which the picker does not judge: a siren vehicle needs police markings. */
function lawVehicleMismatch(need: KindNeed, a: Asset, ctx: KindContext): string | undefined {
  const v = ctx.vehicles.get(need.key.slice("vehicle:".length));
  return v?.siren && !(a.roles.includes("police") || a.roles.includes("siren") || a.roles.includes("law")) ? "a law vehicle drawn without police markings" : undefined;
}

function vehicleMismatch(need: KindNeed, a: Asset, ctx: KindContext): string | undefined {
  const id = need.key.slice("vehicle:".length);
  const v = ctx.vehicles.get(id);
  if (v?.siren && !isBeastVehicle(v.kind) && !(a.roles.includes("police") || a.roles.includes("siren") || a.roles.includes("law"))) return "a law vehicle drawn without police markings";
  const want = vshape(words(need.text));
  const got = new Set(vshape([...words(a.name), ...a.tags.flatMap(words), ...a.roles]));
  // The asset's own body: a pickup carries "truck" too, but it is not a cargo truck.
  if (got.has("pickup")) got.delete("truck");
  for (const s of ["animal", "bike", "boat", "truck"] as const) {
    const w = want.find((x) => x === s || x.startsWith(`${s}:`));
    if (!w) continue;
    if (got.has(w)) continue;
    if (s === "animal") return `${w.slice(7) === "goat" ? "a goat" : `a ${w.slice(7)}`} ridden, drawn as ${[...got].find((g) => g.startsWith("animal:"))?.slice(7) ?? "another vehicle"}`;
    if (s === "truck" && got.has("pickup")) return "a cargo truck drawn as a pickup";
    if (s === "bike" && want.includes("car")) continue;
    return `a ${s} drawn as ${got.has("car") ? "a car" : got.has("bike") ? "a bike" : got.has("boat") ? "a boat" : "another shape"}`;
  }
  return undefined;
}

/* ------------------------------------------------------------ items, weapons */

const OBJECT_CLASSES: Record<string, string[]> = {
  gun: ["gun", "guns", "pistol", "revolver", "rifle", "shotgun", "smg", "blaster", "carbine", "musket", "handgun", "submachine"],
  blade: ["sword", "shortsword", "dagger", "knife", "blade", "sabre", "saber", "katana", "cutlass", "machete"],
  staff: ["staff", "crook", "wand", "rod", "cane", "scepter", "sceptre"],
  fist: ["knuckles", "knuckle", "fists", "fist"],
  bomb: ["bomb", "bombs", "grenade", "grenades", "firebomb", "molotov", "dynamite", "explosive"],
  bottle: ["bottle", "bottles", "flask", "flasks", "vial", "jar"],
  book: ["book", "ledger", "tome", "journal", "diary", "notebook", "spellbook"],
  food: ["bread", "loaf", "pie", "bun", "meat", "cake", "apple", "cheese", "stew", "soup", "roast", "sandwich", "berry", "berries", "fish"],
  crate: ["crate", "crates", "box", "chest", "barrel", "case", "footlocker", "trunk"],
  bell: ["bell", "bells", "chime", "chimes"],
  vehicle: ["bike", "car", "motorbike", "truck", "boat", "skiff"],
  gem: ["shard", "gem", "crystal", "jewel", "pearl", "diamond", "ruby", "emerald"],
  boots: ["boots", "boot", "shoes", "sneakers"],
  key: ["key", "keycard", "keys"],
  figurine: ["figurine", "statue", "idol"],
};
const CLASS_OF = new Map<string, string>();
for (const [k, ws] of Object.entries(OBJECT_CLASSES)) for (const w of ws) if (!CLASS_OF.has(w)) CLASS_OF.set(w, k);

const classesOf = (w: string[]): Set<string> => new Set(w.map((x) => CLASS_OF.get(x)).filter((x): x is string => !!x));

/** The class the need names: its name's words first (an item's name is what it is), then the rest. */
function needClass(text: string, name: string): string | undefined {
  for (const x of words(name).reverse()) {
    const c = CLASS_OF.get(x);
    if (c) return c;
  }
  for (const x of words(text)) {
    const c = CLASS_OF.get(x);
    if (c) return c;
  }
  return undefined;
}

function objectMismatch(need: KindNeed, name: string, a: Asset): string | undefined {
  const want = needClass(need.text, name);
  if (!want) return undefined;
  const got = classesOf([...words(a.name), ...a.tags.flatMap(words), ...a.roles]);
  if (!got.size || got.has(want)) return undefined;
  // A fire bottle drawn as a firebomb bottle, a flask as a bottle: close enough.
  if ((want === "bottle" && got.has("bomb")) || (want === "bomb" && got.has("bottle"))) return undefined;
  return `a ${want} drawn as a ${[...got][0]}`;
}

/** The sex a compound word in an asset's name says ("businesswoman", "salesman"), which figure.ts reads as one unknown word. */
function compoundSex(a: Asset): "f" | "m" | undefined {
  const w = [...words(a.name), ...a.tags.flatMap(words)];
  const f = w.some((x) => /(woman|women|girl|lady|wife|mother|queen)$/.test(x) && x.length > 5);
  const m = w.some((x) => /(?<!wo)(man|men)$/.test(x) && x.length > 4 && !/(woman|women)$/.test(x));
  return f && !m ? "f" : m && !f ? "m" : undefined;
}

/* ------------------------------------------------------------------ public */

/** The game-wide facts the check reads. */
export function kindContext(spec: GameSpec): KindContext {
  const text = [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.meta.tone, spec.player.look.tags, ...spec.regions.map((r) => `${r.name} ${r.biome}`)].join(" ").toLowerCase();
  const family = spec.open?.family;
  const modern = family === "city" || family === "both" || (MODERN_TEXT.test(text) && !/\b(fantasy|medieval|castle|kingdom|dragon|wizard)\b/.test(text));
  const vehicles = new Map(openTables(spec).vehicles.map((v) => [v.id, { kind: v.kind, siren: !!v.siren }]));
  const sameCharacter = new Map<string, string[]>();
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, " ").trim();
  for (const n of spec.npcs) {
    const others = spec.bosses.filter((b) => b.id === n.id || norm(b.name) === norm(n.name)).map((b) => `boss:${b.id}`);
    if (others.length) sameCharacter.set(`npc:${n.id}`, others);
  }
  return { modern, scifi: SCIFI_TEXT.test(text), vehicles, sameCharacter };
}

/**
 * The picker's verdict on a slot's asset (assets/kind.ts): `judged` is false when the look's words name no kind
 * the picker knows, and then this file's own lexicon is the only opinion there is.
 */
export function pickerVerdict(need: KindNeed, a: Asset): { judged: boolean; why?: string } {
  const k = kindOf({ prefer: [], world: false, genPriority: 0, ...need } as SlotNeed);
  if (!k) return { judged: false };
  if (!fitsKind(a, k)) return { judged: true, why: mismatchReason(a, k) };
  // The hero whose trade no library art shows (#273): the picker flags its stand-in, and the report says so in its words.
  const standIn = tradeMissing(need as SlotNeed, a, k);
  return standIn ? { judged: true, why: standIn } : { judged: true };
}

/** Which check found a wrong kind: the picker's judge, this file's own lexicon (only where the picker has no opinion), or one of the three this file adds. */
export type KindJudge = "picker" | "lexicon" | "law" | "setting" | "look";

/** `wrongKind` with the check that found it. */
export function wrongKindBy(need: KindNeed, a: Asset | undefined, ctx: KindContext, name = "", assetOf?: (key: string) => string | undefined): { why: string; by: KindJudge } | undefined {
  if (!a) return undefined;
  const head = need.key.split(":")[0]!;
  const hit = (why: string | undefined, by: KindJudge) => (why ? { why, by } : undefined);
  // One judge of kind: the picker's (assets/kind.ts). Where it knows what kind the look names, its verdict is the
  // answer to "is this the right kind of thing" (body, species, sex, vehicle role, kind of object), and this file
  // never says otherwise. It adds only what the picker does not judge: the setting, the law, one look for one character.
  const picker = pickerVerdict(need, a);
  if (picker.judged && picker.why) return { why: picker.why, by: "picker" };
  if (head === "vehicle") {
    // A ridden animal or a cart is the same thing in every era: a horse in a frontier town is no "fantasy figure in
    // a modern setting", and a posse's horse carries no police markings (round C, Dust and Iron: five mounts and a
    // wagon were called the wrong kind for those two reasons). The law and the setting speak of motor vehicles.
    const beast = isBeastVehicle(ctx.vehicles.get(need.key.slice("vehicle:".length))?.kind);
    return hit(picker.judged ? undefined : vehicleMismatch(need, a, ctx), "lexicon") ?? (beast ? undefined : hit(lawVehicleMismatch(need, a, ctx), "law") ?? hit(settingMismatch(a, ctx), "setting"));
  }
  if (head === "item" || head === "weapon") return hit(picker.judged ? undefined : objectMismatch(need, name, a), "lexicon");
  if (head === "projectile" || head === "portrait") return undefined;
  if (["player", "enemy", "boss", "npc", "ped", "creature"].includes(head)) {
    const own = need.text.replace(/^[^:]{1,40}:\s*/, "");
    const nature = needNature(own);
    const fig = figureOf(own);
    // The picker's own sex check (figure.ts), applied to every person, not only the cast.
    const sex = nature?.k === "human" && fig.sex && (!fitsFigure(a, { sex: fig.sex }) || compoundSex(a) === (fig.sex === "f" ? "m" : "f")) ? `a ${fig.sex === "f" ? "woman" : "man"} drawn as a ${fig.sex === "f" ? "man" : "woman"}` : undefined;
    const why = hit(picker.judged ? undefined : natureMismatch(nature, assetNature(a)) ?? sex, "lexicon") ?? hit(lawMismatch(own, a), "law") ?? hit(settingMismatch(a, ctx), "setting");
    if (why) return why;
    const twins = ctx.sameCharacter.get(need.key);
    if (twins && assetOf) {
      for (const t of twins) {
        const other = assetOf(t);
        if (other && other !== a.id) return { why: `one character with two looks (${t} is ${other})`, by: "look" };
      }
    }
  }
  return undefined;
}

/**
 * Why the asset picked for a slot is the wrong kind of thing, or undefined when it is not. `name` is the
 * thing's own name (an item's or a vehicle's), read before its look words.
 */
export function wrongKind(need: KindNeed, a: Asset | undefined, ctx: KindContext, name = "", assetOf?: (key: string) => string | undefined): string | undefined {
  return wrongKindBy(need, a, ctx, name, assetOf)?.why;
}
