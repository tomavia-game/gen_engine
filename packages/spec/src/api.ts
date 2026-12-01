/**
 * HTTP API contract between the web app and @gen/server.
 *
 * Routes (all JSON):
 *   POST /api/jobs                 { prompt }                 -> { job }   runs intake, returns onboarding questions
 *   POST /api/jobs/:id/start       { answers }                -> { job }   starts the pipeline
 *   GET  /api/jobs/:id                                         -> { job }   poll for progress
 *   POST /api/jobs/:id/shots       { shots: Shot[] }          -> { job }   client screenshots for the visual check
 *   GET  /api/games/:id                                        -> { game }
 *   POST /api/games/:id/publish    { editToken }              -> { game }
 *   GET  /api/games?limit=n                                    -> { games } recently published
 *   GET  /api/health                                           -> { ok, storage, pipeline }
 */

export type StageId = "intake" | "brief" | "skeleton" | "fill" | "assets" | "verify" | "repair" | "publish";

export interface OnboardingQuestion {
  id: string;
  text: string;
  options: { id: string; label: string; hint?: string }[];
  /** Option id preselected. "Surprise me" keeps every default. */
  default: string;
}

export interface StageStatus {
  id: StageId;
  label: string;
  status: "pending" | "running" | "done" | "failed" | "skipped";
  ms?: number;
  note?: string;
}

/** Things worth showing on the progress screen as soon as they exist. */
export interface Reveal {
  title?: string;
  tagline?: string;
  cast?: string[];
  regions?: string[];
  titleCardUrl?: string;
  /** Short design notes surfaced while later stages run. */
  notes?: string[];
}

export interface JobCost {
  usd: number;
  tokensIn: number;
  tokensOut: number;
  images: number;
  /** Optional remarks, e.g. that OpenAI models stood in for Claude because no Claude key was configured. */
  notes?: string[];
}

export interface Job {
  id: string;
  /**
   * questions: intake done, waiting for onboarding answers.
   * running: pipeline in progress.
   * needs_shots: waiting for the client to upload screenshots for the visual check.
   * done / failed: finished.
   */
  status: "questions" | "running" | "needs_shots" | "done" | "failed";
  prompt: string;
  /** One-line restatement of the idea from intake. */
  summary?: string;
  questions?: OnboardingQuestion[];
  answers?: Record<string, string>;
  stages: StageStatus[];
  /** 0..100 overall. */
  pct: number;
  reveal: Reveal;
  gameId?: string;
  /** While status is "needs_shots": URL of the draft GameBundle the client should render and screenshot. */
  draftBundleUrl?: string;
  /** Secret that lets the creator publish. Returned only to the creator. */
  editToken?: string;
  /** Player-facing reason when status is "failed" (including safety refusals). */
  error?: string;
  cost?: JobCost;
  createdAt: number;
  updatedAt: number;
}

export interface Shot {
  /** Which moment was captured; the runtime sends "start", "traverse" and "fight". */
  label: string;
  /** image/webp or image/jpeg data URL, at most ~300 KB. */
  dataUrl: string;
}

export interface GameRecord {
  id: string;
  title: string;
  tagline: string;
  synopsis: string;
  view: "side" | "top";
  render: "2d" | "3d";
  version: number;
  /** Immutable URLs on the CDN. */
  specUrl: string;
  assetsUrl: string;
  thumbUrl: string;
  published: boolean;
  createdAt: number;
}

/** What the play page fetches from specUrl: everything needed to run the game. */
export interface GameBundle {
  spec: import("./spec").GameSpec;
  assets: import("./assets").ResolvedAssets;
  /** Balance multipliers from verification. */
  balance: Record<string, number>;
}
