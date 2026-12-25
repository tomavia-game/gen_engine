import type { BuiltWorld, GameSpec, ResolvedAssets } from "@gen/spec";
import { resolveBuildWorld } from "../src/player/deps";
import { drawnArt } from "./drawnArt";

export interface Bundled {
  spec: GameSpec;
  world: BuiltWorld;
  assets: ResolvedAssets;
}

export async function bundled(q: URLSearchParams, fallback: string): Promise<Bundled> {
  const own = q.get("bundle");
  const b = (await (await fetch(own ? `./dist/games/${own}.json` : fallback)).json()) as Omit<Bundled, "world"> & { world?: BuiltWorld; seed?: number };
  const world = b.world ?? resolveBuildWorld()!(b.spec, b.seed ?? 1);
  Object.assign(b.spec.look, drawnArt(q));
  return { spec: b.spec, world, assets: b.assets };
}
