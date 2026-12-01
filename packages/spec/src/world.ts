/**
 * BuiltWorld: what the generators produce from (spec, seed) and what the
 * simulation and both renderers consume. Geometry never comes from a model.
 *
 * Coordinates
 * - Units are tiles. One tile is 1.0 world units. Entities use float positions.
 * - x grows right, y grows down, in both views. Side view has gravity along +y.
 *   Top view has no gravity; y is "south". The 3D renderer maps (x, y) to the
 *   ground plane and treats `z` (height) as up.
 * - An entity's position is the centre of its feet: bottom-centre of its
 *   collider in side view, centre of its footprint in top view.
 */

export interface Vec2 {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Collision class of a cell. */
export const Tile = {
  Empty: 0,
  /** Blocks everything. */
  Solid: 1,
  /** Side view: can be jumped up through and dropped down through. */
  OneWay: 2,
  /** Side view: climbable. */
  Ladder: 3,
  /** Damages on touch (spikes, lava surface, thorns). */
  Hazard: 4,
  /** Blocks walking unless the player can swim; never blocks flyers or projectiles. */
  Water: 5,
  /** Top view: a hole. Blocks walkers; falling in costs health and respawns at the last safe tile. */
  Pit: 6,
  /** Solid until broken by an attack, bomb or ground pound. */
  Breakable: 7,
  /** Top view: low obstacle that blocks walking but not projectiles (fences, hedges). */
  Low: 8,
} as const;
export type TileKind = (typeof Tile)[keyof typeof Tile];

/**
 * A surface material. `key` names a texture slot the asset stage resolves
 * (for example "terrain:forest:ground", see slots.ts); the renderer falls back to the biome
 * default when unresolved.
 */
export interface Material {
  key: string;
  /** Decorative edge drawn on exposed top edges in side view: grass fringe, snow cap. */
  cap?: string;
}

/** A camera and activation rectangle: a dungeon room, or a section of a stage. */
export interface Room {
  id: string;
  rect: Rect;
  /** The beat that produced this room, for bots and debugging. */
  beat: string;
  /** Camera locks to the room (dungeon rooms, arenas, boss fights). */
  lock: boolean;
  /** Doors of this room close while it contains live enemies. */
  seal: boolean;
}

/** Something the sim instantiates when the area loads. */
export interface Spawn {
  /** Unique within the area. Stable across runs with the same seed. */
  uid: string;
  kind: "enemy" | "boss" | "npc" | "object" | "pickup";
  /** enemy / boss / npc / item id from the spec, or a WorldObject id. */
  ref: string;
  /** For generator-placed objects that have no spec entry: the object type. */
  objectType?: string;
  x: number;
  y: number;
  room?: string;
  /** Spawn only when triggered (ambush, waves, rule). */
  dormant?: boolean;
  /** Object parameters resolved by the generator. */
  props?: {
    gate?: { kind: string; ref: string; n: number };
    item?: string;
    flag?: string;
    text?: string;
    /** Door, portal, exit: destination. */
    toArea?: string;
    toAnchor?: string;
    /** Moving things: path in tiles and seconds per loop. */
    path?: Vec2[];
    period?: number;
    /** Size in tiles for objects that are not one tile. */
    w?: number;
    h?: number;
    hidden?: boolean;
    /** Facing or direction, radians. */
    dir?: number;
  };
}

/** Visual-only scenery. Never collides; the sim ignores it. */
export interface Decor {
  /** Slot key: usually "prop:<biome>:<category>", also "landmark:<id>" or "objtype:<type>:<biome>" (see slots.ts). */
  key: string;
  x: number;
  y: number;
  /**
   * Draw order band. "back" is behind entities, "front" is in front of them.
   * In top view and 3D, "mid" props are depth-sorted with entities by y.
   */
  layer: "far" | "back" | "mid" | "front";
  scale: number;
  flip: boolean;
  /** Emits light (lanterns, crystals, lava). Radius in tiles. */
  light?: { r: number; color: string };
  /** Sways in wind (foliage). */
  sway?: boolean;
}

export interface Exit {
  id: string;
  rect: Rect;
  toArea: string;
  toAnchor: string;
  gate?: { kind: string; ref: string; n: number };
}

/** One contiguous playable space, generated from one spec region. */
export interface Area {
  id: string;
  regionId: string;
  view: "side" | "top";
  layout: string;
  w: number;
  h: number;
  /** Row-major collision grid, length w*h, values from Tile. */
  tiles: number[];
  /** Row-major index into `materials` for cells that draw terrain; 0 means none. */
  mat: number[];
  /** Index 0 is unused. */
  materials: Material[];
  /** Top view: row-major floor material index for walkable ground. */
  floor?: number[];
  rooms: Room[];
  spawns: Spawn[];
  decor: Decor[];
  /** Named points: "start", landmark ids, "boss", "exit:<region>", arrival points. */
  anchors: Record<string, Vec2>;
  exits: Exit[];
  biome: string;
  palette: string;
  lighting: string;
  weather: string;
  /** Parallax / backdrop layer keys, far to near. */
  backdrop: string[];
  /**
   * The route the generator intended, as ordered waypoints. Bots may use it as
   * a hint; verification must still prove the route with real physics.
   */
  route: Vec2[];
}

export interface BuiltWorld {
  seed: number;
  areas: Record<string, Area>;
  startArea: string;
  /** Anchor name inside the start area. */
  startAnchor: string;
}

export const tileAt = (a: Area, x: number, y: number): number =>
  x < 0 || y < 0 || x >= a.w || y >= a.h ? Tile.Solid : a.tiles[y * a.w + x]!;
