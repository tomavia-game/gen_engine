import type { Asset } from "@gen/spec";
import { singular } from "./shots";

const list = (words: string): ReadonlySet<string> => new Set(words.split(" "));

interface SightKind {
  named: ReadonlySet<string>;
  drawn: ReadonlySet<string>;
  places?: ReadonlySet<string>;
}

const BUILDING: SightKind = {
  named: list("house cottage hut cabin shed lodge inn tavern bar shop store hall library archive office mill windmill forge smithy workshop barn stable barrack bunkhouse boathouse farmhouse chapel church tower keep manor post station school bakery cafe depot warehouse cellar pagoda"),
  drawn: list("house cottage hut cabin shed lodge inn tavern shop store hall library office mill windmill forge smithy workshop barn stable barrack bunkhouse boathouse farmhouse chapel church tower keep manor school bakery cafe depot warehouse pagoda"),
};

const CAVE: SightKind = { named: list("den nest burrow chamber nook lair"), drawn: list("mouth"), places: list("cave crystal_cave") };

const SIGHT_KINDS: SightKind[] = [
  BUILDING,
  CAVE,
  { named: list("pier jetty wharf dock slip quay landing"), drawn: list("pier jetty wharf dock quay landing") },
  { named: list("door doorway gate gateway"), drawn: list("door doorway gate gateway") },
];

const SPECIAL = list("hospital clinic doctor healer aid apothecary police precinct sheriff gunsmith gun pawn radio relay water bell wizard witch haunted candy cupcake gingerbread race rodeo");

export const isBuildingName = (noun: string): boolean => BUILDING.named.has(noun);

export const isCaveSight = (noun: string, biome: string | undefined): boolean => CAVE.named.has(noun) && CAVE.places!.has(biome ?? "");

export function sameKindOfSight(noun: string, biome: string | undefined, a: Asset): boolean {
  const words = a.name.toLowerCase().replace(/'s\b/g, "").split(/[^a-z]+/).filter(Boolean).map(singular);
  if (words.some((w) => SPECIAL.has(w))) return false;
  const last = words[words.length - 1] ?? "";
  return SIGHT_KINDS.some((k) => k.named.has(noun) && k.drawn.has(last) && (!k.places || k.places.has(biome ?? "")));
}
