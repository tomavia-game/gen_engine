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
import type { GameSpec } from "@gen/spec";
import { checkBossFight as verifyBossFight } from "@gen/verify";
import { createVerify, staticStage, type StageContext, type VerifyStage } from "@gen/verify";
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
    // The world that ships (the game's own seed), played up to twice: a loss on the first run is tried once more
    // with another simulation seed on the same world before the answer is "not won", so one unlucky fight does not
    // decide an edit. (An open world's seed builds its world, so it has no such second run: see the stream doc.)
    const world = worldFor(ctx, seed);
    const first = playthrough(spec, world, { seed, balance, hints: d.hints }).run.result;
    if (first.outcome === "won") return void RESULT.set(ctx, { won: true, note: `playthrough won in ${Math.round(first.seconds)}s` });
    const second = playthrough(spec, world, { seed: seed + 1, balance, hints: d.hints }).run.result;
    RESULT.set(ctx, { won: second.outcome === "won", note: `playthrough ${first.outcome} first, then ${second.outcome} in ${Math.round(second.seconds)}s on a second run` });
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
 * One boss fight judged with the human profile of the game's difficulty (PROFILE_FOR[spec.meta.difficulty],
 * HUMAN_PASS): stream G's `checkBossFight` from @gen/verify (dynamic/human/check.ts). It is the only judge;
 * tests may pass their own through RevisionDeps.check.
 */
export type BossCheck = Awaited<ReturnType<typeof verifyBossFight>>;
export type CheckBossFight = (spec: GameSpec, bossId: string, balance: Record<string, number>, o?: { seeds?: number }) => BossCheck | Promise<BossCheck>;
export const checkBossFight: CheckBossFight = (spec, bossId, balance, o) => verifyBossFight(spec, bossId, balance, o);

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
