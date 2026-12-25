import { ANIMAL_CHECK, absentAnimals, animalRef, animalsIn, animalsOfRef, promisedAnimals, type NamedAnimal } from "@gen/verify";
import type { ChecklistItem, GameSpec } from "@gen/spec";
import { clip } from "../util/text";

export const MAX_ASKED_ANIMALS = 6;

const CAMERA = "photograph(?:s|ing|ed)?|photos?|pictures?|snapshots?|film(?:s|ing)?|camera";
const WATCH = `${CAMERA}|spot(?:ting)?|watch(?:ing)?|observ(?:e|ing)|stud(?:y|ying)|sketch(?:ing)?|admir(?:e|ing)`;
const WATCHED = new RegExp(`\\b(?:${WATCH})\\b[^.!?;]{0,80}$`, "i");
const RESERVE = /\b(?:safari|wildlife|nature reserve|game reserve|national park|bird[- ]?watch(?:ing|er)?)\b/i;
const FIGHT = /\b(?:fight(?:ing)?|kill(?:ing)?|shoot(?:ing)?|hunt(?:ing)?|slay(?:ing)?|battle|survive|escape|flee|attack(?:ed|s)?|defeat|against|as an?|i am an?|play an?|like an?|no|not|without|never)\b[^.!?;,]{0,40}$/i;
const PHOTO = new RegExp(`\\b(?:${CAMERA}|photograph(?:er|y))\\b`, "i");

const uniq = (list: NamedAnimal[]) => list.filter((a, i) => list.findIndex((b) => b.species === a.species) === i);

export function watchedAnimals(text: string): NamedAnimal[] {
  return uniq(animalsIn(text).filter((a) => {
    const before = text.slice(0, a.at);
    return WATCHED.test(before) && !FIGHT.test(before);
  }));
}

export function askedAnimals(prompt: string): string[] {
  const all = RESERVE.test(prompt) ? uniq(animalsIn(prompt).filter((a) => !FIGHT.test(prompt.slice(0, a.at)))) : watchedAnimals(prompt);
  return all.slice(0, MAX_ASKED_ANIMALS).map((a) => a.name);
}

export const asksPhotos = (prompt: string): boolean => PHOTO.test(prompt);

const words = (names: readonly string[], join = "and") => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${join} ${names[names.length - 1]}`);
const IRREGULAR: Record<string, string> = { wolf: "wolves", deer: "deer", bison: "bison", moose: "moose", reindeer: "reindeer", buffalo: "buffalo", fox: "foxes", lynx: "lynxes", ostrich: "ostriches", walrus: "walruses", ibis: "ibises" };
const plural = (n: string) => n.toLowerCase().replace(/[a-z]+$/, (w) => IRREGULAR[w] ?? `${w}s`);

export function animalsPreference(names: readonly string[], photos: boolean): string {
  return [
    `The prompt names animals the player goes to see: ${words(names)}. They are peaceful and live in the open districts, where they graze and walk about. Give each of them a district that is a wild place, never a separate special region, and never make one of them an enemy.`,
    photos ? "This engine has no camera. A photograph is a photo spot: an object the player uses at a named place in the district where that animal lives, and using it gives the photo. Write every photograph that way, each at its own place, and never promise that the game looks at what is in the picture." : "",
    "The engine adds its own requirement for these animals: leave it out of the checklist.",
  ].filter(Boolean).join(" ");
}

export const PHOTO_LINE = "This engine has no camera: you take a photograph by using a photo spot in the district where the animal lives, and the game does not check what is in the picture.";

export function animalsNotice(prompt: string, open: boolean): string {
  const names = askedAnimals(prompt);
  if (!open || !names.length) return "";
  const live = `The animals you named (${words(names.map(plural))}) live in the open districts of this game.`;
  return asksPhotos(prompt) ? `${live} ${PHOTO_LINE}` : live;
}

export function withAnimalPromise<T extends { checklist?: unknown[] }>(brief: T, names: readonly string[] | undefined): T {
  if (!names?.length) return brief;
  const list = (brief.checklist ?? []) as { check?: string }[];
  if (list.some((c) => c.check === ANIMAL_CHECK)) return brief;
  const promise: Omit<ChecklistItem, "id"> = { text: clip(`These animals live in the world: ${words(names)}.`, 160), check: ANIMAL_CHECK, ref: animalRef(names), n: 0 };
  return { ...brief, checklist: [...list.slice(0, 15), promise] };
}

export const noAnimalsTicked = (names: readonly string[]): string => `You named ${words(names.map(plural))}, and left Animals out on the design sheet, so none of them live in this world.`;

export function animalsLine(spec: GameSpec, ticked = false): string[] {
  if (ticked && spec.open && !(spec.creatures ?? []).some((c) => c.kind !== "fish") && !promisedAnimals(spec)) return ["You asked for animals on the design sheet. The game has none: no district of it is open land where they could live."];
  const item = promisedAnimals(spec);
  const absent = item ? absentAnimals(spec, item.ref) : [];
  return absent.length ? [`You asked for ${words(animalsOfRef(item!.ref).map(plural))}. The game has no ${words(absent.map(plural), "or")} to see.`] : [];
}
