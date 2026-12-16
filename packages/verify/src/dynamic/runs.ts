/**
 * #220: the run worlds of a run-based game. A game with meta.runs = n is played in n worlds (run r in
 * runSeed(meta.seed, r), @gen/spec runs.ts), and the browser starts the next one after each fall, so
 * every one of them must be proven before the game ships. Run 0 is the world every other stage
 * verified; this stage runs last, with the final balance, and plays each other run world whole with the
 * mid-skill bot, after the same static world check the world stage gives run 0. A run world that is not
 * won raises the issue a lost playthrough raises today (playtest.softlock, .unreachable, .timeout,
 * .lost as an error), named "run world k of n (seed s)", so the repair ladder answers it with the same
 * rungs; a world seed step (seedFix) moves meta.seed and with it every run world.
 *
 * Cost: n - 1 more whole playthroughs (each bounded by playCap, like the main run) per full verification.
 * They are skipped when run 0 itself was not won (the verdict fails on it anyway), so a failing rung of the
 * ladder pays nothing more.
 */
import { runCount, runSeed } from "@gen/spec";
import type { VerifyStage } from "../pipeline";
import { checkWorldCounts } from "./world";
import { playthrough, runIssues } from "./playtest";
import { dyn, issue, timed, worldFor } from "./shared";

export const runsStage: VerifyStage = {
  name: "runs",
  kind: "dynamic",
  skip: (ctx) => !!ctx.spec.open || runCount(ctx.spec) < 2,
  run(ctx) {
    timed(ctx, "runs", () => {
      const spec = ctx.spec;
      const n = runCount(spec);
      const d = dyn(ctx);
      const base = ctx.options.seeds?.[0] ?? spec.meta.seed;
      if (d.main?.run.result.outcome !== "won") {
        ctx.report.issues.push(issue("verify.runs_skipped", "meta.runs", `The other ${n - 1} run worlds were not played: the first run was not won.`));
        return;
      }
      for (let r = 1; r < n; r++) {
        const seed = runSeed(base, r);
        const label = `run world ${r + 1} of ${n} (seed ${seed})`;
        const world = worldFor(ctx, seed);
        ctx.report.issues.push(...checkWorldCounts(spec, world, { fix: false, label }).issues);
        const { run } = playthrough(spec, world, { seed, maxSeconds: ctx.options.maxSeconds, hints: d.hints, balance: { ...ctx.report.balance } });
        run.result.run = r;
        ctx.report.playtests.push(run.result);
        ctx.report.issues.push(...runIssues(spec, world, run, { balanceLater: false, label }));
      }
    });
  },
};
