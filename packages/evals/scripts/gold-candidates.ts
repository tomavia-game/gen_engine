/**
 * Prints, for each game of the match suite, every slot the asset job asks the model about and its
 * shortlist (the six the model sees are marked "*"), plus the next best library assets by `rank`
 * with a generous k, so a person or agent can label the gold set in src/suites/match/gold/.
 *
 *   pnpm --filter @gen/evals exec tsx scripts/gold-candidates.ts [game id ...] [--k 12]
 */
import { rank } from "@gen/pipeline/assets/offline";
import { askedSlots, libraryManifest, matchGames } from "../src/suites/match/games";

const args = process.argv.slice(2).filter((a) => a !== "--");
const ki = args.indexOf("--k");
const k = ki >= 0 ? Number(args[ki + 1]) : 12;
const only = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--k");
/** --brief: id, roles and description only, descriptions cut to 110 characters. */
const brief = args.includes("--brief");
const m = libraryManifest();

for (const g of matchGames().filter((x) => !only.length || only.includes(x.id))) {
  const biomes = [...new Set(g.spec.regions.map((r) => r.biome))].join(", ");
  console.log(`\n# ${g.id}: ${g.spec.meta.title} (${g.spec.meta.tone})\nbiomes: ${biomes}\n`);
  for (const { need, candidates } of askedSlots(g.spec, m)) {
    console.log(`## ${need.key} [${need.kind}]: ${need.text}${need.prefer.length ? ` (suits: ${need.prefer.join(", ")})` : ""}`);
    const shown = new Set(candidates.slice(0, 6).map((c) => c.asset.id));
    const extra = rank(m, need, k).filter((c) => !candidates.some((x) => x.asset.id === c.asset.id));
    for (const c of [...candidates, ...extra]) {
      const a = c.asset;
      const mark = shown.has(a.id) ? "*" : candidates.includes(c) ? "+" : " ";
      if (brief) console.log(`${mark} ${a.id} | ${a.roles.join(",")} | ${a.biomes.slice(0, 3).join(",") || "-"} | ${a.desc.slice(0, 110)}`);
      else console.log(`${mark} ${a.id} | ${a.name} | roles ${a.roles.join(",")} | biomes ${a.biomes.join(",") || "-"} | tags ${a.tags.join(",")} | ${a.desc}`);
    }
  }
}
