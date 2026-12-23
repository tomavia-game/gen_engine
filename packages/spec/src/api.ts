/**
 * HTTP API contract between the web app and @gen/server.
 *
 * Routes (all JSON):
 *   POST /api/jobs                 { prompt }                 -> { job }   runs intake, returns onboarding questions
 *   POST /api/jobs/:id/start       { answers, notes?, review? } -> { job } starts the pipeline (with review: stops at the plan)
 *   POST /api/jobs/:id/approve     { changes? }               -> { job }   approves the plan, or asks for changes to it
 *   GET  /api/jobs/:id                                         -> { job }   poll for progress
 *   POST /api/jobs/:id/shots       { shots: Shot[] }          -> { job }   client screenshots for the visual check
 *   POST /api/jobs/:id/shots/started (empty body)             -> { job }   the client has loaded the draft and is rendering
 *   GET  /api/games/:id                                        -> { game }
 *   POST /api/games/:id/publish    { editToken }              -> { game }
 *   POST /api/games/:id/revise     { editToken, prompt }      -> { job, game }  revise a finished game (revision.ts)
 *   GET  /api/games?limit=n&before=t                           -> { games, next? } published games, newest first;
 *                                                                 `next` (when older games exist) is the `before` of the next page
 *   GET  /api/health                                           -> ApiHealth
 */

export type StageId = "intake" | "brief" | "skeleton" | "fill" | "assets" | "verify" | "repair" | "publish";

export interface OnboardingQuestion {
  id: string;
  text: string;
  options: { id: string; label: string; hint?: string }[];
  /** Option id preselected. "Surprise me" keeps every default. For kind "many": the preselected ids joined with commas. */
  default: string;
  // The design sheet (docs/FLESHOUT.md, O1). Absent fields mean a single-choice question, as before.
  /**
   * "one" (default): pick one option. "many": pick any number up to `max`; the answer is
   * the chosen option ids joined with commas ("" for none). "text": free text of at most
   * `max` characters; `options` is empty and the answer is the text.
   */
  kind?: "one" | "many" | "text";
  max?: number;
  /** Section of the sheet this question sits in ("World", "Play", "Story", "Systems"). Questions with the same group are shown together. */
  group?: string;
  /** One line under the question saying what it changes in the game. */
  help?: string;
  /** Shown collapsed under "More options" rather than up front. */
  advanced?: boolean;
}

/**
 * The plan of a game, shown for review before it is built (docs/FLESHOUT.md, O1): what
 * the pipeline understood and intends to make, in plain words. Nothing here is final
 * game text; names may still change when the game is written.
 */
export interface GamePlan {
  title: string;
  /** Two or three sentences: the game in a nutshell. */
  pitch: string;
  /** What you do, minute to minute, in one sentence. */
  loop: string;
  /** "side" | "top" | "open", and the camera for open worlds. */
  view: string;
  camera?: string;
  /** Districts or regions. */
  places: { name: string; about: string }[];
  /** Main characters. */
  cast: { name: string; role: string; about: string }[];
  /** The story in order: acts or main beats. */
  story: { title: string; about: string }[];
  /** Systems the game will have, in plain words ("Cars to steal and drive", "Police with a wanted level"). */
  systems: string[];
  /** Roughly how long one playthrough is, in minutes. */
  minutes: number;
  /** What the pipeline could not fit or toned down, if anything. */
  caveats?: string[];
}

/** Body of POST /api/jobs/:id/approve. */
export interface ApproveJobRequest {
  /**
   * Empty or absent: build the plan as shown. Otherwise what to change, in the creator's
   * words (at most PLAN_LIMITS.changesChars); the plan is revised and shown again, up to
   * PLAN_LIMITS.rounds times.
   */
  changes?: string;
}

/** Limits of the design sheet and the plan review, shared by the web app and the server. */
export const PLAN_LIMITS = {
  /** Longest free-text note on the design sheet, and longest change request on the plan. */
  notesChars: 600,
  changesChars: 400,
  /** How many times a plan may be revised before it must be built or abandoned. */
  rounds: 3,
} as const;

/**
 * How long the server waits for the visual check's screenshots, shared by the web app and the
 * server. Without a "started" mark (POST /shots/started) it waits `waitMs`; once the client says
 * it has loaded the draft, it keeps waiting until `slowWaitMs` after the request, so a slow device
 * still gets its screenshots in. The client gives up a little after `slowWaitMs`.
 */
export const SHOTS_LIMITS = {
  waitMs: 25_000,
  slowWaitMs: 90_000,
} as const;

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

/**
 * Mature content (docs/OPENWORLD.md, "Mature content"). Intake detects mature themes;
 * the creator may confirm they are 18 or older when starting the job. Without the
 * confirmation the game is still made, with those themes toned down as today.
 */
export interface MatureInfo {
  /** Themes intake found in the prompt (MATURE_THEMES ids). Empty when none. */
  themes: import("./vocab").MatureTheme[];
  /** The creator ticked the 18+ confirmation when starting the job. */
  confirmed: boolean;
  /** When the creator confirmed (ms since the epoch). Set together with `confirmed: true`. */
  confirmedAt?: number;
}

/**
 * Which text models write a game.
 * "default": the models the server is configured with.
 * "savant": SubQ Savant, a small low-cost model, writes every text stage (reading the
 * idea, the plan, the game's parts, repairs). Images and moderation are not affected.
 */
export const MODEL_CHOICES = ["default", "savant"] as const;
export type ModelChoice = (typeof MODEL_CHOICES)[number];

/** Body of GET /api/health. */
export interface ApiHealth {
  ok: boolean;
  storage: string;
  pipeline: string;
  /** The site asks for an access code before it makes a game. */
  accessCode?: boolean;
  /**
   * Model choices this server can run beside "default" (it holds the credentials for them).
   * Absent or empty: only the default. The web app offers a switch for each one listed.
   */
  models?: ModelChoice[];
  /**
   * The server collects anonymous play telemetry (POST /api/telemetry). Absent: collection is
   * off, so the player records nothing and the play page shows no notice.
   */
  telemetry?: boolean;
}

/** Body of POST /api/jobs. */
export interface CreateJobRequest {
  prompt: string;
  /** The site's access code, when it asks for one (GET /api/health reports `accessCode: true`). */
  accessCode?: string;
  /**
   * Which models write this game. Absent means "default". A choice the server does not
   * offer (see ApiHealth.models) is ignored and the job runs on the default.
   */
  model?: ModelChoice;
}

/** Body of POST /api/jobs/:id/start. */
export interface StartJobRequest {
  answers: Record<string, string>;
  /**
   * The creator confirms they are 18 or older and wants the mature themes written
   * plainly. Accepted only when the job's `mature.themes` is not empty; ignored otherwise.
   */
  mature?: boolean;
  /** Anything else the creator wants, in their own words (at most PLAN_LIMITS.notesChars). Checked like the prompt. */
  notes?: string;
  /** Stop after the plan and wait for POST /approve instead of building straight away. */
  review?: boolean;
  /**
   * The controls the creator set on the design sheet, where they differ from the defaults
   * (controls.ts). Checked against the action table for the kind of game the answers lead
   * to; a set with issues is refused. No model sees it.
   */
  controls?: import("./controls").ControlsSpec;
}

/**
 * Body of POST /api/games/:id/controls: the creator saves their bindings as the game's
 * defaults. Only `spec.controls` changes; the result is the game's next version. No model
 * call, and it is not one of the game's revisions.
 */
export interface SaveControlsRequest {
  /**
   * Sent in the `x-edit-token` header; a body value is ignored (code review 5: the token stays
   * out of logged request bodies and URLs). Optional and kept only so older callers still type.
   */
  editToken?: string;
  /** Sparse, as `GameSpec.controls`; an empty object puts the game back on the engine's defaults. */
  controls: import("./controls").ControlsSpec;
}

/**
 * Where and why a job failed, for studies and operators (Job.failure). The creator still
 * sees only `Job.error`. Holds no prompt text, no model reply and no key: a stage id, a
 * class, verification issue codes and numbers.
 */
export interface JobFailure {
  /** The stage that was running when the job failed. */
  stage: StageId;
  /**
   * refused: a model or the content rules refused the idea. timeout: a call or the whole job
   * ran out of time. model: a model call failed or its reply was unusable (status when known).
   * unproven: the game was written but verification and repair could not prove it (codes).
   * engine: our test player or the simulation crashed, so the game was never judged (codes).
   * storage: the game was made but could not be stored or published. internal: anything else.
   */
  kind: "refused" | "timeout" | "model" | "unproven" | "engine" | "storage" | "internal";
  /** unproven, engine: the first blocking verification issue codes, most frequent first (at most 8). */
  codes?: string[];
  /** model: the HTTP status of the failed call, when there was one. */
  status?: number;
  /** The error's class name (TimeoutError, PipelineError...), never its message. */
  error: string;
  /** Seconds from the start of the run to the failure. */
  seconds: number;
  /**
   * True when `Job.error` is a sentence the engine wrote for this game's creator about this
   * failure (which parts could not be made playable), not the general one. The page then
   * shows `Job.error` as it is. The sentence itself is never copied into this record.
   */
  told?: boolean;
}

export interface Job {
  id: string;
  /**
   * questions: intake done, waiting for onboarding answers.
   * review: the plan is ready (`plan`); waiting for the creator to approve it or ask for changes.
   * running: pipeline in progress.
   * needs_shots: waiting for the client to upload screenshots for the visual check.
   * done / failed: finished.
   */
  status: "questions" | "running" | "needs_shots" | "done" | "failed" | "review";
  prompt: string;
  /**
   * The model choice this job runs on, set at creation and kept for every later phase
   * (intake, plan, build). Absent means "default".
   */
  model?: ModelChoice;
  /** One-line restatement of the idea from intake. */
  summary?: string;
  /**
   * From intake (IntakeOutput.notice): what the prompt asked for that cannot be made yet and the closest
   * game that can, shown on the design sheet before the build starts. Absent for most jobs.
   */
  notice?: string;
  questions?: OnboardingQuestion[];
  answers?: Record<string, string>;
  /** The creator's free-text note from the design sheet. */
  notes?: string;
  /** The job was started with review: the pipeline stops at the plan. */
  review?: boolean;
  /** The plan, once written. Kept after approval so the progress screen can show it. */
  plan?: GamePlan;
  /** How many times the plan has been revised. */
  planRound?: number;
  /**
   * Player-facing: the last change request could not be applied (refused for the content
   * limits, or the revision failed), so the plan shown is the one before it. Cleared by the
   * next revision.
   */
  planNote?: string;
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
  /**
   * Once done: what the build changed from the plan to make the game playable, in plain words
   * (PipelineOutput.changes). Absent when nothing was.
   */
  changes?: string[];
  /**
   * Once done: whether the last check of the build, a look at the game as the creator's own page drew it, ran.
   * `skipped` says why not, as a fixed word: the page's pictures did not arrive in time ("late"), the page sent
   * none or none that could be read ("none"), the build had no time left ("behind"), or the model that looks at
   * them failed ("model"). The game is then as the playtests left it. Absent for jobs made before the field.
   */
  visualCheck?: { ran: boolean; skipped?: "late" | "none" | "behind" | "model" };
  /** Once done: the visual plan's coverage report (PipelineOutput.visuals). Absent for jobs made before it. */
  visuals?: import("./visuals").VisualCoverage;
  /**
   * What the game reused from published games that are close to it (art that worked, proven
   * combinations), in plain words for the progress screen. Absent when nothing was close enough.
   */
  reuse?: import("./reference").ReuseNote;
  /** Set on a failed job: where and why it failed (never shown to the creator, who sees `error`). */
  failure?: JobFailure;
  /** Set by intake when the prompt has mature themes; `confirmed` is set by start. */
  mature?: MatureInfo;
  /** This job revises an existing game (revision.ts); `prompt` is the creator's change request. Absent for a job that makes a game. */
  revision?: import("./revision").JobRevision;
  /**
   * Once done: what the playtests found for the difficulty the creator chose (from VerifyReport.human;
   * `line` is HumanReport.line, one plain sentence shown as is). Absent when the human stage did not run.
   */
  playtest?: { difficulty: import("./human").Difficulty; line: string };
  createdAt: number;
  updatedAt: number;
}

export interface Shot {
  /** Which moment was captured; the runtime sends "start", "traverse" and "fight". */
  label: string;
  /** image/webp or image/jpeg data URL, at most ~300 KB. */
  dataUrl: string;
}

/**
 * The verdict of re-verifying a published version on a newer build of the engine, with no
 * model call (the operator's republish check). It describes the version it was made for and
 * is dropped when a new version is published.
 */
export interface GameCheck {
  /** The game version that was checked. */
  version: number;
  /** When (ms). */
  at: number;
  /**
   * passes: the version is what this build would publish. new_numbers: it passes with
   * different balance or playtest figures. repair: it passes only after the engine's own
   * code repair. fails: it could not be proved; `codes` say why when known.
   */
  verdict: "passes" | "new_numbers" | "repair" | "fails";
  /** fails: verification issue codes, most frequent first (at most 8). */
  codes?: string[];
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
  /**
   * The game was made with the creator's 18+ confirmation. The play page shows a content
   * notice listing `themes` before play; players are not asked to confirm anything.
   */
  mature?: boolean;
  themes?: import("./vocab").MatureTheme[];
  /** Open-world game: the play page offers "Continue" when a browser save exists. */
  open?: boolean;
  /** The camera the game starts in (spec.meta.camera), for the game card. */
  camera?: string;
  /** Which text models wrote the game (the job's ModelChoice). Absent on games made before it was recorded and means "default". */
  model?: ModelChoice;
  /**
   * The version whose content this one plays: the newest version not made by a controls
   * save. Play data of versions with the same contentVersion belongs together; a revision
   * or re-balance starts a new one. Absent on games published before it was recorded
   * (read it as `version`).
   */
  contentVersion?: number;
  /**
   * What the last check of this version on a newer build of the engine found (GameCheck).
   * Returned only to the holder of the edit token; absent when the version was never checked.
   */
  check?: GameCheck;
  /** The game's revisions (revision.ts). Returned only to the holder of the edit token. */
  revisions?: import("./revision").RevisionInfo;
  /** The difficulty the game was made and playtested for (spec.meta.difficulty), for the game card and play page. Absent in older records. */
  difficulty?: import("./human").Difficulty;
}

/** What the play page fetches from specUrl: everything needed to run the game. */
export interface GameBundle {
  spec: import("./spec").GameSpec;
  assets: import("./assets").ResolvedAssets;
  /** Balance multipliers from verification. */
  balance: Record<string, number>;
  /** What the chosen difficulty's human profile found when the game was verified (human.ts). Absent in games made before it existed. */
  human?: import("./human").HumanReport;
}
