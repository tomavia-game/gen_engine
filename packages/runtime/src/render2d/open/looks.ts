/**
 * Colours for the open world's flat fallbacks: ground, road, roof and facade per
 * district biome, and a vehicle's paint from the words of its look. Used until (and
 * wherever) the library has no texture for a slot, so a world without art still reads
 * as deliberate: plain roofs, clean asphalt, painted cars.
 */
import { BIOME_LOOKS, biomeLook, type BiomeLook } from "../../assets/biomes";
import { fromHsl, mix } from "../../assets/color";
import { hashStr } from "../../assets/hash";

/** City biomes whose art sets arrive with A1; until then they borrow the city look with their own tones. */
const CITY_LOOKS: Record<string, Partial<BiomeLook>> = {
  downtown: { floor: 0x8a8c94, floorStyle: "tiles", path: 0x9a9ca4, wall: 0x5a6070, wallTop: 0x7c8494, ground: 0x6c7280 },
  harbor: { floor: 0x7d7a6e, floorStyle: "tiles", path: 0x9a8e74, wall: 0x6a5a4a, wallTop: 0x8a7a64, ground: 0x6a6458, water: 0x2f7f9a },
  suburbs: { floor: 0x7cae52, floorStyle: "grass", path: 0xb8b0a0, wall: 0xb08a6a, wallTop: 0xc89a7a, ground: 0x6a8a46 },
};

export function openBiomeLook(biome: string): BiomeLook {
  const city = CITY_LOOKS[biome];
  if (city && !BIOME_LOOKS[biome]) return { ...BIOME_LOOKS.city!, ...city };
  return biomeLook(biome);
}

/** True for biomes drawn as a city: asphalt roads, paved sidewalks, roofs. */
export function isUrban(biome: string): boolean {
  return biome === "city" || biome in CITY_LOOKS || biome === "factory" || biome === "lab";
}

export interface SurfaceColors {
  road: number;
  sidewalk: number;
  kerb: number;
  path: number;
  paving: number;
}

export function surfaceColors(biome: string): SurfaceColors {
  const look = openBiomeLook(biome);
  if (isUrban(biome)) {
    return { road: 0x45474f, sidewalk: 0xa6a39b, kerb: 0xcfcac0, path: mix(look.path, 0x8a7a60, 0.3), paving: mix(look.floor, 0xb8b2a4, 0.4) };
  }
  return { road: 0x6a5a48, sidewalk: mix(look.path, 0xffffff, 0.15), kerb: mix(look.path, 0x000000, 0.2), path: look.path, paving: mix(look.path, 0xb0a890, 0.4) };
}

/** Roof colour of a building: the biome's wall tone, varied per building so a block is not one slab. */
export function roofColor(biome: string, seed: number): number {
  const look = openBiomeLook(biome);
  const h = (seed % 1000) / 1000;
  const base = biome === "suburbs" ? [0x9a4a3a, 0x6a5a52, 0x4a5a6a, 0x8a6a4a][seed % 4]! : biome === "downtown" ? [0x5a6270, 0x6e737c, 0x4c545e, 0x7a7466][seed % 4]! : look.wallTop;
  return mix(base, h < 0.5 ? 0x000000 : 0xffffff, Math.abs(h - 0.5) * 0.25);
}

const PAINT: [RegExp, number][] = [
  [/\bmint\b/, 0x8fe0c0], [/\bnavy\b/, 0x23315e], [/\bred\b/, 0xc8352e], [/\bblue\b/, 0x2f5fb8], [/\byellow\b/, 0xe8c23a],
  [/\bwhite\b/, 0xe8e6e0], [/\bblack\b/, 0x26262c], [/\bgreen\b/, 0x3f8a4a], [/\borange\b/, 0xe07a2a], [/\b(grey|gray|silver)\b/, 0x9a9ca4],
  [/\bpurple\b/, 0x7a3fa8], [/\bbrown\b/, 0x7a5236], [/\bpink\b/, 0xe28aa8], [/\bteal\b/, 0x2f9a9a], [/\bgold(en)?\b/, 0xd0a840],
];

/** Body colour of a vehicle from its look words ("small yellow hatchback"), else a hue from its id. */
export function vehiclePaint(tags: string, id: string): number {
  const words = tags.toLowerCase();
  let best: { at: number; c: number } | null = null;
  for (const [re, c] of PAINT) {
    const m = re.exec(words);
    if (m && (!best || m.index < best.at)) best = { at: m.index, c };
  }
  if (best) return best.c;
  return fromHsl((hashStr(id) % 360) / 360, 0.55, 0.5);
}

/** Second colour (a stripe, trim, a police car's white doors) when the look names one. */
export function vehicleTrim(tags: string): number | null {
  const words = tags.toLowerCase();
  const m = /\b(?:and|with a|with)\s+(\w+)\s+(?:stripe|trim|doors|roof)?/.exec(words);
  if (!m) return null;
  for (const [re, c] of PAINT) if (re.test(m[1]!)) return c;
  return null;
}
