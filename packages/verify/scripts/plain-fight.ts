/**
 * Boss fights by a person who cannot plan (human/plain.ts) beside the planning human model, per profile
 * (stream G, "A player who cannot plan"). Tries are counted one by one: each seed is one person making up to
 * `tries` attempts (learning carries), and every attempt is reported.
 *
 *   pnpm --filter @gen/verify exec tsx scripts/plain-fight.ts [bitbounce|pumpkin|all] [seeds=5] [tries=4]
 */
import { readFileSync } from "node:fs";
import { HUMAN, parseSpec, type GameSpec, type HumanProfile } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../src/static";
import { planHints } from "../src/dynamic/shared";
import { playthrough } from "../src/dynamic/playtest";
import { humanFight, plainFight, type HumanAttempt } from "../src/dynamic/human/fight";

const which = process.argv[2] ?? "all";
const SEEDS = Number(process.argv[3] ?? 5);
const TRIES = Number(process.argv[4] ?? 4);
const LAG = 0.25;

interface Case {
  label: string;
  file: URL;
  ref: string;
  balances: [string, Record<string, number>][];
}
const cases: Case[] = [
  {
    label: "Bit Bounce",
    file: new URL("../src/dynamic/human/fixtures/bitbounce.v1.json", import.meta.url),
    ref: "metastable",
    balances: [
      ["as written (no multipliers)", {}],
      ["shipped (hp x3.76, damage x0.5)", { "metastable.hp": 3.76, "metastable.damage": 0.5 }],
    ],
  },
  {
    label: "pumpkin-watch",
    file: new URL("../../../docs/study/2026-12-14/bundles/pumpkin-watch.json", import.meta.url),
    ref: "harvest_moon_stag",
    balances: [
      ["shipped (hp x1.46, damage x1.05)", { "harvest_moon_stag.hp": 1.46, "harvest_moon_stag.damage": 1.05 }],
      ["no multipliers", {}],
    ],
  },
];

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const r0 = (x: number) => (Number.isFinite(x) ? Math.round(x) : "-");
const r1 = (x: number) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : "-");
const range = (xs: number[]) => (xs.length ? `${r0(Math.min(...xs))} to ${r0(Math.max(...xs))} (mean ${r0(avg(xs))})` : "-");

function sources(as: HumanAttempt[]): string {
  const sum: Record<string, number> = {};
  for (const a of as) for (const [k, v] of Object.entries(a.byAttack ?? {})) sum[k] = (sum[k] ?? 0) + v;
  const total = Object.values(sum).reduce((a, b) => a + b, 0);
  return Object.entries(sum)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k} ${Math.round((100 * v) / Math.max(1, total))}%`)
    .join(", ");
}

console.log("| Game | Boss balance | Player | Profile | Tries won | Won on try 1 | Seconds per try | Boss left on losses | Health lost on wins | Attack presses per try | Damage taken by source |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|");
for (const c of cases) {
  if (which !== "all" && !c.label.toLowerCase().startsWith(which)) continue;
  const raw = JSON.parse(readFileSync(c.file, "utf8")) as { spec: unknown };
  const st = runStatic(parseSpec(raw.spec), {});
  const spec: GameSpec = st.spec;
  const seed = spec.meta.seed;
  const world = buildWorld(spec, seed);
  const hints = planHints({ static: st });
  const main = playthrough(spec, world, { seed, hints });
  const at = main.bot.bossStarts.find((s) => s.ref === c.ref);
  if (!at) {
    console.log(`| ${c.label} | | | | the main run never met ${c.ref} (${main.run.result.outcome}) | | | | | | |`);
    continue;
  }
  for (const [bl, balance] of c.balances) {
    // The scripted browser player measured 0.2 to 0.3 game seconds from each decision to the game seeing the key
    // (its harness); "average + lag" is the average person with that added to reactions and movement.
    const lagged: HumanProfile = { ...HUMAN.average, reaction: HUMAN.average.reaction + LAG, moveLatency: HUMAN.average.moveLatency + LAG };
    for (const [pid, p] of [...Object.entries(HUMAN), ["average + lag", lagged]] as [string, HumanProfile][]) {
      for (const [who, fight] of (pid === "average + lag" ? [["plain", plainFight]] : [["plans (today)", humanFight], ["plain", plainFight]]) as [string, typeof humanFight][]) {
        const t = performance.now();
        const fs = Array.from({ length: SEEDS }, (_, i) => fight(spec, world, c.ref, at.at, balance, p, seed * 31 + i, hints, { tries: TRIES, minutesPlayed: (at.seconds / 60) * 2, label: true, cap: 180 }));
        const as = fs.flatMap((f) => f.attempts);
        const lost = as.filter((a) => !a.won);
        const won = as.filter((a) => a.won);
        console.log(
          `| ${c.label} | ${bl} | ${who} | ${pid} | ${won.length} / ${as.length} | ${fs.filter((f) => f.attempts[0]!.won).length} / ${fs.length} | ${range(as.map((a) => a.seconds))} | ${range(lost.map((a) => a.bossLeftPct))}% | ${range(won.map((a) => a.hpLostPct))}% | ${r1(avg(as.map((a) => a.presses ?? 0)))} | ${sources(as)} |`,
        );
        if (process.env.PLAIN_DEBUG) console.error(`  ${c.label} ${bl} ${who} ${pid}: ${Math.round(performance.now() - t)} ms`);
      }
    }
  }
}
