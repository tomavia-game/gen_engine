/**
 * EXTENSION POINT: dynamic verification stages.
 *
 * Playtest bots, state injection and auto-balance plug in here. They may
 * import @gen/sim and @gen/worldgen; nothing else in this package does, so
 * static checks stay usable without the simulator.
 *
 * To add a stage, implement VerifyStage with kind "dynamic" in its own module
 * (e.g. ./playtest/stage.ts) and append it to DYNAMIC_STAGES below, or call
 * registerDynamicStage at startup. Stages run in list order after the static
 * and checklist stages, so the intended order is:
 *
 *   1. "playtest"  - goal-directed bots per options.seeds and skill; push
 *                    PlaytestResult rows to ctx.report.playtests and add issues
 *                    (e.g. "playtest.softlock", "playtest.unreachable").
 *                    ctx.static.notes.get("progress") holds the abstract model
 *                    and search result: its winning trace is a good bot plan.
 *   2. "inject"    - jump to each boss phase, gate and quest stage.
 *   3. "balance"   - skip when ctx.options.noBalance; write multipliers to
 *                    ctx.report.balance (SimOptions.balance).
 *
 * A stage that throws becomes a "verify.stage_failed" error; it never aborts
 * the pipeline. report.ok is computed after all stages.
 */
import type { VerifyStage } from "./pipeline";
import { worldStage } from "./dynamic/world";
import { playtestStage } from "./dynamic/playtest";
import { injectStage } from "./dynamic/inject";
import { balanceStage } from "./dynamic/balance";
import { choicesStage } from "./dynamic/choices";
import { humanStage } from "./dynamic/human/stage";
import { runsStage } from "./dynamic/runs";

// "choices" (#36): every option of a final choice played from the main run's own situation.
// "human" judges and steers the fights the balance stage has already measured. "runs" (#220) comes last: the
// other run worlds of a run-based game, played with the final balance.
export const DYNAMIC_STAGES: VerifyStage[] = [worldStage, playtestStage, injectStage, choicesStage, balanceStage, humanStage, runsStage];

export function registerDynamicStage(stage: VerifyStage): void {
  if (stage.kind !== "dynamic") throw new Error(`registerDynamicStage: ${stage.name} must have kind "dynamic"`);
  const at = DYNAMIC_STAGES.findIndex((s) => s.name === stage.name);
  if (at >= 0) DYNAMIC_STAGES[at] = stage;
  else DYNAMIC_STAGES.push(stage);
}
