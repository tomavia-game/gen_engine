import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { GameSpec, ResolvedAssets } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [src, name] = process.argv.slice(2);
if (!src || !name) throw new Error("usage: study-bundle.ts <bundle.json> <name>");
const b = JSON.parse(readFileSync(src, "utf8")) as { spec: GameSpec; assets: ResolvedAssets; balance?: Record<string, number> };
const seed = b.spec.meta.seed ?? 1;
const world = buildWorld(b.spec, seed);
const out = join(root, "dev/dist/games");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, `${name}.json`), JSON.stringify({ spec: b.spec, world, assets: b.assets, balance: b.balance ?? {} }));
console.log(`wrote dev/dist/games/${name}.json (seed ${seed}, start ${world.startArea})`);
