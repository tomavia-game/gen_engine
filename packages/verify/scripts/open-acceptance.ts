import { FEEL_MODEL_IDS, parseSpec, type FeelModel } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../src/open/plan";
import { openPlaytests } from "../src/dynamic/open/playtest";

const [name = "open_saltmarrow", ...rest] = process.argv.slice(2);
const seedArg = rest.find((a) => /^\d+(,\d+)*$/.test(a));
const drill = rest.includes("drill");
const islands = rest.includes("islands");
const simArg = rest.find((a) => /^sim=\d+$/.test(a));
const feelArg = rest.find((a) => /^feel=\w+$/.test(a));
const feel = feelArg ? (feelArg.slice(5) as FeelModel) : null;
if (feel && !FEEL_MODEL_IDS.includes(feel)) throw new Error(`open-acceptance: unknown handling model ${feel} (${FEEL_MODEL_IDS.join(", ")})`);
const unknown = rest.filter((a) => a !== seedArg && a !== "drill" && a !== "islands" && a !== simArg && a !== feelArg);
if (unknown.length) throw new Error(`open-acceptance: unknown argument ${unknown.join(" ")} (seeds as 1,2,3; "drill"; "islands"; sim=3; feel=heavy)`);
const raw = OPEN_FIXTURES[name];
if (!raw) throw new Error(`unknown open fixture ${name}`);
const simN = Number(process.env.GEN_ACCEPT_SIM) || (simArg ? Number(simArg.slice(4)) : 0);
const genN = Number(process.env.GEN_ACCEPT_GEN) || 0;
const withMeta = { ...raw, meta: { ...raw.meta, ...(simN > 1 ? { sim: simN } : {}), ...(genN > 1 ? { gen: genN } : {}) } };
const base = feel ? { ...withMeta, feel: { model: feel } } : withMeta;
const spec = parseSpec(islands ? { ...base, open: { ...base.open!, layout: "islands" } } : base);
const seeds = seedArg ? seedArg.split(",").map(Number) : [spec.meta.seed];
const plan = missionPlan(spec);
for (const seed of seeds) {
  const rep = openPlaytests(spec, (s) => buildWorld(spec, s), { seeds: [seed], plan, ...(drill ? { bot: { drill: true, maxRetries: 2 }, extras: false, chain: false } : {}) });
  console.log(JSON.stringify({
    fixture: `${name}${islands ? "_islands" : ""}${simArg ? `_${simArg.replace("=", "")}` : ""}${feel ? `_${feel}` : ""}`, seed, cpuMs: rep.cpuMs, simSeconds: Math.round(rep.simSeconds), wallMs: rep.wallMs,
    runs: rep.runs.map((r) => ({ quest: r.quest, kind: r.kind, outcome: r.outcome, balanced: !!r.balanced, seconds: r.seconds, cpuMs: r.cpuMs, chained: !!r.chained, deaths: r.deaths, drills: r.drills ?? 0, unplayed: r.unplayed ?? [], note: r.stuck ? `${r.stuck.objective}: ${r.stuck.note}` : "" })),
    balance: rep.balance, bosses: rep.bosses.map((b) => ({ ref: b.ref, hp: b.hp, damage: b.damage, inWindow: b.inWindow, before: b.before, after: b.after })),
    traffic: rep.traffic,
    escapes: rep.escapes.map((e) => ({ stars: e.stars, outcome: e.outcome, seconds: e.seconds, note: e.stuck?.note ?? "" })),
    ladder: rep.ladder ? { outcome: rep.ladder.outcome, at: rep.ladder.at, reached: rep.ladder.reached, tiers: rep.ladder.tiers } : null,
  }));
}
