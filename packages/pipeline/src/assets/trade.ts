import type { Asset } from "@gen/spec";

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

const TOOLS: Record<string, string> = {
  magnifying: "detective", ladle: "cook", spatula: "cook", whisk: "cook", toque: "cook",
  bow: "archer", quiver: "archer", crossbow: "archer", longbow: "archer",
  pickaxe: "miner", pickax: "miner", wrench: "mechanic", spanner: "mechanic",
  wand: "wizard", spellbook: "wizard", scrubs: "nurse", stethoscope: "doctor",
  laundry: "maid", pitchfork: "farmer", stable: "farmer", velvet: "noble",
  lute: "bard", violin: "musician", guitar: "musician", easel: "painter", sketchbook: "painter", smock: "painter",
  wetsuit: "diver", snorkel: "diver", scuba: "diver", tricorn: "pirate", cutlass: "pirate", anvil: "blacksmith", beekeeping: "beekeeper",
};

const LOOSE = new Set(["guard", "watchman", "sentry", "soldier", "warrior", "trooper", "mercenary", "officer", "sergeant", "ranger", "tracker", "scout",
  "rogue", "steward", "artist", "noble", "explorer", "climber", "dancer", "cooking", "messenger", "healer", "inventor", "tinker", "tinkerer", "herder", "smith", "skipper", "aviator",
  "thief", "burglar", "pickpocket", "smuggler"]);

const GROUP_OF = new Map<string, number>();
TRADES.forEach((g, i) => g.forEach((w) => GROUP_OF.set(w, i)));
for (const [tool, trade] of Object.entries(TOOLS)) GROUP_OF.set(tool, GROUP_OF.get(trade)!);

const isTool = (w: string): boolean => Object.hasOwn(TOOLS, w);
const toks = (s: string): string[] => s.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z]+/g) ?? [];
const one = (w: string): string | undefined => (GROUP_OF.has(w) ? w : w.endsWith("s") && GROUP_OF.has(w.slice(0, -1)) ? w.slice(0, -1) : undefined);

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

export interface Craft {
  group: number;
  word: string;
}
export const craftsOf = (look: string): Craft[] => read(look).map(([group, word]) => ({ group, word }));

const cache = new WeakMap<Asset, Craft[]>();
export function assetCrafts(a: Asset): Craft[] {
  let hit = cache.get(a);
  if (!hit) {
    const named = read(`${a.name} ${a.tags.filter((t) => !a.roles.includes(t)).join(" ")}`);
    const seen = new Set(named.map(([g]) => g));
    const tools = toks(a.desc.replace(/\bbow[- ]?ties?\b/gi, " ")).filter(isTool).map((t): [number, string] => [GROUP_OF.get(t)!, TOOLS[t]!]).filter(([g]) => !seen.has(g));
    cache.set(a, (hit = [...named, ...tools].map(([group, word]) => ({ group, word }))));
  }
  return hit;
}

export const sharesTrade = (a: Asset, crafts: readonly Craft[]): boolean => assetCrafts(a).some((c) => crafts.some((x) => x.group === c.group));

export const otherTrade = (a: Asset, crafts: readonly Craft[]): string | undefined => {
  if (!crafts.length) return undefined;
  const own = assetCrafts(a);
  return own.length && !sharesTrade(a, crafts) ? own[0]!.word : undefined;
};
