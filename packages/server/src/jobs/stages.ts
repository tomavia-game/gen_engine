import type { StageId, StageStatus } from "@gen/spec";

/** Labels shown on the progress screen, in pipeline order. */
export const STAGE_LABELS: Record<StageId, string> = {
  intake: "Reading your idea",
  brief: "Designing the game",
  skeleton: "Planning the world",
  fill: "Writing, casting and painting",
  assets: "Choosing the art",
  verify: "Playtesting",
  repair: "Fixing what the playtest found",
  publish: "Packaging",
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

/**
 * Stages of a revision job (jobs/revise.ts), on the same StageIds so the progress screen
 * and PipelineHost.progress work unchanged. A revision has no brief or world plan of its
 * own: the request is read ("intake"), the touched sections rewritten ("fill"), art chosen
 * for new slots, the changed game playtested and repaired, and the new version published.
 */
export const REVISION_STAGE_LABELS: Partial<Record<StageId, string>> = {
  intake: "Reading your change",
  fill: "Rewriting",
  assets: "Choosing the art",
  verify: "Playtesting the new version",
  repair: "Fixing what the playtest found",
  publish: "Publishing the new version",
};

export function revisionStages(): StageStatus[] {
  return STAGE_ORDER.filter((id) => REVISION_STAGE_LABELS[id]).map((id) => ({ id, label: REVISION_STAGE_LABELS[id]!, status: "pending" as const }));
}
