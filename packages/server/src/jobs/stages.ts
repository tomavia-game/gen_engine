import type { StageId, StageStatus } from "@gen/spec";

export const STAGE_LABELS: Record<StageId, string> = {
  intake: "Reading your idea",
  brief: "Designing the game",
  skeleton: "Planning the world",
  fill: "Writing the story and the levels",
  assets: "Choosing the pictures",
  verify: "Playtesting",
  repair: "Fixing what the playtest found",
  publish: "Saving the game",
};

export const STAGE_ORDER = Object.keys(STAGE_LABELS) as StageId[];

export function initialStages(intakeStatus: StageStatus["status"], intakeMs?: number): StageStatus[] {
  return STAGE_ORDER.map((id) => ({
    id,
    label: STAGE_LABELS[id],
    status: id === "intake" ? intakeStatus : "pending",
    ...(id === "intake" && intakeMs !== undefined ? { ms: intakeMs } : {}),
  }));
}

export const REVISION_STAGE_LABELS: Partial<Record<StageId, string>> = {
  intake: "Reading your change",
  fill: "Making the change",
  assets: "Choosing the pictures",
  verify: "Playtesting the new version",
  repair: "Fixing what the playtest found",
  publish: "Publishing the new version",
};

export function revisionStages(): StageStatus[] {
  return STAGE_ORDER.filter((id) => REVISION_STAGE_LABELS[id]).map((id) => ({ id, label: REVISION_STAGE_LABELS[id]!, status: "pending" as const }));
}
