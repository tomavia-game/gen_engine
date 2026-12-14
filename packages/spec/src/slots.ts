/**
 * Slot keys: how generators, the runtime and the asset stage talk about art
 * without knowing asset ids.
 *
 * A generator writes `prop:forest:tree` into a Decor entry. The asset stage
 * resolves that key to one asset plus alternates, so a forest gets several
 * different trees. The renderer picks among them by a hash of the position,
 * which keeps placement deterministic.
 */

/** Decor categories every biome provides. Assets carry these in `roles`. */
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
  /** Projectile fired by a weapon or enemy id. */
  projectile: (ownerId: string) => `proj:${ownerId}`,
  /** A spec WorldObject with its own look. */
  object: (id: string) => `object:${id}`,
  /** Generic look for an object type in a biome: doors, chests, switches. */
  objectType: (type: string, biome: string) => `objtype:${type}:${biome}`,
  /**
   * `place` (optional, additive): the kind of room a piece belongs to (an interior's point-of-interest
   * kind: shop, clinic, station, home, hangout, workshop), so a clinic gets a bed and a shop a counter
   * (#27). `prop:<biome>:<category>:<place>`; a bundle without that slot draws `prop:<biome>:<category>`.
   */
  prop: (biome: string, category: DecorCategory, place?: string) => (place ? `prop:${biome}:${category}:${place}` : `prop:${biome}:${category}`),
  landmark: (id: string) => `landmark:${id}`,
  /**
   * Side view: fill texture for solid ground. Top view: wall texture. Open worlds add
   * road (asphalt or packed dirt), marking (lane lines, tiled along a road), sidewalk,
   * facade (building wall, tiles horizontally per floor) and roof.
   */
  terrain: (biome: string, part: "ground" | "wall" | "floor" | "path" | "platform" | "road" | "marking" | "sidewalk" | "facade" | "roof" | "sky") => `terrain:${biome}:${part}`,
  /** Open world: a vehicle or mount (directional sprite set, see Asset.dirs). */
  vehicle: (id: string) => `vehicle:${id}`,
  /** Open world: an ambient pedestrian look. */
  ped: (id: string) => `ped:${id}`,
  /** Open world: an animal from `spec.creatures` (prey, herd, pet, steed or fish). Drawn in code when unresolved. */
  creature: (id: string) => `creature:${id}`,
  /**
   * Open world: a block. Trees, plants, lights and stations resolve to upright props;
   * rock, ore, soil, built and seal blocks resolve to seamless textures drawn on cubes.
   */
  block: (id: string) => `block:${id}`,
  /** Open world: the building or set piece of a generated point of interest (garage, clinic, camp). */
  poi: (kind: string, biome: string) => `poi:${kind}:${biome}`,
  cap: (biome: string) => `cap:${biome}`,
  backdrop: (biome: string, depth: "far" | "mid" | "near") => `backdrop:${biome}:${depth}`,
  portrait: (id: string) => `portrait:${id}`,
  titleCard: () => "titlecard",
  // State visuals (feedback round, stream B; packages/spec/src/visuals.ts). All optional: a bundle
  // without them draws the runtime's stand-in.
  /** A state of something another slot draws: `vehicle:cargo_van#wreck`, `objtype:crate:forest#broken`. */
  state: (base: string, state: string) => `${base}#${state}`,
  /**
   * The wreck shared by a vehicle size class (car, heavy, bike, boat, cart, hover). Spec ids cannot
   * start with "_", so the key never collides with a vehicle's own slot.
   */
  wreck: (cls: string) => `vehicle:_wreck_${cls}`,
  /** A game-wide effect (`FxName`): explosion, fire and smoke flipbooks, debris pieces, scorch decals. */
  fx: (name: string) => `fx:${name}`,
} as const;

/**
 * Is this floor material open sky (`terrain:<biome>:sky`)? In an islands world whose biome is airy the channel
 * between islands keeps water tiles for the simulation and carries this material, which tells a renderer to draw
 * a void rather than a water surface, and the simulation that nothing floats or is fished there.
 */
export const isSkyFloor = (materialKey: string | undefined): boolean => !!materialKey && materialKey.startsWith("terrain:") && materialKey.endsWith(":sky");
