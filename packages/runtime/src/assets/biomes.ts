export type Surface = "soil" | "rock" | "brick" | "metal" | "sand" | "snow" | "wood" | "grass" | "tiles" | "crystal" | "candy" | "basalt";
export type CapKind = "grass" | "snow" | "sand" | "moss" | "rock" | "crust" | "frosting" | "metal" | "leaves" | "none";
export type HazardKind = "spikes" | "lava" | "thorns" | "acid" | "ice";

export interface BiomeLook {
  ground: number;
  groundStyle: Surface;
  cap: number;
  capKind: CapKind;
  floor: number;
  floorStyle: Surface;
  path: number;
  pathStyle: Surface;
  wall: number;
  wallStyle: Surface;
  wallTop: number;
  water: number;
  hazard: HazardKind;
  wood: number;
  foliage: number;
  rock: number;
  indoor: boolean;
}

const b = (
  ground: number, groundStyle: Surface, cap: number, capKind: CapKind,
  floor: number, floorStyle: Surface, path: number, pathStyle: Surface,
  wall: number, wallStyle: Surface, wallTop: number,
  water: number, hazard: HazardKind, wood: number, foliage: number, rock: number, indoor = false,
): BiomeLook => ({ ground, groundStyle, cap, capKind, floor, floorStyle, path, pathStyle, wall, wallStyle, wallTop, water, hazard, wood, foliage, rock, indoor });

export const BIOME_LOOKS: Record<string, BiomeLook> = {
  forest: b(0x6b4a33, "soil", 0x6fae3e, "grass", 0x5e8f3a, "grass", 0xa68a5b, "soil", 0x6d6a5e, "rock", 0x5a8a3a, 0x3f8fa8, "thorns", 0x8a5a32, 0x4f8a3a, 0x8a8a80),
  meadow: b(0x7a5536, "soil", 0x86c24a, "grass", 0x7db04a, "grass", 0xc9ae78, "sand", 0x8a8576, "rock", 0x77b048, 0x4fa6c8, "thorns", 0x9a6a3a, 0x6fb046, 0x9a978a),
  autumn_woods: b(0x6a4430, "soil", 0xd0782e, "leaves", 0x9a7a3a, "grass", 0xb0895a, "soil", 0x6e6258, "rock", 0xb8682a, 0x4a7f96, "thorns", 0x7f4f2c, 0xd0702a, 0x8a8076),
  jungle: b(0x5a3f2a, "soil", 0x3fa83a, "grass", 0x3f8a36, "grass", 0x8f7a4f, "soil", 0x5f6a4f, "rock", 0x3a8a34, 0x2f9a8a, "thorns", 0x7a5030, 0x2f9a3f, 0x70806a),
  swamp: b(0x4a4030, "soil", 0x6f8a3a, "moss", 0x56633a, "grass", 0x6f6040, "soil", 0x4f5444, "rock", 0x5a7034, 0x4f6a3a, "acid", 0x5f4a30, 0x5f7f34, 0x6a6e5c),
  desert: b(0xc8925a, "sand", 0xe8c27e, "sand", 0xdcb377, "sand", 0xc49a62, "sand", 0xb07a4a, "rock", 0xe0b77a, 0x3fb5c0, "spikes", 0x9a6a3a, 0x7a9a4a, 0xc09a6a),
  beach: b(0xcfa86a, "sand", 0xf0d898, "sand", 0xe9d29a, "sand", 0xd8c08a, "sand", 0xa08a6a, "rock", 0xe8d49a, 0x3fc0d8, "spikes", 0x9a7046, 0x5aa65a, 0xa8a090),
  snow: b(0x7f8fa6, "rock", 0xf4f8ff, "snow", 0xe6eef8, "snow", 0xc8d4e4, "snow", 0x8090a8, "rock", 0xf0f6ff, 0x6fb6e0, "ice", 0x7a5a40, 0x3f6f5a, 0xa8b4c4),
  mountain: b(0x6f6a66, "rock", 0xeef4fa, "snow", 0x8a8a7a, "rock", 0xa69a86, "soil", 0x6a6660, "rock", 0x9a9a8a, 0x5f9ec8, "spikes", 0x7a5a3e, 0x4f7a50, 0x8a8682),
  cave: b(0x4a4652, "rock", 0x5f5a68, "rock", 0x4a4650, "rock", 0x5a5460, "rock", 0x3f3b46, "rock", 0x5a5662, 0x3f6f8f, "spikes", 0x6a4a30, 0x4f7a5a, 0x6a6672, true),
  crystal_cave: b(0x3f3460, "crystal", 0x8f6fe0, "rock", 0x40365c, "rock", 0x5a4a80, "crystal", 0x352c52, "crystal", 0x54487a, 0x4f8fd0, "spikes", 0x5a4060, 0x5f6fa0, 0x6a5a90, true),
  volcano: b(0x3a2a28, "basalt", 0x5a3a30, "crust", 0x3f302c, "basalt", 0x6a3a28, "basalt", 0x2f2422, "basalt", 0x4a3a34, 0xff6a1f, "lava", 0x5a3a2a, 0x4a4a30, 0x4a3a36),
  ruins: b(0x7a705e, "brick", 0x6f9a46, "moss", 0x8a8a6a, "tiles", 0xa89a78, "tiles", 0x8a8270, "brick", 0x7a9a56, 0x4f8fa0, "spikes", 0x7a5a38, 0x5a8a3e, 0x9a927e),
  temple: b(0xa08a66, "brick", 0xc8a85a, "rock", 0xb8a27c, "tiles", 0xd8c08a, "tiles", 0x9a8462, "brick", 0xc8b48a, 0x4fa6c0, "spikes", 0x8a5a30, 0x5a8a46, 0xb0a080, true),
  castle: b(0x6a6670, "brick", 0x8a8692, "rock", 0x7a7680, "tiles", 0x8a3a3a, "tiles", 0x5f5b66, "brick", 0x8a8692, 0x4f7fa8, "spikes", 0x7a5232, 0x4f7a46, 0x8a8690, true),
  dungeon: b(0x56505a, "brick", 0x6a6470, "rock", 0x5a5450, "tiles", 0x6a6258, "tiles", 0x4a4450, "brick", 0x6a6470, 0x3f6a7a, "spikes", 0x6a4a2e, 0x4a6a40, 0x6a6670, true),
  crypt: b(0x4f4a56, "brick", 0x7a7480, "rock", 0x5a5560, "tiles", 0x6a6070, "tiles", 0x423e48, "brick", 0x6a6672, 0x3f5f6f, "spikes", 0x5a4430, 0x4a5f46, 0x6a6672, true),
  haunted: b(0x4a4040, "soil", 0x5a6a4a, "grass", 0x4f5a44, "grass", 0x6a604f, "soil", 0x4a4650, "rock", 0x56604a, 0x3f5a6a, "thorns", 0x4a3a30, 0x4a5a3a, 0x6a6670),
  village: b(0x7a5a3a, "soil", 0x7fb04a, "grass", 0x76a84a, "grass", 0xc8a878, "tiles", 0x8a6a4a, "wood", 0x9a5a3a, 0x4fa0c8, "spikes", 0x9a6a3a, 0x5f9a46, 0x9a9488),
  city: b(0x6a6670, "brick", 0x8a8a90, "metal", 0x7a7a80, "tiles", 0x9a9aa0, "tiles", 0x6a5a5a, "brick", 0x8a8a90, 0x4f7fa8, "spikes", 0x6a5038, 0x4f7a46, 0x8a8a90),
  sewer: b(0x4f564a, "brick", 0x5f7a4a, "moss", 0x5a5f54, "tiles", 0x6a6a5a, "tiles", 0x4a4f46, "brick", 0x60665a, 0x5a7a3a, "acid", 0x5a4a34, 0x4f6a3a, 0x6a6a60, true),
  factory: b(0x5a5656, "metal", 0x8a8a8a, "metal", 0x6a6662, "metal", 0x8a7a4a, "metal", 0x4f4b4a, "metal", 0x76726e, 0x4f7a8a, "spikes", 0x6a5a40, 0x4f6a4a, 0x7a7670, true),
  lab: b(0x9aa6ae, "metal", 0xd0dce2, "metal", 0xc4ced4, "tiles", 0xa8d0d0, "tiles", 0x8a96a0, "metal", 0xdce4e8, 0x4fc0c8, "acid", 0x7a7a80, 0x5a9a7a, 0xa0a8b0, true),
  space_station: b(0x50586a, "metal", 0x7a8aa0, "metal", 0x5a6274, "metal", 0x6a7a90, "metal", 0x3f4658, "metal", 0x6a7488, 0x3f8ac8, "spikes", 0x5a5a6a, 0x4a7a6a, 0x7a8294, true),
  alien: b(0x3a5a6a, "crystal", 0x3fd0b0, "moss", 0x2f6a6a, "grass", 0x5a8aa0, "rock", 0x3a4a6a, "crystal", 0x3a8a8a, 0x8a4fd0, "acid", 0x5a4a6a, 0x3fb0a0, 0x5a6a8a),
  sky_islands: b(0x8a6a4a, "soil", 0x86c84f, "grass", 0x7ab84f, "grass", 0xd0c090, "tiles", 0x9a8e7e, "rock", 0x80c050, 0x6fc0f0, "spikes", 0x9a6a3e, 0x6fb84a, 0xa09a90),
  underwater: b(0x5a6a7a, "sand", 0xd8c08a, "sand", 0x6a8a9a, "sand", 0x8aa0a8, "sand", 0x4a5a6a, "rock", 0x6a8090, 0x3f8ab0, "spikes", 0x6a5a4a, 0x3fa08a, 0x6a7a8a),
  candyland: b(0xc87a9a, "candy", 0xfff0f6, "frosting", 0xf0b8d0, "candy", 0xfff0c8, "candy", 0xd890b0, "candy", 0xffd8e8, 0xff9ad0, "spikes", 0xd08a5a, 0x7ad0a0, 0xe0a0c0),
  library: b(0x6a4a34, "wood", 0x8a6a4a, "rock", 0x7a5a40, "wood", 0x8a3a3a, "tiles", 0x5a3f2c, "wood", 0x8a6a4a, 0x4f7fa0, "spikes", 0x7a5232, 0x5a7a46, 0x8a8070, true),
  farm: b(0x7a5536, "soil", 0x8ac04a, "grass", 0x86b04a, "grass", 0xb08a5a, "soil", 0x9a6a46, "wood", 0x8ab450, 0x4fa6c8, "thorns", 0x9a6a3a, 0x6fb046, 0x9a978a),
};

export const roofed = (look: Pick<BiomeLook, "indoor">, far: { biomes: string[] } | null | undefined): boolean =>
  look.indoor || (!!far?.biomes.length && far.biomes.every((id) => BIOME_LOOKS[id]?.indoor));

export const biomeLook = (id: string): BiomeLook => BIOME_LOOKS[id] ?? BIOME_LOOKS.forest!;

export const isRoom = (area: { layout: string }): boolean => area.layout === "top_interior";

const OUTDOOR: ReadonlySet<Surface> = new Set(["soil", "grass", "sand", "snow", "rock", "crystal"]);
const BOARDS = { floor: 0x7a5a40, floorStyle: "wood", path: 0x6a4a34, pathStyle: "wood" } as const;
const PLANKED = { wall: 0x8a6a4a, wallStyle: "wood", wallTop: 0x5a3f2c } as const;

export function placeLook(area: { biome: string; layout: string }): BiomeLook {
  const look = biomeLook(area.biome);
  if (!isRoom(area) || look.indoor) return look;
  return { ...look, ...(OUTDOOR.has(look.floorStyle) ? BOARDS : {}), ...(OUTDOOR.has(look.wallStyle) ? PLANKED : {}), indoor: true };
}

const LAID = /\b(?:planks?|boards?|floorboards?|wooden|tiles?|tiled|carpet|parquet|bricks?|concrete|slabs?|panels?|plates?|metal|flagstones?|stone|plaster|stucco|timber|adobe)\b/i;
const GROWN = /\b(?:grass|moss|mossy|sand|snow|dirt|soil|mud|leaves|ice|lava|hedge|cliff|roots?)\b/i;

export const belongsIndoors = (asset: { desc: string } | null | undefined): boolean => !!asset && LAID.test(asset.desc) && !GROWN.test(asset.desc);

type Chooser = { choose(k: string): { asset?: { desc: string } } | null | undefined };

export function roomSurface(lib: Chooser, area: { biome: string; layout: string }, keys: (string | undefined)[]): (string | undefined)[] {
  if (!isRoom(area) || biomeLook(area.biome).indoor) return keys;
  return keys.filter((k) => !!k && belongsIndoors(lib.choose(k)?.asset));
}

export const objectKey = (lib: { has(k: string): boolean; choose(k: string): { asset?: { roles: string[] } } | null | undefined }, area: { biome: string; room: boolean }, ref: string, type: string): string => {
  const key = lib.has(`object:${ref}`) ? `object:${ref}` : `objtype:${type}:${area.biome}`;
  return area.room && lib.choose(key)?.asset?.roles.includes("building") ? `objtype:${type}:indoors` : key;
};
