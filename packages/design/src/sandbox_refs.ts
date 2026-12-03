/**
 * Well-known open-world games a creator may name as shorthand ("make <game>"), and the kind of
 * open world their players expect. Used only to route a request to the right genre when the
 * request says nothing else: these names never reach a prompt's examples or any game text
 * (names.ts keeps them out of what players read), and the game that is made is an original one.
 */
export type NamedSandbox = "city_sandbox" | "survival_sandbox" | "open_adventure";

const NAMED: readonly (readonly [RegExp, NamedSandbox])[] = [
  // Cities and frontiers with vehicles or mounts, crime, a wanted level, guns and money.
  [/\b(gta|grand theft auto|saints row|watch ?dogs|sleeping dogs|red dead( redemption)?|cyberpunk 2077|just cause|mafia (ii|iii|2|3)|yakuza)\b/i, "city_sandbox"],
  // Gathering, crafting and building in a wide wilderness.
  [/\b(minecraft|terraria|valheim|subnautica|don'?t starve|7 days to die|dayz|ark:? survival( evolved)?|the long dark|no man'?s sky|lego worlds)\b/i, "survival_sandbox"],
  // One land to roam with quests, dungeons and a final foe.
  [/\b(skyrim|elder scrolls|breath of the wild|tears of the kingdom|elden ring|the witcher( 3)?|assassin'?s creed|far cry|fallout|horizon zero dawn|ghost of tsushima)\b/i, "open_adventure"],
];

/** The open-world genre a request names by citing a well-known game of that kind, if it does. */
export function namedSandbox(prompt: string): NamedSandbox | undefined {
  return NAMED.find(([re]) => re.test(prompt))?.[1];
}
