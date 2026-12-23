import type { BriefCatalog, WrittenBrief } from "../src/brief";
import { readBriefs } from "../src/brief";
import { catalogOf, loadGame, type BundleSource } from "./bundle";
import { diskFs } from "./files";

export async function catalogOrNull(game: string, version: number, source: BundleSource): Promise<BriefCatalog | null> {
  try {
    const loaded = await loadGame(game, source, version);
    if (loaded.version !== null && loaded.version !== version) console.error(`note: the play data is of version ${version}, the bundle found is version ${loaded.version}`);
    return catalogOf(loaded, version);
  } catch (err) {
    console.error(`note: no catalog for ${game} (${err instanceof Error ? err.message : String(err)}); the brief shows ids in place of names`);
    return null;
  }
}

export async function briefsIn(dir: string, source: BundleSource, only?: string): Promise<Map<string, WrittenBrief>> {
  const fs = only ? { ...diskFs, list: async (path: string) => (await diskFs.list(path)).filter((f) => f === `${only}.json`) } : diskFs;
  return readBriefs({ fs, dir, ...(source.base ? { site: source.base } : {}), catalog: (game, version) => catalogOrNull(game, version, source) });
}
