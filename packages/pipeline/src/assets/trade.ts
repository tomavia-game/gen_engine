/**
 * The trade a person's look names, by its own words and by its tools and clothes (issue #273).
 *
 * Round D drew an inspector "in a long grey coat, holding a brass magnifying glass" as a line cook, a girl in a
 * "white beekeeper suit" as a hooded archer, and a "human miner" as a dwarf. The kind check (kind.ts) read a
 * person's species and sex and nothing else of the look, so any person fitted any person and a shared colour or
 * garment word decided. The visual plan's trade rule (visuals/trade.ts) reads only the head of the look's first
 * phrase ("slim woman", "tiny round girl" name no trade) and speaks after the pick. A trade is the part of a
 * person's look a picture cannot be wrong about: a ladle is not a magnifying glass.
 *
 * Rules (kind.ts applies them to the hero and the named characters, when they are people):
 * - art of the look's own trade ranks first;
 * - art that shows ANOTHER trade is not the kind (a beekeeper is not drawn by an archer);
 * - art that shows no trade may stand in, and for the hero that stand-in is flagged, so a picture is made for it.
 *
 * A look is read whole (every phrase, and a title such as "Inspector"); art by its name and tags, and by its
 * description for tools. Vague callings (`LOOSE`: a guard, a scout, an explorer) contradict nothing and are not read.
 */
import type { Asset } from "@gen/spec";

/**
 * Trades, in groups of near-synonyms: a pick from the same group as the look's trade is a fair picture of it
 * (a guard for a soldier, a sailor for a dock worker, a mage for a wizard, a scribe for a librarian). Plural and
 * feminine forms are listed where they differ by more than an "s". Left out on purpose, because one word names
 * several trades: "captain" (of a ship, the guard, the police), "clerk" (of a shop, an office, a hotel), "keeper".
 * The table lives here (a module that imports nothing of the pipeline) because two rules read it: the picker's (this
 * file, #273) before a pick is made, and the visual plan's (visuals/trade.ts, stream B) on the pick that ships.
 */
export const TRADES: readonly (readonly string[])[] = [
  ["chef", "cook", "baker", "cooking"],
  ["librarian", "archivist", "scribe", "scholar", "bookkeeper", "professor"],
  ["shepherd", "shepherdess", "herder", "goatherd", "farmer", "farmhand", "rancher", "gardener", "milkmaid"],
  ["sailor", "mariner", "deckhand", "fisherman", "fisher", "angler", "skipper", "dockhand", "docker", "dockworker", "stevedore"],
  ["diver"],
  ["beekeeper", "apiarist"],
  ["ninja", "shinobi"],
  ["samurai", "ronin"],
  ["viking"],
  ["boxer", "wrestler"],
  ["hacker"],
  ["cowboy", "cowgirl", "gunslinger"],
  ["astronaut", "cosmonaut", "cadet"],
  ["guard", "watchman", "sentry", "soldier", "knight", "warrior", "trooper", "mercenary", "squire", "paladin", "crusader"],
  ["officer", "cop", "policeman", "policewoman", "patrolman", "sheriff", "deputy", "constable", "detective", "inspector", "marshal", "investigator", "sergeant"],
  ["merchant", "trader", "shopkeeper", "vendor", "peddler", "pawnbroker", "grocer", "storekeeper"],
  ["innkeeper", "landlady", "landlord", "barkeep", "bartender", "barmaid", "hotelier", "concierge", "receptionist", "bellhop"],
  ["blacksmith", "smith", "armorer", "armourer"],
  ["mechanic", "engineer", "tinker", "tinkerer", "inventor", "clockmaker", "watchmaker", "toymaker"],
  ["doctor", "nurse", "medic", "healer", "physician", "apothecary", "herbalist", "surgeon", "paramedic"],
  ["wizard", "witch", "mage", "sorcerer", "sorceress", "warlock", "alchemist", "magician", "druid"],
  ["priest", "priestess", "monk", "nun", "cleric", "friar", "pilgrim"],
  ["king", "queen", "prince", "princess", "duke", "duchess", "noble", "nobleman", "noblewoman", "emperor", "empress"],
  ["miner", "prospector"],
  ["hunter", "ranger", "trapper", "tracker", "scout", "archer"],
  ["thief", "rogue", "burglar", "pickpocket", "bandit", "smuggler", "outlaw", "pirate", "buccaneer", "corsair"],
  ["driver", "courier", "cabbie", "chauffeur", "trucker", "messenger", "postman", "mailman", "racer", "wheelman"],
  ["pilot", "aviator"],
  ["explorer", "climber", "mountaineer", "archaeologist"],
  ["scientist", "researcher", "chemist"],
  ["teacher", "tutor", "governess"],
  ["painter", "artist"],
  ["musician", "bard", "singer", "minstrel", "dancer"],
  ["tailor", "seamstress", "weaver"],
  ["maid", "butler", "servant", "housekeeper", "valet", "footman", "steward", "washerwoman", "laundress"],
  ["reporter", "journalist"],
];


/**
 * Tools and clothes that belong to one trade, each given as a word of that trade's group. Only words that leave
 * little doubt: "staff", "hat", "apron", "shield", "lantern" and "helmet" are not here.
 */
const TOOLS: Record<string, string> = {
  magnifying: "detective", ladle: "cook", spatula: "cook", whisk: "cook", toque: "cook",
  bow: "archer", quiver: "archer", crossbow: "archer", longbow: "archer",
  pickaxe: "miner", pickax: "miner", wrench: "mechanic", spanner: "mechanic",
  wand: "wizard", spellbook: "wizard", scrubs: "nurse", stethoscope: "doctor",
  laundry: "maid", pitchfork: "farmer", stable: "farmer", velvet: "noblewoman",
  lute: "bard", violin: "musician", guitar: "musician", easel: "painter", sketchbook: "painter", smock: "painter",
  wetsuit: "diver", snorkel: "diver", scuba: "diver", tricorn: "pirate", cutlass: "pirate", anvil: "blacksmith", beekeeping: "beekeeper",
};

/** Callings too vague to contradict a picture, and words that are as often not a trade ("noble steed", "cooking pot"). */
const LOOSE = new Set(["guard", "watchman", "sentry", "soldier", "warrior", "trooper", "mercenary", "officer", "sergeant", "ranger", "tracker", "scout",
  "rogue", "steward", "artist", "noble", "explorer", "climber", "dancer", "cooking", "messenger", "healer", "inventor", "tinker", "tinkerer", "herder", "smith", "skipper", "aviator",
  // What a character did, not what it looks like (an NPC's role text says "suspect and thief").
  "thief", "burglar", "pickpocket", "smuggler"]);

const GROUP_OF = new Map<string, number>();
TRADES.forEach((g, i) => g.forEach((w) => GROUP_OF.set(w, i)));
for (const [tool, trade] of Object.entries(TOOLS)) GROUP_OF.set(tool, GROUP_OF.get(trade)!);

const isTool = (w: string): boolean => Object.hasOwn(TOOLS, w);
const toks = (s: string): string[] => s.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z]+/g) ?? [];
const one = (w: string): string | undefined => (GROUP_OF.has(w) ? w : w.endsWith("s") && GROUP_OF.has(w.slice(0, -1)) ? w.slice(0, -1) : undefined);

/** A text's trades as [group, the word that named it], in the order met. A bow tie is not a bow. */
function read(text: string): [number, string][] {
  const out = new Map<number, string>();
  for (const t of toks(text.replace(/\bbow[- ]?ties?\b/gi, " "))) {
    const w = one(t);
    if (!w || LOOSE.has(w)) continue;
    const g = GROUP_OF.get(w)!;
    if (!out.has(g)) out.set(g, isTool(w) ? TOOLS[w]! : w);
  }
  return [...out];
}

/** The trades a look names: each as its group and the look's own word for it ("inspector"; for a tool, the trade's word). */
export interface Craft {
  group: number;
  word: string;
}
export const craftsOf = (look: string): Craft[] => read(look).map(([group, word]) => ({ group, word }));

const cache = new WeakMap<Asset, Craft[]>();
/** The trades a piece of art shows: trade words in its name and its own tags, tools in its description too. */
export function assetCrafts(a: Asset): Craft[] {
  let hit = cache.get(a);
  if (!hit) {
    // A tag that only repeats a role says how the art plays, not what it shows: a blacksmith who keeps a shop
    // ("merchant") is a blacksmith.
    const named = read(`${a.name} ${a.tags.filter((t) => !a.roles.includes(t)).join(" ")}`);
    const seen = new Set(named.map(([g]) => g));
    const tools = toks(a.desc.replace(/\bbow[- ]?ties?\b/gi, " ")).filter(isTool).map((t): [number, string] => [GROUP_OF.get(t)!, TOOLS[t]!]).filter(([g]) => !seen.has(g));
    cache.set(a, (hit = [...named, ...tools].map(([group, word]) => ({ group, word }))));
  }
  return hit;
}

/** Whether the art shows one of the look's trades. */
export const sharesTrade = (a: Asset, crafts: readonly Craft[]): boolean => assetCrafts(a).some((c) => crafts.some((x) => x.group === c.group));

/** The other trade the art shows when it shows none of the look's ("cook"): the contradiction that refuses it. */
export const otherTrade = (a: Asset, crafts: readonly Craft[]): string | undefined => {
  if (!crafts.length) return undefined;
  const own = assetCrafts(a);
  return own.length && !sharesTrade(a, crafts) ? own[0]!.word : undefined;
};
