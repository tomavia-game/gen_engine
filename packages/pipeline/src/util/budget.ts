/**
 * Time budgets of one run (docs/PIPELINE.md, "Budget").
 *
 * Regional games keep the budget they always had (about 170 s). Open worlds write
 * about twice the content (a story bible, missions per act, deeper dialogue) and play
 * every story mission with the bot, so they get about six minutes: the extra time goes
 * to the new calls and to verification, not to longer waits on the old ones.
 *
 * Every cap here is a ceiling for one call; `Deadline.callTimeout` still cuts it to
 * what is left before the deadline. `verifyReserveMs` is what the writing stages leave
 * untouched for verification and the repair ladder.
 */
export interface Budget {
  /** Whole run, from the brief to the bundle (PIPELINE_DEADLINE_MS overrides it). */
  deadlineMs: number;
  /** Time the writing stages leave for verification (their timeouts stop this far before the deadline). */
  verifyReserveMs: number;
  /** One skeleton part; open-world parts (sandbox, crafting); one act's missions; the story bible; the open settings. */
  skeletonPartMs: number;
  openPartMs: number;
  actMissionsMs: number;
  storyMs: number;
  briefOpenMs: number;
  /** Fill calls (rules, tables, encounters) and the narrative, which is cut earlier so its retry fits. */
  fillMs: number;
  narrativeMs: number;
  /** The text pass: repair needs this much left to start; its call and the comprehension check are capped. */
  textRepairMinMs: number;
  textRepairMs: number;
  comprehensionMs: number;
  /** One model repair call in the static phase. */
  repairMs: number;
  /** Rough wall-clock cost of one full verification, with margin. */
  fullVerifyMs: number;
  /** How far past the deadline the simplification ladder may run, and how many steps it may take. */
  ladderGraceMs: number;
  ladderAttempts: number;
  /** The content review's own floor and cap (it keeps the floor even when late). */
  reviewFloorMs: number;
  reviewMs: number;
}

/** What run.ts keeps before the worker's wall after the ladder's grace and the review's floor (a late verification's overrun lands here). */
export const WALL_SLACK_MS = 30_000;

export const REGIONAL_BUDGET: Budget = {
  deadlineMs: 170_000,
  verifyReserveMs: 20_000,
  skeletonPartMs: 100_000,
  openPartMs: 90_000,
  actMissionsMs: 90_000,
  storyMs: 60_000,
  briefOpenMs: 50_000,
  fillMs: 70_000,
  narrativeMs: 50_000,
  textRepairMinMs: 85_000,
  textRepairMs: 40_000,
  comprehensionMs: 20_000,
  repairMs: 45_000,
  // With the human stage (fights by the difficulty's profile, one playthrough by it): 5 to 12 s for most games,
  // up to about 22 s for a long three-phase boss (docs/feedback/streams/g-difficulty.md, "Measured").
  fullVerifyMs: 30_000,
  ladderGraceMs: 60_000,
  ladderAttempts: 10,
  reviewFloorMs: 30_000,
  reviewMs: 40_000,
};

/**
 * Open worlds. The critical path, measured on the stand-in models and scaled: brief
 * 30-45 s, story bible 30-50 s (alongside the open settings), skeleton and the three
 * acts' missions 50-90 s (in parallel), narrative 40-80 s, text pass 20-40 s, then
 * verification: one full run plays ten or eleven story missions and the finale in
 * 20-60 s, so the reserve affords the first run and two or three ladder steps.
 */
export const OPEN_BUDGET: Budget = {
  deadlineMs: 360_000,
  verifyReserveMs: 120_000,
  skeletonPartMs: 120_000,
  openPartMs: 110_000,
  actMissionsMs: 120_000,
  storyMs: 90_000,
  briefOpenMs: 70_000,
  fillMs: 100_000,
  narrativeMs: 90_000,
  textRepairMinMs: 150_000,
  textRepairMs: 60_000,
  comprehensionMs: 30_000,
  repairMs: 60_000,
  fullVerifyMs: 60_000,
  ladderGraceMs: 90_000,
  ladderAttempts: 12,
  reviewFloorMs: 45_000,
  reviewMs: 60_000,
};

/** The budget of a run: open worlds get the longer one. */
export function budgetOf(run: { open?: string }): Budget {
  return run.open ? OPEN_BUDGET : REGIONAL_BUDGET;
}
