import type { ScarChange, ScarKind } from "./living";
import type { Site, SiteClock, StuffLink } from "./signature";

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

export const Tile = {
  Empty: 0,
  Solid: 1,
  OneWay: 2,
  Ladder: 3,
  Hazard: 4,
  Water: 5,
  Pit: 6,
  Breakable: 7,
  Low: 8,
} as const;
export type TileKind = (typeof Tile)[keyof typeof Tile];

export interface Material {
  key: string;
  cap?: string;
}

export interface Room {
  id: string;
  rect: Rect;
  beat: string;
  lock: boolean;
  seal: boolean;
}

export interface Spawn {
  uid: string;
  kind: "enemy" | "boss" | "npc" | "object" | "pickup" | "vehicle";
  ref: string;
  objectType?: string;
  x: number;
  y: number;
  room?: string;
  dormant?: boolean;
  props?: {
    gate?: { kind: string; ref: string; n: number };
    item?: string;
    flag?: string;
    text?: string;
    toArea?: string;
    toAnchor?: string;
    path?: Vec2[];
    period?: number;
    w?: number;
    h?: number;
    hidden?: boolean;
    dir?: number;
    owned?: boolean;
    faction?: string;
    clock?: SiteClock;
    keep?: boolean;
    heavy?: boolean;
    cuts?: string;
  };
}

export interface Decor {
  key: string;
  x: number;
  y: number;
  layer: "far" | "back" | "mid" | "front";
  scale: number;
  flip: boolean;
  light?: { r: number; color: string };
  sway?: boolean;
}

export interface Exit {
  id: string;
  rect: Rect;
  toArea: string;
  toAnchor: string;
  gate?: { kind: string; ref: string; n: number };
  name?: string;
}

export interface Area {
  id: string;
  regionId: string;
  view: "side" | "top";
  layout: string;
  w: number;
  h: number;
  tiles: number[];
  mat: number[];
  materials: Material[];
  floor?: number[];
  rooms: Room[];
  spawns: Spawn[];
  decor: Decor[];
  anchors: Record<string, Vec2>;
  exits: Exit[];
  biome: string;
  palette: string;
  lighting: string;
  weather: string;
  backdrop: string[];
  route: Vec2[];
  open?: OpenArea;
  parent?: string;
  phase?: number[];
  stuff?: number[];
  links?: StuffLink[];
  sites?: Site[];
  scars?: Record<string, ScarChange>;
  scarred?: ScarKind[];
  pads?: { id: string; x: number; y: number }[];
}

export interface DistrictInfo {
  regionId: string;
  name: string;
  biome: string;
  palette: string;
  style: string;
  center: Vec2;
  rect: Rect;
  safe: boolean;
  traffic: number;
  peds: number;
  scarred?: ScarKind[];
}

export interface RoadNode {
  x: number;
  y: number;
}

export interface RoadEdge {
  a: number;
  b: number;
  kind: "street" | "avenue" | "path" | "water";
  w: number;
}

export interface RoadGraph {
  nodes: RoadNode[];
  edges: RoadEdge[];
}

export interface Poi {
  id: string;
  kind: string;
  name: string;
  x: number;
  y: number;
  district: string;
  interior?: string;
  door?: Vec2;
}

export interface Building {
  rect: Rect;
  floors: number;
  facade: string;
  roof: string;
  poi?: string;
  door?: Vec2;
  interior?: string;
  walkRoof?: boolean;
}

export interface Climb {
  kind: string;
  x: number;
  y: number;
  to: Vec2;
  building: number;
}

export interface Secret {
  id: string;
  kind: string;
  area: string;
  x: number;
  y: number;
  level: number;
  item: string;
}

export interface OpenArea {
  chunk: number;
  districts: DistrictInfo[];
  districtCell: number;
  districtMap: number[];
  roads: RoadGraph;
  pois: Poi[];
  buildings: Building[];
  block: number[];
  elev?: number[];
  chunkSpawns: number[][];
  chunkDecor: number[][];
  safe: { x: number; y: number; r: number }[];
  climbs?: Climb[];
  secrets?: Secret[];
}

export interface BuiltWorld {
  seed: number;
  areas: Record<string, Area>;
  startArea: string;
  startAnchor: string;
  blocks?: string[];
}

export const chunkIndex = (a: Area, x: number, y: number): number => {
  const c = a.open?.chunk ?? 32;
  const cols = Math.ceil(a.w / c);
  return Math.floor(y / c) * cols + Math.floor(x / c);
};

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
