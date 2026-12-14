/**
 * Which models write a game (@gen/spec `ModelChoice`), as the site offers it.
 *
 * The server lists the choices it can run beside the default in GET /api/health
 * (`models`). The home page shows a switch for SubQ Savant only when that list has
 * it; the creator's last choice is remembered in this browser (lib/creator.ts), but
 * it only counts while the server still offers it. The job records the choice it
 * really runs on (`job.model`), and the progress screens show a tag from that.
 */
import { MODEL_CHOICES, type ApiHealth, type Job, type ModelChoice } from "@gen/spec";

/** Creator-facing words for the Savant switch and the tag on its jobs. */
export const SAVANT_COPY = {
  label: "Write it with SubQ Savant",
  // True for what the pipeline does on SubQ (packages/pipeline, stages/pace-plan.ts): a job ends by the
  // worker's 15-minute wall, and an open world that would not fit at the model's measured pace is made regional.
  help: "A small, low-cost model writes your game. It is slower: a game can take up to fifteen minutes. When the model is running slowly, an open world may be made as a smaller game with regions instead, and the game may come out simpler.",
  tag: "Written with SubQ Savant",
  /** The play bar has room for a short tag only. */
  short: "SubQ Savant",
} as const;

const KNOWN = new Set<string>(MODEL_CHOICES);

/** The non-default choices a health body offers, known ones only, without repeats. */
export function offeredModels(health: Pick<ApiHealth, "models"> | null | undefined): ModelChoice[] {
  const list = Array.isArray(health?.models) ? health.models : [];
  const out: ModelChoice[] = [];
  for (const m of list) {
    if (typeof m === "string" && KNOWN.has(m) && m !== "default" && !out.includes(m)) out.push(m);
  }
  return out;
}

/** A stored value read back as a choice; anything unknown is the default. */
export function asModelChoice(value: unknown): ModelChoice {
  return typeof value === "string" && KNOWN.has(value) ? (value as ModelChoice) : "default";
}

/** The choice to use now: the remembered one while the server offers it, otherwise the default. */
export function effectiveModel(remembered: ModelChoice, offered: readonly ModelChoice[]): ModelChoice {
  return remembered !== "default" && offered.includes(remembered) ? remembered : "default";
}

/** What a job runs on, from the job itself. Only a job that says "savant" runs on Savant. */
export function jobModel(job: Pick<Job, "model"> | null | undefined): ModelChoice {
  return job?.model === "savant" ? "savant" : "default";
}

/** The tag to show for a job, or nothing for a default job. */
export function modelTag(model: ModelChoice | undefined): string | undefined {
  return model === "savant" ? SAVANT_COPY.tag : undefined;
}
