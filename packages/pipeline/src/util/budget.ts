export interface Budget {
  deadlineMs: number;
  conceptMs: number;
  verifyReserveMs: number;
  skeletonPartMs: number;
  openPartMs: number;
  actMissionsMs: number;
  storyMs: number;
  briefOpenMs: number;
  fillMs: number;
  narrativeMs: number;
  textRepairMinMs: number;
  textRepairMs: number;
  textEditorMinMs: number;
  textEditorMs: number;
  comprehensionMs: number;
  repairMs: number;
  fullVerifyMs: number;
  ladderGraceMs: number;
  ladderAttempts: number;
  reviewFloorMs: number;
  reviewMs: number;
}

export const WALL_SLACK_MS = 30_000;

export const REGIONAL_BUDGET: Budget = {
  deadlineMs: 170_000,
  conceptMs: 90_000,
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
  textEditorMinMs: 50_000,
  textEditorMs: 25_000,
  comprehensionMs: 20_000,
  repairMs: 45_000,
  fullVerifyMs: 30_000,
  ladderGraceMs: 60_000,
  ladderAttempts: 10,
  reviewFloorMs: 30_000,
  reviewMs: 40_000,
};

export const OPEN_BUDGET: Budget = {
  deadlineMs: 360_000,
  conceptMs: 45_000,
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
  textEditorMinMs: 125_000,
  textEditorMs: 60_000,
  comprehensionMs: 30_000,
  repairMs: 60_000,
  fullVerifyMs: 60_000,
  ladderGraceMs: 90_000,
  ladderAttempts: 12,
  reviewFloorMs: 45_000,
  reviewMs: 60_000,
};

export function budgetOf(run: { open?: string }): Budget {
  return run.open ? OPEN_BUDGET : REGIONAL_BUDGET;
}
