/**
 * What a character is, read from its look tags: the species (a cat, a robot, a person) and,
 * when the tags say it, whether it is a woman or a man. Look tags carry no structure, so the
 * species is the first creature or person noun that heads the description ("small grey tabby
 * cat, yellow raincoat" is a cat; "a girl in a fox mask" and "the knight's cat" are not foxes
 * or cats in the first case and a cat in the second).
 *
 * Text scoring alone matched "small grey tabby cat" to an elder druid woman because both carry
 * "grey" (issue #7): `fitsFigure` lets the matcher refuse an asset of another species, or of
 * the other sex, for the hero, named characters and bosses.
 */
import type { Asset } from "@gen/spec";

/** Species to the words that name it. The key is what an asset must carry one word of. */
const SPECIES: Record<string, string[]> = {
  cat: ["cat", "cats", "kitten", "kitty", "tabby", "feline", "tomcat"],
  dog: ["dog", "dogs", "puppy", "pup", "hound", "canine", "corgi", "terrier", "pooch"],
  fox: ["fox", "foxes", "vixen"],
  wolf: ["wolf", "wolves", "werewolf"],
  bat: ["bat", "bats"],
  rabbit: ["rabbit", "rabbits", "bunny", "bunnies", "hare"],
  owl: ["owl", "owls", "owlet"],
  bird: ["bird", "birds", "crow", "raven", "sparrow", "robin", "parrot", "chick", "pigeon", "hawk", "eagle", "owl", "duck", "penguin", "chicken", "hen", "rooster", "seagull", "gull"],
  mouse: ["mouse", "mice", "rat", "rats", "rodent", "hamster"],
  bear: ["bear", "bears", "cub", "panda"],
  raccoon: ["raccoon", "racoon"],
  otter: ["otter", "otters"],
  frog: ["frog", "frogs", "toad"],
  turtle: ["turtle", "tortoise"],
  pig: ["pig", "piglet", "boar", "hog"],
  deer: ["deer", "fawn", "stag", "elk", "reindeer"],
  squirrel: ["squirrel", "chipmunk"],
  hedgehog: ["hedgehog"],
  badger: ["badger"],
  lizard: ["lizard", "gecko", "iguana", "chameleon"],
  snake: ["snake", "serpent", "viper", "cobra"],
  dragon: ["dragon", "drake", "wyvern", "dragonling"],
  slime: ["slime", "blob", "jelly"],
  ghost: ["ghost", "spirit", "phantom", "specter", "spectre", "wraith", "spook"],
  skeleton: ["skeleton", "skeletal", "undead"],
  robot: ["robot", "robots", "android", "automaton", "droid", "mech", "bot", "cyborg", "golem"],
  alien: ["alien", "martian", "extraterrestrial"],
  monkey: ["monkey", "ape", "gorilla", "chimp"],
  fish: ["fish", "shark", "octopus", "squid", "crab"],
  insect: ["bee", "beetle", "ant", "spider", "moth", "butterfly", "insect"],
  goblin: ["goblin", "imp", "gremlin"],
  mushroom: ["mushroom", "fungus", "toadstool"],
};

/** Words that make a character a person. */
const PEOPLE = new Set([
  "person", "human", "girl", "boy", "man", "woman", "men", "women", "kid", "child", "teen", "teenager", "lady", "guy", "gentleman",
  "lad", "lass", "youth", "knight", "wizard", "witch", "sorcerer", "sorceress", "soldier", "princess", "prince", "king", "queen", "farmer",
  "pirate", "ninja", "samurai", "detective", "driver", "courier", "mechanic", "doctor", "nurse", "officer", "cop", "monk", "nun", "priest",
  "grandma", "grandpa", "granny", "mother", "father", "mom", "mum", "dad", "mama", "papa", "brother", "sister", "aunt", "uncle", "chef",
]);

const FEMALE = new Set(["girl", "woman", "women", "lady", "female", "she", "her", "queen", "princess", "mother", "mom", "mum", "mama", "grandma", "grandmother", "granny", "sister", "daughter", "aunt", "wife", "sorceress", "witch", "heroine", "lass", "gal", "nun", "madam", "mrs", "ms", "matron"]);
const MALE = new Set(["boy", "man", "men", "male", "he", "his", "him", "king", "prince", "father", "dad", "papa", "grandpa", "grandfather", "brother", "son", "uncle", "husband", "sorcerer", "lad", "guy", "gentleman", "sir", "lord", "monk", "priest", "mr"]);

/** A species word followed by one of these describes something worn or carried, not the character. */
const NOT_HEAD = new Set(["mask", "masked", "ear", "ears", "eared", "tail", "tailed", "print", "pattern", "shaped", "hat", "hood", "hoodie", "costume", "onesie", "plush", "toy", "charm", "pin", "badge", "emblem", "logo", "companion", "pet", "familiar", "sidekick", "skull", "fur", "feather", "feathers", "scale", "scales", "pelt", "hide", "leather", "bone", "bones", "head"]);
/** A species word after one of these is a companion ("a girl with a cat"), not the character. */
const NOT_AFTER = new Set(["with", "and", "his", "her", "their", "carrying", "holding", "riding"]);

const SPECIES_OF = new Map<string, string>();
for (const [k, words] of Object.entries(SPECIES)) for (const w of words) if (!SPECIES_OF.has(w) || w === k) SPECIES_OF.set(w, k);

export interface Figure {
  /** A SPECIES key, "human", or undefined when the tags name neither. */
  species?: string;
  sex?: "f" | "m";
}

const words = (text: string): string[] => text.toLowerCase().replace(/[’']s\b/g, " 's").match(/'s|[a-z]+/g) ?? [];

/** What the look tags say the character is. */
export function figureOf(text: string): Figure {
  const w = words(text);
  let species: string | undefined;
  for (let i = 0; i < w.length && !species; i++) {
    const t = w[i]!;
    // "the keeper's cat": a possessive is never the head.
    if (w[i + 1] === "'s") continue;
    if (PEOPLE.has(t)) species = "human";
    else if (SPECIES_OF.has(t) && !NOT_HEAD.has(w[i + 1] ?? "") && !NOT_AFTER.has(w[i - 1] ?? "") && !NOT_AFTER.has(w[i - 2] ?? "")) species = SPECIES_OF.get(t);
  }
  const f = w.some((t) => FEMALE.has(t)), m = w.some((t) => MALE.has(t));
  return { ...(species ? { species } : {}), ...(f !== m ? { sex: f ? "f" as const : "m" as const } : {}) };
}

/** What an asset depicts, from its name and description first, then its tags. */
function assetFigure(a: Asset): { head: Figure; words: Set<string> } {
  const text = `${a.name}. ${a.desc}. ${a.tags.join(" ")}`;
  return { head: figureOf(text), words: new Set(words(text)) };
}

/** Whether an asset can stand for a character of this figure: the same species, and not the other sex. */
export function fitsFigure(a: Asset, fig: Figure): boolean {
  const { head, words: aw } = assetFigure(a);
  if (fig.species === "human") {
    if (a.roles.includes("animal") || (head.species && head.species !== "human")) return false;
    // Boss art names its body as a role (humanoid, construct, blob, beast...). A person is not drawn
    // by a treasure chest with teeth just because nothing in its words names another species.
    if (a.kind === "boss" && !a.roles.includes("humanoid")) return false;
  } else if (fig.species) {
    const want = SPECIES[fig.species]!;
    const same = head.species ? head.species === fig.species || want.includes(head.species) : want.some((t) => aw.has(t));
    if (!same) return false;
  }
  if (fig.sex) {
    const f = [...aw].some((t) => FEMALE.has(t)), m = [...aw].some((t) => MALE.has(t));
    if (fig.sex === "f" ? m && !f : f && !m) return false;
  }
  return true;
}

/** Slots whose asset must agree with what its tags say the character is: the hero, named characters and bosses. */
export const isCastSlot = (key: string): boolean => key === "player" || key.startsWith("npc:") || key.startsWith("boss:");
