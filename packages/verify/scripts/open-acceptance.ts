/**
 * Open-world acceptance: the per-mission runs (chained) and the survival ladder on
 * generated worlds, timed in plain Node (vitest's transform slows the bots several
 * fold; open.acceptance.test.ts runs this in a child process).
 *
 *   tsx scripts/open-acceptance.ts <fixture> [seed,seed,...] [drill] [islands] [sim=N]   (the words after the fixture in any order)
 *
 * With `islands`, the fixture is built with `open.layout = "islands"` (every district its own island,
 * joined by bridges): a probe of the islands layout, not part of the acceptance run.
 *
 * With `drill`, every timed or failable stage of a story mission is failed once on purpose and retried
 * (OpenBotOptions.drill); the mission must still pass. Each mission then plays from its planned start (not
 * chained), so a drill shifts no later mission, with one real retry more than usual: the drill changes the
 * traffic the bot meets, and a tight clock lost to a parked van is the bot's driving, not Retry.
 *
 * With GEN_ACCEPT_SIM=N in the environment the fixture is played by simulation version N (the acceptance test
 * passes its environment on), so the rules of the current version are proven on the reference games:
 * GEN_OPEN_ACCEPTANCE=1 GEN_ACCEPT_SIM=3 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts
 * GEN_ACCEPT_GEN=N builds the fixture's world by generator version N in the same way: compile writes GEN_PATH_WIDTH into
 * a new open world, so run both with the current numbers after a change to either.
 * The word `sim=N` after the fixture does the same for one run by hand.
 *
 * Prints one JSON line per seed: { fixture, seed, runs: [{quest, kind, outcome, seconds, cpuMs, unplayed, note}], traffic, escapes, ladder, cpuMs, simSeconds, wallMs }.
 */
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../src/open/plan";
import { openPlaytests } from "../src/dynamic/open/playtest";

// The words after the fixture come in any order: a seed list (digits and commas), "drill", "islands".
const [name = "open_saltmarrow", ...rest] = process.argv.slice(2);
const seedArg = rest.find((a) => /^\d+(,\d+)*$/.test(a));
const drill = rest.includes("drill");
const islands = rest.includes("islands");
const simArg = rest.find((a) => /^sim=\d+$/.test(a));
const unknown = rest.filter((a) => a !== seedArg && a !== "drill" && a !== "islands" && a !== simArg);
if (unknown.length) throw new Error(`open-acceptance: unknown argument ${unknown.join(" ")} (seeds as 1,2,3; "drill"; "islands"; sim=3)`);
const raw = OPEN_FIXTURES[name];
if (!raw) throw new Error(`unknown open fixture ${name}`);
// GEN_ACCEPT_SIM=N plays the fixture by simulation version N (spec.meta.sim): the reference games are stored without
// a version, so the rules a NEW game gets (SIM_VERSION) are proven on them only when asked for by number.
const simN = Number(process.env.GEN_ACCEPT_SIM) || (simArg ? Number(simArg.slice(4)) : 0);
const genN = Number(process.env.GEN_ACCEPT_GEN) || 0;
const base = { ...raw, meta: { ...raw.meta, ...(simN > 1 ? { sim: simN } : {}), ...(genN > 1 ? { gen: genN } : {}) } };
const spec = parseSpec(islands ? { ...base, open: { ...base.open!, layout: "islands" } } : base);
const seeds = seedArg ? seedArg.split(",").map(Number) : [spec.meta.seed];
const plan = missionPlan(spec);
for (const seed of seeds) {
  const rep = openPlaytests(spec, (s) => buildWorld(spec, s), { seeds: [seed], plan, ...(drill ? { bot: { drill: true, maxRetries: 2 }, extras: false, chain: false } : {}) });
  console.log(JSON.stringify({
    fixture: `${name}${islands ? "_islands" : ""}${simArg ? `_${simArg.replace("=", "")}` : ""}`, seed, cpuMs: rep.cpuMs, simSeconds: Math.round(rep.simSeconds), wallMs: rep.wallMs,
    runs: rep.runs.map((r) => ({ quest: r.quest, kind: r.kind, outcome: r.outcome, balanced: !!r.balanced, seconds: r.seconds, cpuMs: r.cpuMs, chained: !!r.chained, deaths: r.deaths, drills: r.drills ?? 0, unplayed: r.unplayed ?? [], note: r.stuck ? `${r.stuck.objective}: ${r.stuck.note}` : "" })),
    balance: rep.balance, bosses: rep.bosses.map((b) => ({ ref: b.ref, hp: b.hp, damage: b.damage, inWindow: b.inWindow, before: b.before, after: b.after })),
    traffic: rep.traffic,
    escapes: rep.escapes.map((e) => ({ stars: e.stars, outcome: e.outcome, seconds: e.seconds, note: e.stuck?.note ?? "" })),
    ladder: rep.ladder ? { outcome: rep.ladder.outcome, at: rep.ladder.at, reached: rep.ladder.reached, tiers: rep.ladder.tiers } : null,
  }));
}
