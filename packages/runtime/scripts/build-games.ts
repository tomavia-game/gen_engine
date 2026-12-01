// Build game bundles for the harness: spec + generated world + assets resolved
// from the real library (no model call). Writes dev/dist/games/<name>.json.
// Usage: npx tsx scripts/build-games.ts [name ...]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest, GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { syntheticSpec } from "@gen/worldgen/synthetic";
import { resolveFromLibrary } from "../dev/libraryResolve";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "../../library/manifest.json"), "utf8")) as AssetManifest;

interface Synth {
  layout: string;
  biome: string;
  palette: string;
  lighting: string;
  weather: string;
  hero: string;
  foes: string[];
  boss: string;
  npc: string;
  seed: number;
  next?: { biome: string; palette: string; lighting: string; weather: string };
}

/** A spread of biomes, palettes and lighting across both views. */
export const SYNTH: Record<string, Synth> = {
  jungle_side: { layout: "side_linear", biome: "jungle", palette: "jungle_canopy", lighting: "day", weather: "none", hero: "jungle explorer with a machete", foes: ["jungle frog", "jungle snake", "jungle bat", "jungle beetle"], boss: "giant jungle beast", npc: "jungle villager", seed: 3 },
  cave_side: { layout: "side_hub", biome: "cave", palette: "deep_cave", lighting: "dark", weather: "dust", hero: "miner with a lantern and pickaxe", foes: ["cave bat", "cave slime", "rock crab", "cave spider"], boss: "cave worm", npc: "old miner", seed: 5 },
  volcano_side: { layout: "side_vertical", biome: "volcano", palette: "lava_core", lighting: "eerie", weather: "embers", hero: "fire knight", foes: ["lava slime", "fire bat", "magma golem", "fire imp"], boss: "lava dragon", npc: "blacksmith", seed: 7 },
  castle_side: { layout: "side_arena", biome: "castle", palette: "royal_hall", lighting: "interior", weather: "none", hero: "young knight with a sword", foes: ["skeleton soldier", "armored knight", "ghost", "bat"], boss: "dark king", npc: "castle guard", seed: 11 },
  candy_side: { layout: "side_linear", biome: "candyland", palette: "candy_pop", lighting: "day", weather: "petals", hero: "cute girl with a lollipop", foes: ["gummy bear", "candy slime", "cupcake", "jelly"], boss: "giant cake monster", npc: "candy merchant", seed: 13 },
  snow_side: { layout: "side_linear", biome: "snow", palette: "frost_moon", lighting: "night", weather: "snow", hero: "penguin adventurer", foes: ["ice slime", "snow wolf", "yeti", "ice bat"], boss: "ice giant", npc: "eskimo", seed: 17 },
  desert_top: { layout: "top_overworld", biome: "desert", palette: "desert_gold", lighting: "day", weather: "dust", hero: "desert nomad", foes: ["scorpion", "sand snake", "mummy", "vulture"], boss: "sand worm", npc: "desert merchant", seed: 19 },
  crypt_top: { layout: "top_dungeon", biome: "crypt", palette: "haunted_violet", lighting: "night", weather: "fog", hero: "monk with a staff", foes: ["skeleton", "ghost", "zombie", "bat"], boss: "lich", npc: "gravekeeper", seed: 23 },
  snowtown_top: { layout: "top_town", biome: "village", palette: "snow_day", lighting: "day", weather: "snow", hero: "boy in a red scarf", foes: ["wolf", "boar", "bandit", "crow"], boss: "bandit chief", npc: "villager", seed: 29 },
  crystal_top: { layout: "top_chambers", biome: "crystal_cave", palette: "crystal_glow", lighting: "dark", weather: "spores", hero: "mage with a glowing staff", foes: ["crystal golem", "crystal bat", "slime", "spider"], boss: "crystal queen", npc: "hermit", seed: 31 },
  autumn_top: { layout: "top_overworld", biome: "autumn_woods", palette: "autumn_rust", lighting: "dusk", weather: "leaves", hero: "fox adventurer", foes: ["mushroom creature", "boar", "owl", "beetle"], boss: "ancient treant", npc: "forest witch", seed: 37 },
  factory_top: { layout: "top_arena", biome: "factory", palette: "rust_works", lighting: "night", weather: "embers", hero: "robot mechanic", foes: ["robot drone", "rat", "steam golem", "spider bot"], boss: "giant machine", npc: "engineer", seed: 41 },
};

function synth(name: string, s: Synth): GameSpec {
  const spec = syntheticSpec({ layout: s.layout, seed: s.seed, biome: s.biome, size: "M", difficulty: 4 });
  spec.meta.title = name;
  spec.player.look.tags = s.hero;
  spec.enemies.forEach((e, i) => (e.look.tags = s.foes[i % s.foes.length]!));
  spec.bosses.forEach((b) => (b.look.tags = s.boss));
  spec.npcs.forEach((n) => (n.look.tags = s.npc));
  spec.weapons.forEach((w) => (w.look = { tags: "sword" }));
  const main = spec.regions[0]!;
  Object.assign(main, { palette: s.palette, lighting: s.lighting, weather: s.weather });
  const next = spec.regions[1]!;
  Object.assign(next, s.next ?? { biome: s.biome, palette: s.palette, lighting: s.lighting, weather: s.weather });
  return spec;
}

const out = join(root, "dev/dist/games");
mkdirSync(out, { recursive: true });

// --import <bundle.json> <name>: copy a pipeline-generated bundle (spec + assets), regenerate its
// world here and point its assets at the harness's /library/.
const imp = process.argv.indexOf("--import");
if (imp >= 0) {
  const path = process.argv[imp + 1]!, name = process.argv[imp + 2] ?? "imported";
  const raw = JSON.parse(readFileSync(path, "utf8")) as { spec: GameSpec; assets: import("@gen/spec").ResolvedAssets };
  const world = buildWorld(raw.spec, raw.spec.meta.seed);
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ spec: raw.spec, world, assets: { ...raw.assets, base: "/library/" } }));
  console.log(`${name}: imported ${Object.keys(world.areas).join(",")} slots=${Object.keys(raw.assets.slots).length}`);
  process.exit(0);
}
// --spec <file.json> <name>: a spec alone, or any file with a `spec` field (a pipeline smoke
// result, a text dump); its art is resolved from the library with no model call.
const sp = process.argv.indexOf("--spec");
if (sp >= 0) {
  const path = process.argv[sp + 1]!, name = process.argv[sp + 2] ?? "imported";
  const raw = JSON.parse(readFileSync(path, "utf8")) as { spec?: GameSpec } & GameSpec;
  const spec = raw.spec ?? raw;
  const world = buildWorld(spec, spec.meta.seed);
  const assets = resolveFromLibrary(manifest, spec, world, "/library/");
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ spec, world, assets }));
  console.log(`${name}: "${spec.meta.title}" ${Object.keys(world.areas).join(",")} slots=${Object.keys(assets.slots).length}`);
  process.exit(0);
}
const want = process.argv.slice(2);
const games: Record<string, GameSpec> = { side_emberwake: FIXTURES.side_emberwake!, top_lanternfox: FIXTURES.top_lanternfox! };
for (const [k, s] of Object.entries(SYNTH)) games[k] = synth(k, s);
for (const [name, spec] of Object.entries(games)) {
  if (want.length && !want.includes(name)) continue;
  const world = buildWorld(spec, spec.meta.seed);
  const assets = resolveFromLibrary(manifest, spec, world, "/library/");
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ spec, world, assets }));
  const missing = Object.keys(assets.slots).length;
  console.log(`${name}: ${Object.keys(world.areas).join(",")} slots=${missing} assets=${Object.keys(assets.assets).length}`);
}
