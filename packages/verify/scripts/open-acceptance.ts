/**
 * Open-world acceptance: the per-mission runs (chained) and the survival ladder on
 * generated worlds, timed in plain Node (vitest's transform slows the bots several
 * fold; open.acceptance.test.ts runs this in a child process).
 *
 *   tsx scripts/open-acceptance.ts <fixture> [seed,seed,...]
 *
 * Prints one JSON line per seed: { fixture, seed, runs: [{quest, kind, outcome, seconds, cpuMs, note}], ladder, cpuMs, simSeconds, wallMs }.
 */
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../src/open/plan";
import { openPlaytests } from "../src/dynamic/open/playtest";

const [name = "open_saltmarrow", seedArg] = process.argv.slice(2);
const raw = OPEN_FIXTURES[name];
if (!raw) throw new Error(`unknown open fixture ${name}`);
const spec = parseSpec(raw);
const seeds = seedArg ? seedArg.split(",").map(Number) : [spec.meta.seed];
const plan = missionPlan(spec);
for (const seed of seeds) {
  const rep = openPlaytests(spec, (s) => buildWorld(spec, s), { seeds: [seed], plan });
  console.log(JSON.stringify({
    fixture: name, seed, cpuMs: rep.cpuMs, simSeconds: Math.round(rep.simSeconds), wallMs: rep.wallMs,
    runs: rep.runs.map((r) => ({ quest: r.quest, kind: r.kind, outcome: r.outcome, balanced: !!r.balanced, seconds: r.seconds, cpuMs: r.cpuMs, chained: !!r.chained, deaths: r.deaths, note: r.stuck ? `${r.stuck.objective}: ${r.stuck.note}` : "" })),
    balance: rep.balance, bosses: rep.bosses.map((b) => ({ ref: b.ref, hp: b.hp, damage: b.damage, inWindow: b.inWindow, before: b.before, after: b.after })),
    ladder: rep.ladder ? { outcome: rep.ladder.outcome, at: rep.ladder.at, reached: rep.ladder.reached, tiers: rep.ladder.tiers } : null,
  }));
}
