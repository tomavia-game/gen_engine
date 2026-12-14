/** Reproduce the Bit Bounce boss as shipped (stream G). Usage: tsx scripts/bitbounce-repro.ts <bundle.json> */
import { readFileSync } from "node:fs";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../src/static";
import { planHints } from "../src/dynamic/shared";
import { playthrough } from "../src/dynamic/playtest";
import { measureFight } from "../src/dynamic/balance";
import { createSim } from "@gen/sim";
import { Bot } from "../src/dynamic/bot";
import { WorldKnowledge } from "../src/dynamic/knowledge";

const raw = JSON.parse(readFileSync(process.argv[2]!, "utf8"));
const spec0 = parseSpec(raw.spec);
const shipped: Record<string, number> = raw.balance ?? {};
const st = runStatic(spec0, {});
const spec = st.spec;
const seed = spec.meta.seed;
const world = buildWorld(spec, seed);
const hints = planHints({ static: st });
console.log("shipped balance", shipped);

// 1. The main playthrough as verification ran it (no balance), then with the shipped balance.
for (const [label, balance] of [["unbalanced", {}], ["shipped", shipped]] as const) {
  const t = performance.now();
  const { bot, run } = playthrough(spec, world, { seed, hints, balance, maxBossAttempts: 6 });
  console.log(label, "mid playthrough:", run.result.outcome, run.result.seconds, "s deaths", run.result.deaths, JSON.stringify(run.result.bossFights), Math.round(performance.now() - t), "ms");
  if (label === "unbalanced") (globalThis as any).start = bot.bossStarts.find((s) => s.ref === "metastable")?.at;
}
const start = (globalThis as any).start;
console.log("boss start injection", JSON.stringify(start).slice(0, 600));

// 2. Single fights from that situation, per skill, many seeds.
const know = new WorldKnowledge(spec, world);
const pl = know.placements("metastable", "boss")[0]!;
function fight(skill: "low" | "mid" | "high", balance: Record<string, number>, botSeed: number) {
  const sim = createSim({ spec, world, seed: botSeed, autostart: true, balance });
  sim.inject({ ...start, area: pl.area, hpPct: 100 });
  sim.drainEvents();
  const bot = new Bot(sim, spec, { seed: botSeed, hints, maxBossAttempts: 1, skill });
  const dmg0 = sim.state.stats.damageTaken, deaths0 = sim.state.stats.deaths;
  let t0 = -1, left = 100;
  bot.runUntil(() => { const b = sim.state.boss; if (b && t0 < 0) t0 = sim.state.tick; if (b) left = (100 * b.hp) / Math.max(1, b.maxHp); return bot.bossesDown.has("metastable") || sim.state.stats.deaths > deaths0; }, 300, { kind: "boss", area: pl.area, ref: "metastable", x: pl.spawn.x, y: pl.spawn.y, why: "fight" });
  const won = bot.bossesDown.has("metastable");
  return { won, seconds: t0 < 0 ? 300 : (sim.state.tick - t0) / 60, lost: (100 * (sim.state.stats.damageTaken - dmg0)) / sim.state.player.maxHp, left: won ? 0 : left, maxHp: sim.state.player.maxHp };
}
const N = 20;
for (const [label, balance] of [["unbalanced", {}], ["shipped", shipped]] as const) {
  for (const skill of ["high", "mid", "low"] as const) {
    const rs = Array.from({ length: N }, (_, i) => fight(skill, balance, seed * 31 + i));
    const wins = rs.filter((r) => r.won);
    const avg = (xs: number[]) => (xs.length ? Math.round((10 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 10 : NaN);
    console.log(label, skill, `wins ${wins.length}/${N}`, "win secs", avg(wins.map((r) => r.seconds)), "hp lost% (wins)", avg(wins.map((r) => r.lost)), "loss secs", avg(rs.filter((r) => !r.won).map((r) => r.seconds)), "boss left% (losses)", avg(rs.filter((r) => !r.won).map((r) => r.left)), "maxHp", rs[0]!.maxHp);
  }
}
void measureFight;
