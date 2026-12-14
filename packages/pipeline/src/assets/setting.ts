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
  ["scifi", /\b(colony|colonies|colonists?|space\w*|planets?|alien\w*|futur\w*|cyber\w*|androids?|orbital|starships?|moon base|mars|sci-?fi|science fiction|neon|megacity|holograms?)\b/],
  ["haunted", /\b(haunted|ghosts?|spooky|cursed|undead|graveyards?|witch\w*|vampires?|gothic|eerie|ghouls?)\b/],
  ["modern", /\b(modern|police|cops?|gangs?|gangsters?|heists?|taxis?|mafia|cartels?|skyscrapers?|corporate|detectives?|nightclubs?|subway|smugglers?)\b/],
];

/** Settings whose set pieces belong to a kind of town rather than to the land: they go with the game wherever a district lies. */
export const TOWN_SETTINGS = new Set<Setting>(["frontier", "medieval", "wasteland", "scifi"]);

export function settingOf(spec: GameSpec): Setting | undefined {
  const score = new Map<Setting, number>();
  const add = (s: Setting, n: number) => score.set(s, (score.get(s) ?? 0) + n);
  for (const r of spec.regions) for (const [s, n] of Object.entries(BIOME_VOTES[r.biome] ?? {})) add(s as Setting, n);
  // The game's own description of itself. The tone line is left out: "a mild spooky edge at night" is a mood, not a place.
  const words = [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.player.look.tags].join(" ").toLowerCase();
  const named = new Set<Setting>();
  for (const [s, re] of WORDS) if (re.test(words)) { add(s, 3); named.add(s); }
  const ranked = [...score].sort((a, b) => b[1] - a[1]);
  const best = ranked[0];
  // Needs more than one stray region, and a clear lead: a tie says nothing.
  if (!best || best[1] < 2 || (ranked[1] && ranked[1][1] >= best[1])) return undefined;
  // Biomes alone decide only when they are a good part of the world: one haunted district in six does not make a haunted game.
  if (!named.has(best[0]) && best[1] <= spec.regions.length * 0.4) return undefined;
  return best[0];
}
