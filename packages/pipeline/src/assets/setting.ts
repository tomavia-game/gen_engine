/**
 * The setting of an open world, as one word the art library tags its themed sets with
 * (feedback round, stream I): `frontier`, `medieval`, `wasteland`, `snow`, `tropical`,
 * `scifi`, `haunted` or `modern`.
 *
 * Biome ids are shared between settings: `desert` is a frontier town and a wasteland,
 * `village` a medieval hamlet and a ranch town, `city` a modern old town and a medieval
 * capital. So set pieces, townsfolk, hostile kinds and rides carry their setting as a role,
 * and the resolver prefers the role of the game's setting. The setting is read from the
 * regions' biomes and from the words of the game; when neither says anything clear it is
 * undefined and every slot resolves as it did before the themed art existed.
 */
import type { GameSpec } from "@gen/spec";

export type Setting = "frontier" | "medieval" | "wasteland" | "snow" | "tropical" | "scifi" | "haunted" | "modern";

export const SETTINGS: Setting[] = ["frontier", "medieval", "wasteland", "snow", "tropical", "scifi", "haunted", "modern"];

/** How much a region of a biome speaks for a setting. */
const BIOME_VOTES: Record<string, Partial<Record<Setting, number>>> = {
  downtown: { modern: 2 }, suburbs: { modern: 2 }, harbor: { modern: 1 }, city: { modern: 0.5, medieval: 0.5 },
  factory: { modern: 0.5, wasteland: 0.5 },
  castle: { medieval: 2 }, village: { medieval: 0.5, frontier: 0.5 }, dungeon: { medieval: 0.5 }, temple: { medieval: 0.5 },
  desert: { frontier: 1, wasteland: 1 }, ruins: { wasteland: 0.5 }, volcano: { wasteland: 0.5 },
  snow: { snow: 2 }, mountain: { snow: 0.25 },
  beach: { tropical: 1.5 }, jungle: { tropical: 1.5 }, underwater: { tropical: 0.5 },
  space_station: { scifi: 2 }, lab: { scifi: 1 }, alien: { scifi: 2 },
  haunted: { haunted: 2 }, crypt: { haunted: 1 }, swamp: { haunted: 0.5 },
};

/** Words of the game that name a setting outright; one hit outweighs a region. */
const WORDS: [Setting, RegExp][] = [
  ["frontier", /\b(frontier|western|wild west|outlaws?|sheriff|saloon|cowboys?|ranch\w*|gunslingers?|prospectors?|stagecoach|homestead\w*|bounty hunter)\b/],
  ["medieval", /\b(medieval|kingdoms?|knights?|castles?|feudal|peasants?|squires?|realm|crown|throne|barons?|duke|duchess|jousting)\b/],
  ["wasteland", /\b(wasteland\w*|apocalyp\w*|post-apocalyp\w*|scrap\w*|raiders?|scaveng\w*|irradiated|bunkers?|survivors? of the)\b/],
  ["snow", /\b(snow\w*|frozen|arctic|winter\w*|tundra|glaciers?|blizzards?|ice-?bound|frost\w*)\b/],
  ["tropical", /\b(tropical|archipelago|pirates?|lagoons?|reefs?|atoll|castaways?)\b/],
  ["scifi", /\b(colony|colonies|colonists?|alien\w*|futuristic|cyber\w*|androids?|orbital|starships?|space ?ships?|spacecraft|spaceports?|spacesuits?|outer space|deep space|space stations?|moon base|mars|sci-?fi|science fiction|megacity|holograms?)\b/],
  ["haunted", /\b(haunted|ghosts?|spooky|cursed|undead|graveyards?|witch\w*|vampires?|gothic|eerie|ghouls?)\b/],
  ["modern", /\b(modern|police|cops?|gangs?|gangsters?|heists?|taxis?|mafia|cartels?|skyscrapers?|corporate|detectives?|nightclubs?|subway|smugglers?|street rac\w+|race ?cars?|highway patrol|highways?|motorbikes?|motorcycles?|speedway|drag rac\w+)\b/],
];

/**
 * Words that lean towards a setting but turn up just as often in a present-day game (review A2: "neon-lit streets",
 * "a brighter future", "a parking space", "save the planet"). They add a little to the setting's score, less than
 * one street district, and never count as the game naming it: they cannot break a tie, and they cannot carry a
 * setting the biomes do not already speak for.
 */
const HINTS: [Setting, RegExp][] = [
  ["scifi", /\b(neon|futures?|space|planets?)\b/],
];

// The game's own description of itself. The tone line is left out: "a mild spooky edge at night" is a mood, not a place.
const ownWords = (spec: GameSpec) => [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.player.look.tags].join(" ").toLowerCase();

function namedSettings(spec: GameSpec): Set<Setting> {
  const words = ownWords(spec);
  const named = new Set<Setting>();
  for (const [s, re] of WORDS) if (re.test(words)) named.add(s);
  // A game set aboard a station names science fiction as plainly as any word on the list ("a neon ring station").
  if (onStation(spec)) named.add("scifi");
  return named;
}

/** The score of a word that names a setting, and of one that only hints at it. */
const NAMED = 3;
const HINTED = 1;

const AGES: Setting[] = ["frontier", "medieval", "wasteland", "scifi", "modern"];

export function otherAges(spec: GameSpec): Setting[] {
  const own = settingOf(spec);
  if (!own || !AGES.includes(own) || !namedSettings(spec).has(own)) return [];
  return AGES.filter((s) => s !== own && !(own === "scifi" && s === "modern"));
}

export function settingOf(spec: GameSpec): Setting | undefined {
  // Aboard a station nothing outvotes science fiction (#146): a ring station whose six districts are written as city,
  // harbor and downtown had hull walls and metal decks but the modern city's people and cars.
  if (onStation(spec)) return "scifi";
  const score = new Map<Setting, number>();
  const add = (s: Setting, n: number) => score.set(s, (score.get(s) ?? 0) + n);
  for (const r of spec.regions) for (const [s, n] of Object.entries(BIOME_VOTES[r.biome] ?? {})) add(s as Setting, n);
  const words = ownWords(spec);
  const named = namedSettings(spec);
  for (const s of named) add(s, NAMED);
  for (const [s, re] of HINTS) if (!named.has(s) && re.test(words)) add(s, HINTED);
  const ranked = [...score].sort((a, b) => b[1] - a[1]);
  const best = ranked[0];
  // On a tie, the one setting the game's own words name wins over what only its biomes (and hints) suggest (#146).
  // Only a named setting can win this way: a stray "neon" or "future" in a present-day city game is a hint, so it
  // never takes the tie from the modern city its districts vote for (review A2).
  if (best && ranked[1] && ranked[1][1] >= best[1]) {
    const tied = ranked.filter((r) => r[1] >= best[1] && named.has(r[0]));
    if (tied.length === 1 && best[1] >= 2) return tied[0]![0];
  }
  // Needs more than one stray region, and a clear lead: a tie says nothing.
  if (!best || best[1] < 2 || (ranked[1] && ranked[1][1] >= best[1])) return undefined;
  // Biomes alone decide only when they are a good part of the world: one haunted district in six does not make a haunted game.
  if (!named.has(best[0]) && best[1] <= spec.regions.length * 0.4) return undefined;
  return best[0];
}

/**
 * A game set aboard a station, a ship or a base in space (#146: "a rain-soaked orbital ring station" was drawn as a
 * red-brick old town). Its streets are decks: the street biomes draw the space station kit (hull and module
 * facades, metal decks) and its street furniture. Only words that leave no doubt, in the game's description of itself.
 *
 * What leaves no doubt (review A3): a place that is in orbit by its name ("space station", "ring station",
 * "orbital habitat", "asteroid colony"), or being aboard a ship that flies in space. Not a word that only sounds
 * like space: a "Lone Star station" or "Star City" is a frontier stop or a town, an "orbital strike" is a weapon,
 * a passing "spaceship" is a toy or a poster, a "Mars colony" or "moon base" stands on ground and may be a fantasy.
 */
const STATION = new RegExp([
  String.raw`\b(?:space|orbital|orbiting|asteroid|deep[- ]space)[ -](?:stations?|habitats?|colon(?:y|ies)|ports?|docks?)\b`,
  // A ring alone is not orbit: a city on a ring by the sea has ring docks and a ring port. Only a ring station or habitat is.
  String.raw`\bring[ -](?:stations?|habitats?)\b`,
  String.raw`\bspace ?ports?\b`,
  String.raw`\b(?:aboard|on board|onboard) (?:a|an|the)(?: [\w-]+){0,3} (?:starship|space ?ship|spacecraft)\b`,
  String.raw`\b(?:generation ship|space elevator)s?\b`,
].join("|"));
/** Whether a piece of the game's text (any case) places it aboard a station or a ship in space. */
export function namesStation(text: string): boolean {
  return STATION.test(text.toLowerCase());
}

export function onStation(spec: GameSpec): boolean {
  return namesStation([spec.meta.title, spec.meta.tagline, spec.meta.synopsis].join(" "));
}

const OPEN_SKY = new Set(["meadow", "forest", "autumn_woods", "farm", "village", "city", "beach", "mountain", "swamp", "jungle", "snow", "desert", "ruins", "castle", "temple", "sky_islands", "haunted", "candyland", "alien", "volcano", "space_station", "factory", "harbor", "suburbs", "downtown"]);
const OUTSIDE = /\b(planets?|moons?|surface|outside|outdoors?|asteroids?|craters?|valleys?|islands?|jungle planet|canyons?|plains?|landing site|crash site|outer hull|exterior|solar arrays?|spacewalk)\b/;
const INSIDE = /\b(bunkers?|cargo holds?|engine rooms?|crew quarters|submarines?|lower decks?|hydroponics)\b/;

export function indoorBackdrop(spec: GameSpec, biome: string, depth: string | undefined): string | undefined {
  if (spec.open || !OPEN_SKY.has(biome)) return undefined;
  const here = spec.regions.filter((r) => r.biome === biome);
  if (!here.length || here.some((r) => OUTSIDE.test(r.name.toLowerCase()))) return undefined;
  if (!onStation(spec) && !here.every((r) => INSIDE.test(r.name.toLowerCase()))) return undefined;
  return depth === "near" ? "space_station" : depth === "mid" && biome === "factory" ? "factory" : "lab";
}

/**
 * The era of a game whose words name a period before the present day (#89): "1930s harbour noir",
 * "prohibition", "gaslight", "Victorian". Separate from the setting on purpose: a 1930s city is still a
 * `modern`-family city for its townsfolk and places until period art exists, and only plainly
 * present-day art (a hatchback, a vending machine) gives way to what fits as well. The tone line counts
 * here, unlike for the setting: a decade is a fact about the place, not a mood. A neon or far-future
 * "noir" is not a period.
 */
const PERIOD = /\b(18\d0s|19[0-5]0s|(?:roaring )?twenties|thirties|forties|prohibition|bootleg\w*|speakeas\w*|noir|gaslight|gas-lit|gaslit|victorian|edwardian|steampunk|art deco|jazz age|depression-era|great depression)\b/;
const NOT_PERIOD = /\b(neon|cyber\w*|sci-?fi|science fiction|futur\w*|space|android\w*|hologram\w*|synthwave)\b/;

export function eraOf(spec: GameSpec): "period" | undefined {
  const words = [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.meta.tone].join(" ").toLowerCase();
  return PERIOD.test(words) && !NOT_PERIOD.test(words) ? "period" : undefined;
}

/**
 * Art that plainly shows the present day (or a later one), which a period game avoids when anything else fits (#89).
 * Vehicles: the modern traffic set (role `modern`) was drawn as today's cars, so all of it except what is
 * tagged `retro`. Everything else: by the thing it shows, whatever its roles (the downtown props carry
 * only their biome).
 */
const PRESENT_DAY = /\b(vending|neon|traffic light|traffic cone|parking meter|recycling|glass tower|glass office|billboard|television|tv|fridge|hatchback|scooter|smartphone|phone|laptop|computer|monitor|cctv|camera|drone|satellite|solar|atm|hoodie|sneakers?|headphones?|tracksuit|skateboard|light ?bar|concrete bollard|bus stop|dumpster|shipping container)\b/;

export function presentDay(a: { kind: string; name: string; tags: string[]; roles: string[] }): boolean {
  if (a.roles.includes("period")) return false;
  // The far future and the scrapyard after the end are no nearer to 1930: a welded raider bike is not the period's motorcycle.
  if (a.roles.includes("scifi") || a.roles.includes("wasteland")) return true;
  if (a.kind === "vehicle" && a.roles.includes("modern")) return !a.tags.includes("retro");
  return PRESENT_DAY.test(`${a.name} ${a.tags.join(" ")}`.toLowerCase());
}
