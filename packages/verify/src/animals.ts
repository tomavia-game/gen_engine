import type { ChecklistItem, Creature, GameSpec } from "@gen/spec";
import { creatureRegions } from "./open/wild";

export const ANIMAL_CHECK = "has_animals" satisfies ChecklistItem["check"];

const SPECIES: Record<string, string> = {
  lion: "lions?|lioness(?:es)?", elephant: "elephants?", giraffe: "giraffes?", rhino: "rhino(?:s|ceros|ceroses)?", zebra: "zebras?", hippo: "hippo(?:s|potamus|potamuses)?",
  leopard: "leopards?", cheetah: "cheetahs?", tiger: "tigers?", hyena: "hyenas?|hyaenas?", buffalo: "buffalo(?:s|es)?", bison: "bison", wildebeest: "wildebeests?|gnus?",
  antelope: "antelopes?", gazelle: "gazelles?", impala: "impalas?", meerkat: "meerkats?", warthog: "warthogs?", baboon: "baboons?", monkey: "monkeys?", gorilla: "gorillas?", chimpanzee: "chimpanzees?|chimps?",
  lemur: "lemurs?", crocodile: "crocodiles?|crocs?", alligator: "alligators?", panda: "pandas?", koala: "koalas?", kangaroo: "kangaroos?", sloth: "sloths?", tapir: "tapirs?", jaguar: "jaguars?",
  deer: "deer|stags?|does", elk: "elks?", moose: "moose", reindeer: "reindeer|caribou", wolf: "wol(?:f|ves)", fox: "fox(?:es)?", bear: "bears?", lynx: "lynx(?:es)?", otter: "otters?", beaver: "beavers?",
  badger: "badgers?", hedgehog: "hedgehogs?", rabbit: "rabbits?|hares?", squirrel: "squirrels?", boar: "boars?", goat: "goats?|ibex(?:es)?", horse: "horses?|ponies|pony|mustangs?", camel: "camels?", llama: "llamas?|alpacas?",
  walrus: "walrus(?:es)?", turtle: "turtles?|tortoises?", iguana: "iguanas?", frog: "frogs?|toads?",
  bird: "birds?", eagle: "eagles?", owl: "owls?", hawk: "hawks?|falcons?", heron: "herons?|egrets?", flamingo: "flamingo(?:s|es)?", vulture: "vultures?", parrot: "parrots?|macaws?", toucan: "toucans?",
  penguin: "penguins?", puffin: "puffins?", ostrich: "ostrich(?:es)?", pelican: "pelicans?", stork: "storks?", ibis: "ibis(?:es)?", kingfisher: "kingfishers?", hornbill: "hornbills?", peacock: "peacocks?", swan: "swans?", gull: "gulls?|seagulls?", crow: "crows?|ravens?", turaco: "turacos?", hoopoe: "hoopoes?",
};
const KINDS: Record<string, string[]> = {
  bird: ["eagle", "owl", "hawk", "heron", "flamingo", "vulture", "parrot", "toucan", "penguin", "puffin", "ostrich", "pelican", "stork", "ibis", "kingfisher", "hornbill", "peacock", "swan", "gull", "crow", "turaco", "hoopoe"],
  antelope: ["gazelle", "impala", "wildebeest"],
  deer: ["elk", "moose", "reindeer"],
  monkey: ["baboon"],
};
const LOOKS = "white|black|golden|silver|grey|gray|red|brown|snow|polar|arctic|desert|giant|spotted|striped|crowned";
const WORDS = Object.entries(SPECIES);
const ONE = new RegExp(`\\b(?:(${LOOKS}) )?(?:${WORDS.map(([, w]) => `(${w})`).join("|")})\\b`, "gi");

export interface NamedAnimal { species: string; name: string; at: number }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export function animalsIn(text: string): NamedAnimal[] {
  return [...text.matchAll(ONE)].map((m) => {
    const species = WORDS[m.slice(2).findIndex((x) => x !== undefined)]![0];
    return { species, name: [m[1], species].filter(Boolean).map((x) => cap(x!)).join(" "), at: m.index };
  });
}

export function isAnimal(species: string, text: string): boolean {
  const ok = new Set([species, ...(KINDS[species] ?? [])]);
  return animalsIn(text).some((a) => ok.has(a.species));
}

export const animalRef = (names: readonly string[]): string => names.join(", ");
export const animalsOfRef = (ref: string): string[] => ref.split(",").map((x) => x.trim()).filter((x) => animalsIn(x).length > 0);

export const creatureIs = (c: Pick<Creature, "name" | "look">, species: string): boolean => isAnimal(species, animalsIn(c.name).length ? c.name : `${c.name} ${c.look.tags}`);

const DISTRICTS = new Set(["top_open"]);

export function absentAnimals(spec: GameSpec, ref: string): string[] {
  const districts = new Set(spec.regions.filter((r) => DISTRICTS.has(r.layout)).map((r) => r.id));
  return animalsOfRef(ref).filter((name) => {
    const species = animalsIn(name)[0]!.species;
    return !(spec.creatures ?? []).some((c) => creatureIs(c, species) && creatureRegions(spec, c, districts).length > 0);
  });
}

export const promisedAnimals = (spec: Pick<GameSpec, "brief">): ChecklistItem | undefined => spec.brief.checklist.find((c) => c.check === ANIMAL_CHECK);
