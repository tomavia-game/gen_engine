/**
 * Full verification of reference games on several seeds, timed in plain Node
 * (vitest's module transform slows the bots several fold, so the acceptance
 * and performance tests run this script in a child process).
 *
 *   tsx scripts/acceptance.ts <fixture> [seed,seed,...]
 *
 * Prints one JSON line per seed: { fixture, seed, ok, won, ms, balance, outcomes }.
 * An empty seed list means the spec's own seed.
 */
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../src/pipeline";

const [name = "side_emberwake", seedArg] = process.argv.slice(2);
const spec = FIXTURES[name];
if (!spec) throw new Error(`unknown fixture ${name}`);
const seeds = seedArg ? seedArg.split(",").map(Number) : [spec.meta.seed];
for (const seed of seeds) {
  const t0 = performance.now();
  const { report } = await verify(spec, { seeds: [seed] });
  const errors = report.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code}: ${i.message}`);
  console.log(JSON.stringify({
    fixture: name, seed, ok: report.ok, won: report.playtests.some((p) => p.outcome === "won"), ms: Math.round(performance.now() - t0),
    balance: report.balance, outcomes: report.playtests.map((p) => `${p.outcome} ${p.seconds}s deaths ${p.deaths}`), errors,
  }));
}
