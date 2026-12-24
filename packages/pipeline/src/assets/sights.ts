import type { Asset } from "@gen/spec";
import { singular } from "./shots";

const list = (words: string): ReadonlySet<string> => new Set(words.split(" "));

interface SightKind {
  named: ReadonlySet<string>;
  drawn: ReadonlySet<string>;
  places?: ReadonlySet<string>;
  afloat?: true;
}

const BUILDING: SightKind = {
  named: list("house cottage hut cabin shed lodge inn tavern bar shop store hall library archive office mill windmill forge smithy workshop barn stable barrack bunkhouse boathouse farmhouse chapel church tower keep manor post station school bakery cafe depot warehouse cellar pagoda"),
  drawn: list("house cottage hut cabin shed lodge inn tavern shop store hall library office mill windmill forge smithy workshop barn stable barrack bunkhouse boathouse farmhouse chapel church tower keep manor school bakery cafe depot warehouse pagoda"),
};

const HARBOUR = /\b(harbou?rs?|port|ports|quays?|quayside|docks?|dockside|piers?|wharf|wharves|marinas?|seaport|fishing village)\b/;
export const isHarbourName = (name: string): boolean => HARBOUR.test(name.toLowerCase());
export const HARBOUR_SCENERY = /\b(nets?|ropes?|barrels?|fish crates?|life ring|anchor|gull|dock bench|lantern hook)\b/;

const THRONES: Record<string, RegExp> = { ice: /\b(ice|icy|icicles?|frozen|frost\w*)\b/, roots: /\b(roots?\w*|moss\w*|vines?|tree trunk)\b/, coral: /\bcorals?\b/ };
export const throneOf = (a: Asset): RegExp | undefined => (a.roles.includes("throne") ? THRONES[a.roles.find((r) => r in THRONES) ?? ""] : undefined);

const WRECKED = /\b(ship)?wreck(s|ed|age)?\b|\b(broken|sunken|stranded|smashed|half[- ]buried)\b/;
export const isStrayWreck = (a: Asset, look: string): boolean => /\b(ship)?wreck(ed)?\b/.test(a.name.toLowerCase()) && !WRECKED.test(look.toLowerCase());

const CAVE: SightKind = { named: list("den nest burrow chamber nook lair"), drawn: list("mouth"), places: list("cave crystal_cave") };

const SIGHT_KINDS: SightKind[] = [
  BUILDING,
  CAVE,
  { named: list("pier jetty wharf dock slip quay landing"), drawn: list("pier jetty wharf dock quay landing"), afloat: true },
  { named: list("door doorway gate gateway"), drawn: list("door doorway gate gateway") },
  { named: list("stall booth stand kiosk"), drawn: list("stall kiosk") },
  { named: list("boat skiff raft rowboat canoe ferry ship sailboat dinghy barge punt"), drawn: list("boat skiff raft rowboat canoe ferry ship sailboat dinghy barge"), afloat: true },
  { named: list("wreck shipwreck"), drawn: list("wreck shipwreck"), afloat: true },
  { named: list("lighthouse"), drawn: list("lighthouse") },
  { named: list("spring pool pond"), drawn: list("spring pool pond") },
  { named: list("well"), drawn: list("well") },
  { named: list("beacon brazier campfire bonfire firepit"), drawn: list("brazier campfire bonfire firepit") },
];

const SPECIAL = list("hospital clinic doctor healer aid apothecary police precinct sheriff gunsmith gun pawn radio relay water bell wizard witch haunted crane candy cupcake gingerbread race rodeo");

const ROOMS = list("hall archive office library post cellar station keep store bar");
const LOOSE = list("pile cart gate altar bridge ring bed rack line row square circle path plot end rest view top edge stand field post lamp torch hatch lantern yard garden room table shelf light corner spot chamber");
const DRY = list("library castle dungeon crypt lab factory space_station temple volcano desert");

export const isLooseName = (noun: string): boolean => LOOSE.has(noun) || ROOMS.has(noun);

const DWELLINGS = list("house cottage hut cabin");
export const isDwelling = (name: string): boolean => DWELLINGS.has(singular(name.toLowerCase().split(/[^a-z]+/).filter(Boolean).pop() ?? ""));

export const isBuildingName = (noun: string): boolean => BUILDING.named.has(noun);

export const isCaveSight = (noun: string, biome: string | undefined): boolean => CAVE.named.has(noun) && CAVE.places!.has(biome ?? "");

export function sameKindOfSight(noun: string, biome: string | undefined, a: Asset): boolean {
  const words = a.name.toLowerCase().replace(/'s\b/g, "").split(/[^a-z]+/).filter(Boolean).map(singular);
  if (words.some((w) => SPECIAL.has(w))) return false;
  const last = words[words.length - 1] ?? "";
  return SIGHT_KINDS.some((k) => !(k.afloat && DRY.has(biome ?? "")) && k.named.has(noun) && k.drawn.has(last) && (!k.places || k.places.has(biome ?? "")));
}
