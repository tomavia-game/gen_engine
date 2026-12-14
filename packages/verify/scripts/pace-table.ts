/**
 * How much slower each human profile is than the mid-skill bot, per kind of step (stream G).
 *   pnpm --filter @gen/verify exec tsx scripts/pace-table.ts [seeds=3]
 *
 * Information only (the numbers are in docs/feedback/streams/g-difficulty.md): telemetry's calibration
 * compares people with the profile that proved a game, so no conversion is applied. This shows how far
 * the profiles are from the mid bot per kind of step: both regional fixtures, each verified at the difficulty a profile proves (so the
 * balance is the one the human stage reports and the profile can finish), then played through on the
 * game's world by the mid bot and by the profile on a few bot seeds. Seconds per quest stage come from
 * `bot.stageStarts` (start of the next stage, or the end of the run); only stages both finished count.
 */
import { HUMAN, PACE_KINDS, PROFILE_FOR, paceKind, type Difficulty, type GameSpec, type HumanProfile, type PaceKind } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { verify } from "../src/pipeline";
import { runStatic } from "../src/static";
import { planHints, playCap } from "../src/dynamic/shared";
import { playthrough } from "../src/dynamic/playtest";
import { TEMPER } from "../src/dynamic/human/fight";
import { Human } from "../src/dynamic/human/human";

const SEEDS = Number(process.argv[2] ?? 3);
const GAMES = ["side_emberwake", "top_lanternfox"];
const DIFFS: Difficulty[] = ["relaxed", "standard", "tough"];
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

type Bot = ReturnType<typeof playthrough>["bot"];
type Run = ReturnType<typeof playthrough>["run"];

/** Seconds per "quest:stage" from a run. */
function stageSeconds(bot: Bot, run: Run): Map<string, number> {
  const ss = [...bot.stageStarts].sort((a, b) => a.seconds - b.seconds);
  const out = new Map<string, number>();
  ss.forEach((s, i) => {
    const next = ss[i + 1]?.seconds ?? (run.result.outcome === "won" ? run.result.seconds : undefined);
    if (next !== undefined) out.set(`${s.quest}:${s.stage}`, next - s.seconds);
  });
  return out;
}

function kindOf(spec: GameSpec, key: string): PaceKind {
  const [q, i] = key.split(":");
  const o = spec.quests.find((x) => x.id === q)?.stages[Number(i)]?.objective;
  if (!o) return "go";
  return paceKind(o.type, { boss: spec.bosses.some((b) => b.id === o.ref) });
}

type Sums = Partial<Record<PaceKind | "all", { bot: number; human: number; stages: number }>>;
const add = (s: Sums, k: PaceKind | "all", bot: number, human: number) => {
  const e = (s[k] ??= { bot: 0, human: 0, stages: 0 });
  e.bot += bot;
  e.human += human;
  e.stages++;
};

const pooled: Record<string, Sums> = {};
console.log("| Fixture | Difficulty | Profile | Kind | Stages | Mid bot s | Profile s | Ratio |");
console.log("|---|---|---|---|---|---|---|---|");
for (const name of GAMES) {
  for (const difficulty of DIFFS) {
    const profile: HumanProfile = HUMAN[PROFILE_FOR[difficulty]];
    const base = structuredClone(FIXTURES[name]!);
    base.meta.difficulty = difficulty;
    const { spec: verified, report } = await verify(base, {});
    const st = runStatic(verified, {});
    const spec = st.spec;
    const hints = planHints({ static: st });
    const world = buildWorld(spec, spec.meta.seed);
    const balance = report.balance;
    const sums: Sums = {};
    const notes: string[] = [];
    for (let k = 0; k < SEEDS; k++) {
      const seed = spec.meta.seed + k;
      const mid = playthrough(spec, world, { seed, balance, hints });
      const hum = playthrough(spec, world, {
        seed, skill: TEMPER[profile.id], balance, hints, maxSeconds: playCap(spec) * profile.timeFactor, maxBossAttempts: profile.bossTries, human: new Human(profile, seed),
      });
      notes.push(`seed ${seed}: mid ${mid.run.result.outcome} ${r1(mid.run.result.seconds)}s, ${profile.id} ${hum.run.result.outcome} ${r1(hum.run.result.seconds)}s`);
      const a = stageSeconds(mid.bot, mid.run);
      const b = stageSeconds(hum.bot, hum.run);
      for (const [key, botS] of a) {
        const humS = b.get(key);
        if (humS === undefined || botS <= 0) continue;
        const kind = kindOf(spec, key);
        for (const into of [sums, (pooled[profile.id] ??= {})]) {
          add(into, kind, botS, humS);
          add(into, "all", botS, humS);
        }
      }
    }
    console.error(`${name} ${difficulty} (balance ${JSON.stringify(balance)}): ${notes.join("; ")}`);
    for (const k of [...PACE_KINDS, "all"] as const) {
      const e = sums[k];
      if (e) console.log(`| ${name} | ${difficulty} | ${profile.id} | ${k} | ${e.stages} | ${r1(e.bot)} | ${r1(e.human)} | ${r2(e.human / e.bot)} |`);
    }
  }
}
console.log("\nPooled over both fixtures (ratio of summed seconds; rounded to one decimal for the table):\n");
console.log("| Profile | Kind | Stages | Mid bot s | Profile s | Ratio | Table |");
console.log("|---|---|---|---|---|---|---|");
for (const [id, sums] of Object.entries(pooled)) {
  for (const k of [...PACE_KINDS, "all"] as const) {
    const e = sums[k];
    if (e) console.log(`| ${id} | ${k} | ${e.stages} | ${r1(e.bot)} | ${r1(e.human)} | ${r2(e.human / e.bot)} | ${r1(e.human / e.bot)} |`);
  }
}
