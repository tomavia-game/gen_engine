/**
 * The confirming playtest of a balance bias (balance.ts): the game is played once more
 * with the multipliers it would ship with, and the bias stands only when the bot still
 * wins. No auto-balance runs here: that would steer the fight back into its window and
 * undo the bias.
 *
 * - Regional games: the static stage (for the solver's plan hints) and one full mid-skill
 *   playthrough on the game's seed with the biased multipliers.
 * - Open worlds: the story missions and the finale played in order from the plan, with
 *   the multipliers (`withBalance`, no balancing, no side missions or escape probes).
 */
import { HUMAN, HUMAN_PASS, HUMAN_SEEDS, PROFILE_FOR, type Difficulty, type GameSpec, type HumanProfileId } from "@gen/spec";
import * as VERIFY from "@gen/verify";
import { createVerify, staticStage, type StageContext, type VerifyStage } from "@gen/verify";
import { humanFight } from "@gen/verify/dynamic/human/fight";
import { dyn, worldFor } from "@gen/verify/dynamic/shared";
import { playthrough } from "@gen/verify/dynamic/playtest";
import { openPlaytests } from "@gen/verify/dynamic/open/playtest";
import type { OpenNotes } from "@gen/verify";
import { textFinder } from "../adapters/verify";

export interface Confirmation {
  won: boolean;
  /** One line for the run's notes. */
  note: string;
}

const RESULT = new WeakMap<StageContext, Confirmation>();

const confirmStage = (balance: Record<string, number>): VerifyStage => ({
  name: "confirm_balance",
  kind: "dynamic",
  run(ctx) {
    const spec = ctx.spec;
    const seed = spec.meta.seed;
    if (spec.open) {
      const plan = (ctx.static?.notes.get("open") as OpenNotes | undefined)?.plan;
      if (plan && !plan.won) return void RESULT.set(ctx, { won: false, note: "no winning plan" });
      const rep = openPlaytests(spec, (s) => worldFor(ctx, s), { seeds: [seed], ...(plan ? { plan } : {}), withBalance: balance, extras: false, escape: false, ladder: false });
      const main = rep.runs.filter((r) => r.kind === "story" || r.kind === "finale");
      const failed = main.filter((r) => r.outcome !== "done" && r.outcome !== "won");
      RESULT.set(ctx, { won: main.length > 0 && !failed.length, note: `${main.length - failed.length}/${main.length} story missions done${failed.length ? ` (failed: ${failed.map((r) => `${r.quest} ${r.outcome}`).join(", ")})` : ""}` });
      return;
    }
    const d = dyn(ctx);
    const { run } = playthrough(spec, worldFor(ctx, seed), { seed, balance, hints: d.hints });
    RESULT.set(ctx, { won: run.result.outcome === "won", note: `playthrough ${run.result.outcome} in ${Math.round(run.result.seconds)}s` });
  },
});

/** Play the game once with these multipliers; true when the bot wins. */
export async function confirmBalance(spec: GameSpec, balance: Record<string, number>): Promise<Confirmation> {
  let ctxSeen: StageContext | undefined;
  const stage = confirmStage(balance);
  const spy: VerifyStage = { ...stage, run: (ctx) => ((ctxSeen = ctx), stage.run(ctx)) };
  const verify = createVerify({ stages: [staticStage({ textFinder }), spy] });
  const r = await verify(spec, {});
  const res = ctxSeen && RESULT.get(ctxSeen);
  if (res) return res;
  const err = r.report.issues.find((i) => i.code === "verify.stage_failed");
  return { won: false, note: err ? err.message.slice(0, 160) : "the confirming playtest did not run" };
}

/* ------------------------------------------------ one boss, judged for the game's players */

/**
 * The result of judging one boss fight with stream G's human profile for the game's difficulty
 * (PROFILE_FOR[spec.meta.difficulty], HUMAN_PASS). The shape of G's `checkBossFight` in
 * @gen/verify (dynamic/human/check.ts): when @gen/verify exports it, it is used; on a base
 * without it, `localCheck` below measures the same thing with the fight harness this base has
 * (dynamic/human/fight.ts humanFight, from the situation the mid-skill playthrough met the boss in).
 */
export interface BossCheck {
  measured: boolean;
  pass: boolean;
  difficulty: Difficulty;
  profile: HumanProfileId;
  result?: { tries: number; wonShare: number; firstTryShare: number; seconds: number; hpLostPct: number; verdict: "ok" | "hard" | "trivial" };
}
/** G's signature (dynamic/human/check.ts, commit 90fe328a): `seeds` is how many seeds each fight is measured on. */
export type CheckBossFight = (spec: GameSpec, bossId: string, balance: Record<string, number>, o?: { seeds?: number }) => BossCheck | Promise<BossCheck>;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)]! : 0;
};

const CHECKS = new WeakMap<StageContext, BossCheck>();

const checkStage = (bossId: string, balance: Record<string, number>, seeds: number[]): VerifyStage => ({
  name: "check_boss",
  kind: "dynamic",
  run(ctx) {
    const spec = ctx.spec;
    const difficulty = spec.meta.difficulty as Difficulty;
    const profileId = PROFILE_FOR[difficulty] ?? "average";
    const none: BossCheck = { measured: false, pass: false, difficulty, profile: profileId };
    if (spec.open) return void CHECKS.set(ctx, none);
    const d = dyn(ctx);
    const seed = spec.meta.seed;
    const world = worldFor(ctx, seed);
    const { bot } = playthrough(spec, world, { seed, balance, hints: d.hints });
    const start = bot.bossStarts.find((b) => b.ref === bossId)?.at;
    if (!start) return void CHECKS.set(ctx, none);
    const pass = HUMAN_PASS[difficulty];
    const profile = HUMAN[profileId];
    const fights = seeds.map((s) => humanFight(spec, world, bossId, start, balance, profile, s, d.hints));
    const won = fights.filter((f) => f.won);
    const wonShare = won.length / fights.length;
    const firstTryShare = fights.filter((f) => f.won && f.tries === 1).length / fights.length;
    // A fight not won inside the profile's patience counts one try past it.
    const tries = median(fights.map((f) => (f.won ? f.tries : f.tries + 1)));
    const seconds = median(won.map((f) => f.attempts[f.attempts.length - 1]!.seconds));
    const hpLostPct = median(won.map((f) => f.attempts[f.attempts.length - 1]!.hpLostPct));
    const hard = wonShare < pass.winShare || tries > pass.tries[1] || seconds > pass.seconds[1];
    const trivial = !hard && (fights.every((f) => f.won && f.tries === 1 && f.attempts[0]!.hpLostPct < pass.trivialHpLost) || seconds < pass.seconds[0]);
    const verdict = hard ? "hard" : trivial ? "trivial" : "ok";
    CHECKS.set(ctx, { measured: true, pass: verdict === "ok", difficulty, profile: profileId, result: { tries, wonShare, firstTryShare, seconds, hpLostPct, verdict } });
  },
});

/** This base's measure of one boss fight for the game's own players (see BossCheck). */
export async function localCheck(spec: GameSpec, bossId: string, balance: Record<string, number>, o: { seeds?: number } = {}): Promise<BossCheck> {
  let seen: StageContext | undefined;
  const stage = checkStage(bossId, balance, Array.from({ length: o.seeds ?? HUMAN_SEEDS }, (_, i) => spec.meta.seed + 1 + i));
  const spy: VerifyStage = { ...stage, run: (ctx) => ((seen = ctx), stage.run(ctx)) };
  await createVerify({ stages: [staticStage({ textFinder }), spy] })(spec, {});
  const difficulty = spec.meta.difficulty as Difficulty;
  return (seen && CHECKS.get(seen)) ?? { measured: false, pass: false, difficulty, profile: PROFILE_FOR[difficulty] ?? "average" };
}

/** G's checkBossFight when @gen/verify exports it, else this base's localCheck. */
export const checkBossFight: CheckBossFight = (VERIFY as unknown as { checkBossFight?: CheckBossFight }).checkBossFight ?? localCheck;

/**
 * Whether a biased boss is fit for the game's players. A harder fight must come out "ok": it
 * may never leave the window for the game's difficulty. An easier fight is always fit: it can
 * only help, and a boss that is still judged "hard" after it was eased is no worse than the
 * one the game has now (refusing would keep the harder boss). A fight that could not be
 * measured (an open world, a boss the playthrough never reached) is not judged here: the
 * confirming playtest decides.
 */
export function fits(c: BossCheck, direction: "easier" | "harder"): boolean {
  if (!c.measured || !c.result) return true;
  return direction === "easier" ? true : c.result.verdict === "ok";
}
