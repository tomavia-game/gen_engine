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
