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
  /** "vehicle": a parked vehicle (ref = vehicle id) in an open world. */
  kind: "enemy" | "boss" | "npc" | "object" | "pickup" | "vehicle";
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
    /** Open world: the vehicle or object belongs to the player (a start vehicle, a placed station). */
    owned?: boolean;
    /** Open world: faction id of an enemy or NPC placed for a camp, turf or station. */
    faction?: string;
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
  /** Present only on the one seamless area of an open world (layout "top_open"). */
  open?: OpenArea;
  /**
   * Interiors of an open world: the area the door leads back to. The HUD map shows
   * the parent's map with the door marked, and the guide says "Leave the building".
   */
  parent?: string;
}

/* -------------------------------------------------------------- open world */

/**
 * One district of the open world: a spec region with layout top_open. Districts
 * partition the open area; `OpenArea.districtMap` says which cell belongs to which.
 */
export interface DistrictInfo {
  /** Spec region id. */
  regionId: string;
  name: string;
  biome: string;
  palette: string;
  style: string;
  /** Centre of the district (its label on the map). */
  center: Vec2;
  /** Bounding box of its cells. */
  rect: Rect;
  /** No hostile ambient spawns here. */
  safe: boolean;
  /** Ambient density tiers copied from the spec, 0..5. */
  traffic: number;
  peds: number;
}

export interface RoadNode {
  x: number;
  y: number;
}

/**
 * A road or path segment between two nodes. Drawn on the map, followed by traffic,
 * by the GPS route and by bots. Roads are already carved into tiles and materials;
 * the graph is the same information in a form agents can search.
 */
export interface RoadEdge {
  a: number;
  b: number;
  /** street: two-lane city road. avenue: four lanes. path: unpaved, no traffic. water: a boat lane. */
  kind: "street" | "avenue" | "path" | "water";
  /** Width in tiles. */
  w: number;
}

export interface RoadGraph {
  nodes: RoadNode[];
  edges: RoadEdge[];
}

/** A point of interest: every landmark of a district, plus generated ones (garages, shops, camps). */
export interface Poi {
  /** Landmark id for authored ones; "poi_<n>" for generated ones. */
  id: string;
  /** POI_KINDS id. */
  kind: string;
  name: string;
  x: number;
  y: number;
  /** Region id of the district it is in. */
  district: string;
  /** Area id of its interior, when it has one. */
  interior?: string;
  /** The door tile in front of the building, where the player stands to go in. */
  door?: Vec2;
}

/**
 * A building of an open world, so the 3D renderer can extrude it with facade and
 * roof textures instead of a generic wall. Its footprint tiles are Solid in `tiles`.
 */
export interface Building {
  rect: Rect;
  /** Height in floors, 1..12; the renderer multiplies by its floor height. */
  floors: number;
  /** Slot key of the facade texture ("terrain:<biome>:facade") and roof ("terrain:<biome>:roof"). */
  facade: string;
  roof: string;
  /** Poi id when the building is one. */
  poi?: string;
  // X1 exploration (docs/FLESHOUT.md); absent unless spec.open.explore asks for it.
  /** The door tile in front of an ordinary building that can be entered, and the area id of its interior. */
  door?: Vec2;
  interior?: string;
  /** The roof is flat and can be walked on once reached (a Climb leads to it, or a jump from a neighbour). */
  walkRoof?: boolean;
}

/** X1: a way up or down. Built only when spec.open.explore.roofs is above 0. */
export interface Climb {
  /** "ladder" | "pipe" | "vines" | "stairs": go up here and come down here. "zipline": ride from here to `to`, one way. */
  kind: string;
  /** The tile to stand on to use it (street level, or the roof for a zip line's start). */
  x: number;
  y: number;
  /** Where the player ends up: a roof tile, or the far end of the zip line. */
  to: Vec2;
  /** Index into OpenArea.buildings of the roof it reaches; -1 when it reaches a ledge or the ground. */
  building: number;
}

/** X1: something hidden. Found by walking onto it (collectible) or searching it (stash). */
export interface Secret {
  id: string;
  /** "stash" | "collectible" | "note" */
  kind: string;
  /** Area it is in: the open area, or a building interior. */
  area: string;
  x: number;
  y: number;
  /** 0 on the ground, 1 on a rooftop. */
  level: number;
  /** Item id it gives; "" = money. */
  item: string;
}

/**
 * The open-world part of an Area. Everything a system needs to work at the scale of
 * a whole world without scanning every tile: districts, roads, points of interest,
 * buildings, the block layer and the chunk grid that streaming is organised by.
 */
export interface OpenArea {
  /** Tiles per chunk side (OPEN.chunk). Spawns, decor and renderer meshes are grouped by chunk. */
  chunk: number;
  districts: DistrictInfo[];
  /** Cell size in tiles of `districtMap`. */
  districtCell: number;
  /** Row-major index into `districts` per cell, ceil(w/cell) * ceil(h/cell) entries. */
  districtMap: number[];
  roads: RoadGraph;
  pois: Poi[];
  buildings: Building[];
  /**
   * Row-major block per tile: 0 none, otherwise a 1-based index into BuiltWorld.blocks.
   * A solid block's tile is Tile.Solid; a non-solid block (plant, torch) leaves the tile walkable.
   */
  block: number[];
  /**
   * Row-major visual ground height per tile in tiles (0 = sea level). The simulation is
   * flat and ignores it; the 3D renderer raises terrain and entities by it. Walkable
   * neighbours never differ by more than OPEN.maxStep; steeper steps are Solid cliffs.
   */
  elev?: number[];
  /** Per chunk, row-major: indexes into Area.spawns of the spawns in that chunk, for streaming. */
  chunkSpawns: number[][];
  /** Per chunk, row-major: indexes into Area.decor, for streaming. */
  chunkDecor: number[][];
  /** Safe circles (home base, towns) where nothing hostile spawns. */
  safe: { x: number; y: number; r: number }[];
  // X1 exploration (docs/FLESHOUT.md); absent unless spec.open.explore asks for them.
  climbs?: Climb[];
  secrets?: Secret[];
}

export interface BuiltWorld {
  seed: number;
  areas: Record<string, Area>;
  startArea: string;
  /** Anchor name inside the start area. */
  startAnchor: string;
  /** Open world: block ids by index; index 0 is "" (no block). OpenArea.block indexes into it. */
  blocks?: string[];
}

/** Index of the chunk containing a point of an open area. */
export const chunkIndex = (a: Area, x: number, y: number): number => {
  const c = a.open?.chunk ?? 32;
  const cols = Math.ceil(a.w / c);
  return Math.floor(y / c) * cols + Math.floor(x / c);
};

/** District (spec region id) under a point of an open area, or the area's own region elsewhere. */
export const districtAt = (a: Area, x: number, y: number): string => {
  const o = a.open;
  if (!o) return a.regionId;
  const cols = Math.ceil(a.w / o.districtCell);
  const cx = Math.max(0, Math.min(cols - 1, Math.floor(x / o.districtCell)));
  const cy = Math.max(0, Math.floor(y / o.districtCell));
  const i = o.districtMap[cy * cols + cx];
  return i === undefined ? a.regionId : o.districts[i]?.regionId ?? a.regionId;
};

export const tileAt = (a: Area, x: number, y: number): number =>
  x < 0 || y < 0 || x >= a.w || y >= a.h ? Tile.Solid : a.tiles[y * a.w + x]!;
