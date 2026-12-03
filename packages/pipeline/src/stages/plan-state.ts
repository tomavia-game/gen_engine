/**
 * The opaque state of a reviewed plan (PlanOutput.state, PipelineInput.plan.state):
 * everything the build needs to start from the plan the creator approved instead of
 * writing a new brief. Stored on the job as JSON, so plain data only, versioned.
 */
import type { BriefOut } from "../authoring/schemas";
import type { StoryOut } from "../authoring/story";

export interface PlanState {
  v: 1;
  /** The intake state the plan was written from (authoring/axes.ts IntakeState). */
  intake: unknown;
  /** The onboarding answers the plan was written with. */
  answers: Record<string, string>;
  /** The creator's note, as checked by the host. */
  notes?: string;
  /** The brief (without checklist, design notes and title card: the build writes those). */
  brief: BriefOut;
  /** The story bible of an open world; null for other games or when it failed. */
  story: StoryOut | null;
  /** The change requests honoured so far, oldest first. */
  changes: string[];
}

export function isPlanState(x: unknown): x is PlanState {
  if (!x || typeof x !== "object") return false;
  const s = x as Partial<PlanState>;
  return s.v === 1 && !!s.brief && typeof s.brief === "object" && Array.isArray(s.brief.regions);
}
