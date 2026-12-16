/**
 * Does the difficulty chosen before generation change the game? (#51, stream G wave 4.) For each stored game: the game
 * as it shipped, then the same spec verified again at relaxed, standard and tough on this build. Each version is played
 * through once by the SAME test player (the average profile, one seed), so the numbers compare like with like; the
 * difficulty's own player (newcomer, average, practised) is reported from the human stage too.
 *   pnpm --filter @gen/verify exec tsx scripts/difficulty-proof.ts <bundle.json> [...]
 */
import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { HUMAN, parseSpec, type Difficulty, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { verify } from "../src/pipeline";
import { runStatic } from "../src/static";
import { playthrough } from "../src/dynamic/playtest";
import { planHints, playCap } from "../src/dynamic/shared";
import { Human } from "../src/dynamic/human/human";
import { TEMPER } from "../src/dynamic/human/fight";

const name = (f: string) => (basename(f) === "bundle.json" ? basename(dirname(f)) : basename(f, ".json"));
const avg = HUMAN.average;

function play(spec: GameSpec, balance: Record<string, number>) {
  const st = runStatic(spec, {});
  const seed = st.spec.meta.seed;
  const { run } = playthrough(st.spec, buildWorld(st.spec, seed), { seed, skill: TEMPER[avg.id], balance, hints: planHints({ static: st }), human: new Human(avg, seed), maxSeconds: playCap(st.spec) * avg.timeFactor, maxBossAttempts: avg.bossTries });
  const r = run.result;
  const tries = Object.entries(r.bossFights).map(([ref, f]) => `${ref} ${f.won ? `won at try ${f.attempts}` : `lost after ${f.attempts}`}`).join("; ") || "no boss met";
  return { outcome: r.outcome, minutes: Math.round((r.seconds / 60) * 10) / 10, falls: r.deaths, hurt: Math.round(r.damageTaken), tries };
}

const boss = (spec: GameSpec, b: Record<string, number>) => spec.bosses.map((x) => `${x.id} hp x${b[`${x.id}.hp`] ?? 1} dmg x${b[`${x.id}.damage`] ?? 1}`).join("; ");
console.log("| Game | Version | Difficulty | Boss multipliers | Average player: outcome | Falls | Minutes | Health lost (points) | Boss tries | The difficulty's own player (human stage) |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
for (const f of process.argv.slice(2)) {
  const raw = JSON.parse(readFileSync(f, "utf8")) as { spec: unknown; balance?: Record<string, number> };
  const base = parseSpec(raw.spec);
  if (base.open) continue;
  const shipped = play(base, raw.balance ?? {});
  console.log(`| ${name(f)} | as shipped | ${base.meta.difficulty} | ${boss(base, raw.balance ?? {})} | ${shipped.outcome} | ${shipped.falls} | ${shipped.minutes} | ${shipped.hurt} | ${shipped.tries} | (stored) |`);
  for (const d of ["relaxed", "standard", "tough"] as Difficulty[]) {
    const spec = structuredClone(base);
    spec.meta.difficulty = d;
    const { spec: verified, report } = await verify(spec);
    const p = play(verified, report.balance);
    const h = report.human;
    const own = h ? `${h.profile}: ${h.bosses.map((b) => `${b.ref} usual try ${b.tries}, ${Math.round(b.wonShare * 100)}% won, ${b.hpLostPct}% lost`).join("; ")}; ${h.regions.reduce((n, r) => n + r.falls, 0)} falls in places; ${h.verdict}` : report.ok ? "no human report" : "verify failed";
    console.log(`| ${name(f)} | this build | ${d} | ${boss(spec, report.balance)} | ${p.outcome} | ${p.falls} | ${p.minutes} | ${p.hurt} | ${p.tries} | ${own} |`);
  }
}
