import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FX_NAMES, type Asset, type AssetManifest, type Frame } from "@gen/spec";
import { fxPool, isDirectionalWreck } from "../assets/states";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
export const libraryManifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;

const stateArtIds = new Set([...libraryManifest.assets.filter(isDirectionalWreck), ...FX_NAMES.flatMap((n) => fxPool(libraryManifest, n))].map((a) => a.id));
export const legacyManifest: AssetManifest = { ...libraryManifest, assets: libraryManifest.assets.filter((a) => !stateArtIds.has(a.id)) };
export const libraryHasStateArt = stateArtIds.size > 0;

export const beforeCultureArt: AssetManifest = { ...libraryManifest, assets: libraryManifest.assets.filter((a) => !a.source.batch.startsWith("cul_")) };

const f = (x = 0): Frame => ({ x, y: 0, w: 10, h: 10, px: 5, py: 10 });
export function fakeAsset(id: string, kind: Asset["kind"], roles: string[], frames: Asset["frames"], extra: Partial<Asset> = {}): Asset {
  return {
    id, kind, name: id, tags: roles, desc: id, biomes: [], file: `${id}.webp`, w: 100, h: 100, frames, tiles: 1, facing: "none",
    hue: 0, hueShare: 0, colors: [], roles, source: { model: "test", sheet: "", batch: "" }, ...extra,
  };
}
const dirs = { dir: [f(0), f(1), f(2), f(3), f(4)], top: [f(5)], wreck: [f(1)] };
export const stateArtManifest: AssetManifest = {
  ...legacyManifest,
  assets: [
    ...legacyManifest.assets,
    fakeAsset("veh_wreck_car_dirs", "vehicle", ["vehicle", "wreck", "car"], dirs, { dirs: 5 }),
    fakeAsset("veh_wreck_boat_dirs", "vehicle", ["vehicle", "wreck", "boat"], dirs, { dirs: 5 }),
    fakeAsset("fx_explosion_seq", "effect", ["effect", "explosion", "flipbook", "fire"], { idle: [f(0), f(1), f(2)] }),
    fakeAsset("fx_fire_loop", "effect", ["effect", "fire", "flipbook", "loop"], { idle: [f(0), f(1)] }),
    fakeAsset("fx_smoke_seq", "effect", ["effect", "smoke", "flipbook"], { idle: [f(0), f(1)] }),
    fakeAsset("fx_debris_wood", "effect", ["effect", "debris", "wood"], { idle: [f(0)] }),
    fakeAsset("fx_scorch", "effect", ["effect", "scorch", "decal", "top"], { idle: [f(0)] }),
  ],
};

export function artBranchManifest(): AssetManifest | undefined {
  if (libraryHasStateArt) return libraryManifest;
  const file = process.env.STATE_ART_MANIFEST ?? "/tmp/claude-0/s/041572463619/scratchpad/manifest-art.json";
  try {
    return JSON.parse(readFileSync(file, "utf8")) as AssetManifest;
  } catch {
    return undefined;
  }
}
