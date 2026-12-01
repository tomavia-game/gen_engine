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
