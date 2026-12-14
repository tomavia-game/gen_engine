/**
 * The Bit Bounce boss as it shipped, fought by today's bots and by the human profiles (stream G).
 *   pnpm --filter @gen/verify exec tsx scripts/bitbounce-repro.ts [n seeds] [balance json]
 */
import { readFileSync } from "node:fs";
import { HUMAN, parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../src/static";
import { planHints } from "../src/dynamic/shared";
import { playthrough } from "../src/dynamic/playtest";
import { measureFight } from "../src/dynamic/balance";
import { humanFight } from "../src/dynamic/human/fight";

const raw = JSON.parse(readFileSync(new URL("../src/dynamic/human/fixtures/bitbounce.v1.json", import.meta.url), "utf8"));
const st = runStatic(parseSpec(raw.spec), {});
const spec = st.spec;
const seed = spec.meta.seed;
const world = buildWorld(spec, seed);
const hints = planHints({ static: st });
const N = Number(process.argv[2] ?? 10);
const shipped: Record<string, number> = process.argv[3] ? JSON.parse(process.argv[3]) : raw.balance;
const main = playthrough(spec, world, { seed, hints });
const at = main.bot.bossStarts.find((s) => s.ref === "metastable")!;
console.log(`main run: ${main.run.result.outcome}, boss met after ${at.seconds.toFixed(0)}s`);
const avg = (xs: number[]) => (xs.length ? Math.round((10 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 10 : NaN);
for (const [label, balance] of [["as written", {}], ["as shipped", shipped]] as const) {
  const rs = Array.from({ length: N }, (_, i) => measureFight(spec, world, "metastable", at.at, balance, seed * 31 + i, hints, 300));
  console.log(`${label} | mid bot, one attempt | wins ${rs.filter((r) => r.won).length}/${N} | ${avg(rs.filter((r) => r.won).map((r) => r.seconds))}s | health lost ${avg(rs.filter((r) => r.won).map((r) => r.hpLostPct))}%`);
  for (const p of Object.values(HUMAN)) {
    const t = performance.now();
    const fs = Array.from({ length: N }, (_, i) => humanFight(spec, world, "metastable", at.at, balance, p, seed * 31 + i, hints, { minutesPlayed: (at.seconds / 60) * 2 }));
    const won = fs.filter((f) => f.won);
    const first = fs.filter((f) => f.attempts[0]!.won).length;
    const hist = Array.from({ length: p.bossTries }, (_, k) => fs.filter((f) => f.won && f.tries === k + 1).length).join(",");
    const w = won.map((f) => f.attempts[f.tries - 1]!);
    console.log(`${label} | ${p.id} (${p.bossTries} tries) | won ${won.length}/${N}, first try ${first} | won at try [${hist}] | winning attempt ${avg(w.map((a) => a.seconds))}s, health lost ${avg(w.map((a) => a.hpLostPct))}% | first attempt: ${avg(fs.map((f) => f.attempts[0]!.seconds))}s, boss left ${avg(fs.map((f) => f.attempts[0]!.bossLeftPct))}% | ${Math.round((performance.now() - t) / N)} ms a seed`);
  }
}
