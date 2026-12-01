// Build game bundles for the 3D harness: top-view specs set to render "3d",
// worlds from @gen/worldgen and assets resolved offline from the real library.
// Writes dev/dist/games3d/<name>.json (and copies per-game assets of pipeline samples).
// Usage: npx tsx scripts/build-games3d.ts [name ...]
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { syntheticSpec } from "@gen/worldgen/synthetic";
import { resolveAssetsOffline } from "@gen/pipeline/assets/offline";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "../../library/manifest.json"), "utf8")) as AssetManifest;
const out = join(root, "dev/dist/games3d");
mkdirSync(out, { recursive: true });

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
}

/** A spread of top-view layouts, biomes, palettes and lighting. */
export const SYNTH3D: Record<string, Synth> = {
  town_day: { layout: "top_town", biome: "village", palette: "sunny_meadow", lighting: "day", weather: "petals", hero: "fox adventurer with a sword", foes: ["wolf", "boar", "bandit", "crow"], boss: "bandit chief", npc: "villager", seed: 29 },
  forest_night: { layout: "top_overworld", biome: "forest", palette: "moonlit_town", lighting: "night", weather: "fireflies", hero: "young knight with a sword", foes: ["mushroom creature", "forest spider", "wolf", "owl"], boss: "ancient treant", npc: "forest witch", seed: 37 },
  dungeon_dark: { layout: "top_dungeon", biome: "dungeon", palette: "deep_cave", lighting: "dark", weather: "dust", hero: "adventurer with a lantern", foes: ["skeleton", "slime", "bat", "spider"], boss: "lich", npc: "prisoner", seed: 23 },
  desert_dusk: { layout: "top_overworld", biome: "desert", palette: "golden_hour", lighting: "dusk", weather: "dust", hero: "desert nomad", foes: ["scorpion", "sand snake", "mummy", "vulture"], boss: "sand worm", npc: "desert merchant", seed: 19 },
  crystal_eerie: { layout: "top_chambers", biome: "crystal_cave", palette: "crystal_glow", lighting: "eerie", weather: "spores", hero: "mage with a glowing staff", foes: ["crystal golem", "crystal bat", "slime", "spider"], boss: "crystal queen", npc: "hermit", seed: 31 },
  snow_arena: { layout: "top_arena", biome: "snow", palette: "frost_moon", lighting: "night", weather: "snow", hero: "boy in a red scarf", foes: ["ice slime", "snow wolf", "yeti", "ice bat"], boss: "ice giant", npc: "eskimo", seed: 17 },
  castle_interior: { layout: "top_dungeon", biome: "castle", palette: "royal_hall", lighting: "interior", weather: "none", hero: "young knight with a sword", foes: ["skeleton soldier", "armored knight", "ghost", "bat"], boss: "dark king", npc: "castle guard", seed: 11 },
  volcano_arena: { layout: "top_arena", biome: "volcano", palette: "lava_core", lighting: "eerie", weather: "embers", hero: "fire knight", foes: ["lava slime", "fire bat", "magma golem", "fire imp"], boss: "lava dragon", npc: "blacksmith", seed: 7 },
  swamp_rain: { layout: "top_overworld", biome: "swamp", palette: "storm_teal", lighting: "eerie", weather: "storm", hero: "frog knight", foes: ["swamp slime", "leech", "bog troll", "mosquito"], boss: "swamp hydra", npc: "witch", seed: 43 },
};

function synth(name: string, s: Synth): GameSpec {
  const spec = syntheticSpec({ layout: s.layout, seed: s.seed, biome: s.biome, size: "M", difficulty: 4 });
  spec.meta.title = name;
  spec.player.look.tags = s.hero;
  spec.enemies.forEach((e, i) => (e.look.tags = s.foes[i % s.foes.length]!));
  spec.bosses.forEach((b) => (b.look.tags = s.boss));
  spec.npcs.forEach((n) => (n.look.tags = s.npc));
  spec.weapons.forEach((w) => (w.look = { tags: "sword" }));
  for (const r of spec.regions) Object.assign(r, { biome: s.biome, palette: s.palette, lighting: s.lighting, weather: s.weather });
  return spec;
}

const want = process.argv.slice(2);
const games: Record<string, { spec: GameSpec; assets?: ResolvedAssets; dir?: string }> = {
  top_lanternfox: { spec: FIXTURES.top_lanternfox! },
};
// Pipeline sample bundles that are top view.
const ex = join(root, "../pipeline/examples");
for (const d of readdirSync(ex)) {
  const f = join(ex, d, "bundle.json");
  if (!existsSync(f)) continue;
  const b = JSON.parse(readFileSync(f, "utf8")) as { spec: GameSpec; assets: ResolvedAssets };
  if (b.spec.meta.view !== "top") continue;
  games[`ex_${d}`] = { spec: b.spec, assets: b.assets, dir: join(ex, d) };
}
for (const [k, s] of Object.entries(SYNTH3D)) games[k] = { spec: synth(k, s) };

for (const [name, g] of Object.entries(games)) {
  if (want.length && !want.includes(name)) continue;
  const spec: GameSpec = { ...g.spec, meta: { ...g.spec.meta, render: "3d" } };
  const world = buildWorld(spec, spec.meta.seed);
  let assets: ResolvedAssets;
  if (g.assets) {
    // Per-game generated art lives next to the bundle; copy it so the harness can serve it.
    const slots: ResolvedAssets["slots"] = {};
    for (const [k, s] of Object.entries(g.assets.slots)) {
      if (s.url && !/^https?:/.test(s.url) && g.dir) {
        const src = join(g.dir, s.url);
        const dst = join(out, name, s.url);
        if (existsSync(src)) {
          mkdirSync(dirname(dst), { recursive: true });
          copyFileSync(src, dst);
        }
        slots[k] = { ...s, url: `./dist/games3d/${name}/${s.url}` };
      } else slots[k] = s;
    }
    assets = { ...g.assets, base: "/library/", slots };
  } else assets = resolveAssetsOffline(spec, manifest, "/library/");
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ spec, world, assets }));
  const areas = Object.values(world.areas).map((a) => `${a.id}(${a.layout} ${a.w}x${a.h} ${a.biome}/${a.lighting})`);
  console.log(`${name}: ${areas.join(" ")}`);
}
