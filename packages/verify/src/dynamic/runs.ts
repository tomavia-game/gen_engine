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
