/**
 * Asset library contract.
 *
 * The library is a set of image files plus one manifest. It lives in the repo
 * under /library, is synced to object storage, and is served from the CDN.
 * Games reference assets by id; nothing in a spec embeds pixels.
 */

export type AssetKind =
  | "character" // heroes and NPCs, usually animated
  | "enemy"
  | "boss"
  | "prop" // upright scenery and interactables
  | "item" // pickups and inventory icons
  | "weapon" // held weapon sprites swung by the renderer
  | "projectile"
  | "effect"
  | "texture" // seamless tiles for terrain, floors, walls
  | "cap" // terrain top-edge strips (grass fringe, snow)
  | "backdrop" // parallax layers and skies
  | "portrait"
  | "titlecard"
  | "ui"
  | "vehicle" // open world: cars, boats, mounts; directional (see Asset.dirs)
  | "creature"; // open world animals (spec.creatures): one side view facing right, pivot at the feet

/** A rectangle in the image, in pixels, with the pivot the renderer anchors on. */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Pivot inside the frame in pixels. Upright things pivot at bottom-centre (feet). */
  px: number;
  py: number;
}

/** Animation names an animated asset may provide. Missing ones are animated procedurally. */
/** Object states use "open", "closed", "on", "off". */
export type AnimName =
  | "idle" | "walk" | "jump" | "attack" | "hurt" | "tell" | "dead" | "cast"
  | "open" | "closed" | "on" | "off"
  /**
   * Directional sprites (open world vehicles and mounts): one frame per drawn compass
   * direction, in the order south, south-east, east, north-east, north as seen by the
   * 3D camera from above and behind (`Asset.dirs` says how many). West-facing views
   * are mirrors of east-facing ones.
   */
  | "dir"
  /** Straight-down view for the 2D top-down renderer, facing east (rotated freely). */
  | "top"
  /** Wrecked vehicle, any direction. */
  | "wreck";

export interface Asset {
  id: string;
  kind: AssetKind;
  name: string;
  /** Search tags, lower case. Include what it is, its biome/theme, mood, colour and role. */
  tags: string[];
  /** One sentence describing it, for search and for the matching model. */
  desc: string;
  biomes: string[];
  /** Path relative to the library root, also the CDN key. */
  file: string;
  /** Pixel size of the file. */
  w: number;
  h: number;
  /** Frames by animation. Static assets have a single "idle" frame. */
  frames: Partial<Record<AnimName, Frame[]>>;
  /** Intended height in tiles when drawn at scale 1. */
  tiles: number;
  /** Which way a directional sprite faces in the file. */
  facing: "right" | "front" | "none";
  /** Dominant hue in degrees and its share of opaque pixels, for recolouring and matching. */
  hue: number;
  hueShare: number;
  /** Representative colours, most common first. */
  colors: string[];
  /** For textures and backdrops: which axes tile seamlessly. */
  tile?: "xy" | "x";
  /** Emissive assets (lanterns, crystals): light radius in tiles and colour. */
  light?: { r: number; color: string };
  /** Collision footprint hint as a fraction of the sprite: width and height. */
  solid?: { w: number; h: number };
  /** Role hints for generators: "tree", "rock", "building", "light", "container", "foliage", "flying", "humanoid"... */
  roles: string[];
  /**
   * Directional sprites only: how many compass directions `frames.dir` holds (5: S, SE,
   * E, NE, N; mirrored for the west half). Absent for everything else.
   */
  dirs?: number;
  source: { model: string; sheet: string; batch: string };
}

export interface AssetManifest {
  version: number;
  style: string;
  generatedAt: string;
  assets: Asset[];
}

/**
 * Slot keys are how generators and the runtime ask for "some forest tree"
 * without knowing ids. The asset stage resolves each slot a game uses to a
 * concrete asset id (plus optional recolour) and stores the result here.
 */
export interface ResolvedAssets {
  /** CDN base URL for library files. */
  base: string;
  /** slot key or spec entity path (for example "enemy:moss_crab") to resolved asset. */
  slots: Record<string, {
    asset: string;
    /** Other assets that also fit the slot; the renderer varies among them by position hash. */
    alts?: string[];
    hue?: number;
    tint?: string;
    scale?: number;
    /** Absolute URL for assets generated for this game (not in the library). */
    url?: string;
  }>;
  /** Manifest entries for every asset referenced above, so the runtime needs no second fetch. */
  assets: Record<string, Asset>;
}
