export type AttributeGroup = "colour" | "element" | "size" | "material";
export const ATTRIBUTE_GROUPS: readonly AttributeGroup[] = ["colour", "element", "size", "material"];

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

export function attributesOf(look: string): Attributes {
  const out: Attributes = { colour: new Set(), element: new Set(), size: new Set(), material: new Set() };
  for (const w of (look ?? "").toLowerCase().match(/[a-z]+/g) ?? []) {
    for (const [g, v] of INDEX.get(w) ?? []) out[g].add(v);
  }
  return out;
}

const shares = (a: Set<string>, b: Set<string>) => [...a].some((v) => b.has(v));

export function attributesAgree(need: string, candidate: string): boolean {
  const n = attributesOf(need), c = attributesOf(candidate);
  return ATTRIBUTE_GROUPS.every((g) => !n[g].size || shares(n[g], c[g]));
}

export function coloursAgree(a: string, b: string): boolean {
  const x = attributesOf(a).colour, y = attributesOf(b).colour;
  return (!x.size && !y.size) || shares(x, y);
}
