/**
 * The human stage's clock (code review 5, e13): a caller's clock counts from the start of verification, not of the
 * stage, and the runs inside the stage stop at it (the mid bot's confirmation and the person's whole playthrough).
 * What the clock cuts is reported as unproven, never judged.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { createVerify, defaultStages, type VerifyStage } from "../../pipeline";
import { runStatic } from "../../static";
import { playthrough } from "../playtest";
import { planHints } from "../shared";

describe("the clock inside the human stage", () => {
  it("a whole playthrough stops at its deadline and says so; without one it runs to its end", () => {
    const st = runStatic(structuredClone(FIXTURES.side_emberwake!), {});
    const spec = st.spec;
    const world = buildWorld(spec, spec.meta.seed);
    const hints = planHints({ static: st });
    const free = playthrough(spec, world, { seed: spec.meta.seed, hints });
    expect(free.bot.clockCut).toBe(false);
    expect(free.run.result.outcome).toBe("won");
    const late = playthrough(spec, world, { seed: spec.meta.seed, hints, deadline: performance.now() - 1 });
    expect(late.bot.clockCut).toBe(true);
    expect(late.run.result.outcome).toBe("timeout");
    expect(late.run.result.seconds).toBeLessThan(2);
  });

  it("counts the caller's clock from the start of verification: time the stages before it took is already spent", async () => {
    // A stage before the dynamic ones that takes longer than the whole clock the caller gives.
    const slow: VerifyStage = { name: "slow", kind: "dynamic", run: () => { const end = performance.now() + 3_000; while (performance.now() < end); } };
    const [first, ...rest] = defaultStages();
    const verify = createVerify({ stages: [first!, slow, ...rest] });
    const { report } = await verify(structuredClone(FIXTURES.side_emberwake!), { human: { clockMs: 2_000 } });
    // The stage found its clock already run out: no boss was fought, and that is reported, not judged.
    const cut = report.issues.filter((i) => i.code === "human.boss_unmeasured");
    expect(cut.length, report.issues.map((i) => i.code).join(",")).toBeGreaterThan(0);
    // ... before its first fight: none of the 2 s was left for the stage (counted from its own start it would have had all of it).
    expect(cut[0]!.message).toMatch(/before .* could be fought .*outer limit, 0 s from its start/);
    expect(report.issues.some((i) => i.code === "human.boss_hard" || i.code === "balance.failed")).toBe(false);
    expect(report.human!.verdict).toBe("unproven");
  }, 120_000);
});
