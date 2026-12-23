export const DECOR_CATEGORIES = {
  tall: "Tall vertical scenery: trees, giant mushrooms, cacti, crystal spires, pillars, masts.",
  bush: "Medium ground cover: bushes, ferns, coral clumps, machinery housings.",
  rock: "Medium solid-looking obstacles: boulders, rubble, stumps, ice blocks, crates of the biome.",
  small: "Small ground detail: flowers, grass tufts, pebbles, bones, shells, bolts.",
  structure: "Large set pieces: houses, ruins, arches, big machines, wrecks.",
  light: "Things that glow: lanterns, torches, lamp posts, luminous crystals or plants.",
  container: "Breakable or openable clutter: crates, barrels, pots, urns, canisters.",
  hanging: "Hangs from above: vines, chains, stalactites, banners, cables.",
  wall: "Flat decoration for background walls: windows, shelves, banners, panels, carvings.",
  furniture: "Interior objects: tables, chairs, beds, desks, consoles.",
  water: "Water-edge detail: reeds, lily pads, driftwood, coral.",
  sign: "Signposts, notice boards, markers, gravestones.",
} as const;
export type DecorCategory = keyof typeof DECOR_CATEGORIES;

export const slot = {
  player: () => "player",
  enemy: (id: string) => `enemy:${id}`,
  boss: (id: string) => `boss:${id}`,
  npc: (id: string) => `npc:${id}`,
  item: (id: string) => `item:${id}`,
  weapon: (id: string) => `weapon:${id}`,
  projectile: (ownerId: string) => `proj:${ownerId}`,
  object: (id: string) => `object:${id}`,
  objectType: (type: string, biome: string) => `objtype:${type}:${biome}`,
  prop: (biome: string, category: DecorCategory, place?: string) => (place ? `prop:${biome}:${category}:${place}` : `prop:${biome}:${category}`),
  landmark: (id: string) => `landmark:${id}`,
  terrain: (biome: string, part: "ground" | "wall" | "floor" | "path" | "platform" | "road" | "marking" | "sidewalk" | "facade" | "roof" | "sky") => `terrain:${biome}:${part}`,
  vehicle: (id: string) => `vehicle:${id}`,
  ped: (id: string) => `ped:${id}`,
  creature: (id: string) => `creature:${id}`,
  block: (id: string) => `block:${id}`,
  poi: (kind: string, biome: string) => `poi:${kind}:${biome}`,
  cap: (biome: string) => `cap:${biome}`,
  backdrop: (biome: string, depth: "far" | "mid" | "near") => `backdrop:${biome}:${depth}`,
  portrait: (id: string) => `portrait:${id}`,
  titleCard: () => "titlecard",
  state: (base: string, state: string) => `${base}#${state}`,
  wreck: (cls: string) => `vehicle:_wreck_${cls}`,
  fx: (name: string) => `fx:${name}`,
} as const;

export const isSkyFloor = (materialKey: string | undefined): boolean => !!materialKey && materialKey.startsWith("terrain:") && materialKey.endsWith(":sky");
