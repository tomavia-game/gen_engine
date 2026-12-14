/**
 * Look attributes that reused art must not override (code review 2, item 3).
 *
 * Word overlap alone lets "blue dragon, huge wings, ice breath, scaly" stand in for "red dragon,
 * huge wings, fire breath, scaly" (five of seven words shared), so the creator's red fire dragon
 * would be shown as somebody else's blue ice dragon. This module names a small closed set of
 * attribute groups (colour, element, size, material); each word of a look maps to at most one
 * value per group, synonyms and adjective or plural forms folded onto one value ("crimson" and
 * "scarlet" are red, "frozen" and "icy" are ice, "wooden" is wood, "flames" is fire).
 *
 * The rule (`attributesAgree(need, candidate)`): for every group in which the NEED names a value,
 * the candidate must name at least one of the same values. A candidate that names only other
 * values in that group contradicts the need; one that names no value there lacks it; both fail.
 * A group the need says nothing about does not constrain the candidate, so a plain "dragon" still
 * takes a "red dragon". The check is one-sided on purpose: it protects what the creator asked for,
 * not what the other game happened to have.
 *
 * Words are matched whole (the look is split into letter runs), so "tired" is never "red" and
 * "fence" never "fen". Two words that are mostly modifiers are left out on purpose: "light"
 * ("light blue", "light armour") and "dark" ("dark green cloak"); "holy", "radiant", "shadow" and
 * the like name those elements. "stone" and "rock" are both an element (earth) and a material
 * (stone), so a stone golem and a rock golem agree on both.
 */

export type AttributeGroup = "colour" | "element" | "size" | "material";
export const ATTRIBUTE_GROUPS: readonly AttributeGroup[] = ["colour", "element", "size", "material"];

/** value -> the words that name it (base forms; plurals in -s/-es are added below). */
const TABLE: Record<AttributeGroup, Record<string, string[]>> = {
  colour: {
    red: ["red", "reddish", "crimson", "scarlet", "maroon"],
    orange: ["orange", "orangey"],
    yellow: ["yellow", "yellowish"],
    gold: ["gold", "golden", "gilded"],
    green: ["green", "greenish", "emerald"],
    blue: ["blue", "bluish", "blueish", "azure", "navy"],
    cyan: ["cyan", "teal", "turquoise"],
    purple: ["purple", "purplish", "violet", "lilac", "lavender"],
    pink: ["pink", "pinkish", "magenta"],
    brown: ["brown", "brownish"],
    black: ["black", "ebony"],
    white: ["white", "ivory"],
    grey: ["grey", "gray", "greyish", "grayish"],
    silver: ["silver", "silvery"],
  },
  element: {
    fire: ["fire", "fiery", "flame", "flaming", "lava", "ember", "magma", "molten", "burning", "blaze", "blazing", "inferno"],
    ice: ["ice", "icy", "frost", "frosty", "snow", "snowy", "frozen", "glacial", "icicle"],
    water: ["water", "watery", "aqua", "aquatic"],
    lightning: ["lightning", "electric", "electrified", "thunder", "storm", "stormy"],
    poison: ["poison", "poisonous", "toxic", "acid", "acidic", "venom", "venomous"],
    shadow: ["shadow", "shadowy"],
    light: ["holy", "radiant", "divine", "celestial", "sacred"],
    earth: ["earth", "earthen", "stone", "stony", "rock", "rocky", "boulder"],
    wind: ["wind", "windy", "air", "airy", "gust"],
    nature: ["nature", "plant", "moss", "mossy", "vine", "leaf", "leafy", "leaves"],
  },
  size: {
    small: ["tiny", "small", "little", "mini", "miniature"],
    huge: ["huge", "giant", "gigantic", "enormous", "big", "large", "massive", "colossal"],
    tall: ["tall", "towering"],
    short: ["short", "squat", "stubby"],
  },
  material: {
    wood: ["wood", "wooden"],
    metal: ["metal", "metallic", "iron", "steel", "brass", "copper", "bronze"],
    stone: ["stone", "stony", "rock", "rocky", "boulder"],
    crystal: ["crystal", "crystalline", "glass", "glassy"],
    bone: ["bone", "bony", "skeletal"],
    cloth: ["cloth", "fabric", "paper"],
    slime: ["slime", "slimy", "goo", "gooey"],
  },
};

/** word -> [group, value] pairs, with plural forms. */
const INDEX = new Map<string, [AttributeGroup, string][]>();
for (const group of ATTRIBUTE_GROUPS) {
  for (const [value, words] of Object.entries(TABLE[group])) {
    for (const w of words) {
      for (const form of [w, `${w}s`, `${w}es`]) {
        const list = INDEX.get(form) ?? [];
        if (!list.some(([g, v]) => g === group && v === value)) list.push([group, value]);
        INDEX.set(form, list);
      }
    }
  }
}

export type Attributes = Record<AttributeGroup, Set<string>>;

/** The attribute values a look names, by group (an empty set where it names none). */
export function attributesOf(look: string): Attributes {
  const out: Attributes = { colour: new Set(), element: new Set(), size: new Set(), material: new Set() };
  for (const w of (look ?? "").toLowerCase().match(/[a-z]+/g) ?? []) {
    for (const [g, v] of INDEX.get(w) ?? []) out[g].add(v);
  }
  return out;
}

const shares = (a: Set<string>, b: Set<string>) => [...a].some((v) => b.has(v));

/** False when the need names a value in some group and the candidate names none of the same values there (it contradicts or lacks it). */
export function attributesAgree(need: string, candidate: string): boolean {
  const n = attributesOf(need), c = attributesOf(candidate);
  return ATTRIBUTE_GROUPS.every((g) => !n[g].size || shares(n[g], c[g]));
}

/** Both looks name the same colour, or neither names one: only then may a proven pick carry its source hue. */
export function coloursAgree(a: string, b: string): boolean {
  const x = attributesOf(a).colour, y = attributesOf(b).colour;
  return (!x.size && !y.size) || shares(x, y);
}
