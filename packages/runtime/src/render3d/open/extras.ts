/**
 * Seam for the 3D presentation of the systems added by docs/FLESHOUT.md.
 *
 * Each work package has one file in ./flesh/ that exports a factory. OpenWorld3D calls
 * every factory when a world is built and then calls the layers each frame, so a
 * package adds meshes, cards and effects without touching the renderer itself.
 */
import type * as THREE from "three";
import type { EntityView, SimEvent, SimState } from "@gen/spec";
import type { OpenInit } from "./OpenWorld3D";
import { cityExtra } from "./flesh/city";
import { clarityExtra } from "./flesh/clarity";
import { exploreExtra } from "./flesh/explore";
import { itemsExtra } from "./flesh/items";
import { lifeExtra } from "./flesh/life";
import { storyExtra } from "./flesh/story";
import { wildExtra } from "./flesh/wild";

export interface OpenExtraCtx {
  /** Spec, world, the open area, the asset library, textures, quality: everything the renderer was built with. */
  init: OpenInit;
  /** Add meshes here; it is the open world's own group (world units are tiles, y is up, a tile at (x, y) is at (x, h, y)). */
  group: THREE.Group;
  /** Ground height in tiles at a tile position, and the height to stand an entity at (roofs and bridges included). */
  ground(x: number, y: number): number;
  stand(x: number, y: number): number;
  /**
   * True inside a building, a solid block, a rock or under the ground at (x, height, sim y): what
   * the chase camera collides with. Layers use it for sightlines (a sign behind a building).
   */
  solid?(x: number, h: number, y: number): boolean;
  /**
   * The camera: the point it follows, its heading in radians and the three.js camera.
   * F1: `mode` is "overhead", "chase" or "first"; `pitch` the tilt in radians in chase and
   * first person (positive up, 0 overhead). In chase and first person the camera stands at
   * eye or shoulder height and sees to the horizon: draw upright things (cards facing the
   * camera, see `uCamUp`), not only ground decals, and keep markers readable side on.
   */
  view(): ExtraView;
}

export interface ExtraView {
  x: number;
  y: number;
  yaw: number;
  camera: THREE.Camera;
  pitch?: number;
  mode?: "overhead" | "chase" | "first";
  /**
   * D2: the fade band of the chase and first-person cameras (centre, inner and outer radius in
   * tiles), null with the overhead camera. Anything a layer draws over a moving thing fades
   * with it (`fadeAlpha` in ../billboard.ts), so a bubble or a marker never shows where its
   * owner is not drawn (OPEN_FAIR: nothing hostile appears inside what the player can see).
   */
  fade?: { x: number; y: number; inner: number; outer: number } | null;
  /** D2: the player's height above the ground (a roof, a ladder), tiles. */
  lift?: number;
}

export interface OpenExtra {
  /** Per frame, before the camera moves. `alpha` is the interpolation fraction between sim ticks. */
  prepare?(state: SimState, events: readonly SimEvent[], alpha: number, dt: number): void;
  /** Per frame, after the camera moved. `px, py` is the player (or the vehicle driven). */
  finish?(state: SimState, dt: number, px: number, py: number): void;
  /**
   * Entities this layer draws itself. The renderer's generic sprite path skips an entity
   * any layer claims (an animal drawn as a model, a companion with its own marker).
   */
  claims?(e: EntityView): boolean;
  dispose(): void;
}

export type OpenExtraFactory = (ctx: OpenExtraCtx) => OpenExtra | null;

/** In draw order. */
export const OPEN_EXTRAS: readonly OpenExtraFactory[] = [exploreExtra, wildExtra, cityExtra, lifeExtra, storyExtra, clarityExtra, itemsExtra];
