import type { BriefOut } from "../authoring/schemas";
import type { StoryOut } from "../authoring/story";
import type { Concept } from "../idea/concept";

export interface PlanState {
  v: 1;
  intake: unknown;
  answers: Record<string, string>;
  notes?: string;
  brief: BriefOut;
  concept?: Concept | null;
  story: StoryOut | null;
  changes: string[];
}

export function isPlanState(x: unknown): x is PlanState {
  if (!x || typeof x !== "object") return false;
  const s = x as Partial<PlanState>;
  return s.v === 1 && !!s.brief && typeof s.brief === "object" && Array.isArray(s.brief.regions);
}
