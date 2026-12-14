/**
 * The situation in which the mid bot's main run met a boss, as an Injection (JSON on stdout),
 * so a browser script can start the real player at the fight (packages/runtime/scripts/boss-fight.mjs).
 * Balance is left out: the way to the boss is the same for every version of a game's boss balance.
 *
 *   pnpm --filter @gen/verify exec tsx scripts/boss-start.ts <bundle.json> <boss ref>
 */
import { readFileSync } from "node:fs";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../src/static";
import { planHints } from "../src/dynamic/shared";
import { playthrough } from "../src/dynamic/playtest";

const [file, ref] = process.argv.slice(2);
if (!file || !ref) {
  console.error("usage: boss-start.ts <bundle.json> <boss ref>");
  process.exit(2);
}
const st = runStatic(parseSpec(JSON.parse(readFileSync(file, "utf8")).spec), {});
const spec = st.spec;
const seed = spec.meta.seed;
const main = playthrough(spec, buildWorld(spec, seed), { seed, hints: planHints({ static: st }) });
const at = main.bot.bossStarts.find((s) => s.ref === ref);
if (!at) {
  console.error(`the main run never met ${ref} (${main.run.result.outcome})`);
  process.exit(1);
}
process.stdout.write(JSON.stringify({ ref, seconds: at.seconds, at: at.at }));
