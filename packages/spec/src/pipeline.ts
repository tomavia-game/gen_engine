/**
 * Seam between @gen/pipeline (which runs the stages) and its host
 * (@gen/server in production, a CLI in development).
 *
 * The pipeline exports `runIntake: RunIntake` and `runPipeline: RunPipeline`.
 * The host supplies storage, progress reporting and configuration.
 */
import type { GameBundle, GamePlan, JobCost, OnboardingQuestion, Reveal, Shot, StageId, StageStatus } from "./api";
import type { AssetManifest } from "./assets";
import type { VerifyReport } from "./verify";

export interface ProgressUpdate {
  stage: StageId;
  status: StageStatus["status"];
  /** 0..100 overall. */
  pct: number;
  note?: string;
  /** Merged into the job's reveal. */
  reveal?: Partial<Reveal>;
  cost?: JobCost;
}

export interface PipelineHost {
  /**
   * Configuration. Keys the pipeline reads:
   *   ANTHROPIC_API_KEY, OPENAI_API_KEY, SUBQ_API_KEY
   *   MODEL_SMALL, MODEL_MID, MODEL_TOP   as "<provider>:<model id>", e.g. "anthropic:claude-haiku-5-5"
   *   MODEL_PRESET                        "savant" runs every text role on SubQ Savant, whatever MODEL_* say.
   *                                       The host sets it per job from the job's ModelChoice.
   *   MODEL_IMAGE, MODEL_IMAGE_FAST       OpenAI image model ids
   *   MAX_IMAGES_PER_GAME, MAX_USD_PER_GAME
   *   PIPELINE_REFERENCES                 "0"/"off": no reference check; "art" (default): art reuse only;
   *                                       "all": art and proven set-ups for the writing stages (docs/REFERENCES.md)
   *   PIPELINE_TELEMETRY                  "0": ignore `playData` (play data from real players)
   */
  env: Record<string, string | undefined>;
  /** Public base URL of the library on the CDN (no trailing slash). */
  cdnBase: string;
  loadLibrary(): Promise<AssetManifest>;
  /** Store an asset generated for one game. Returns its public URL. */
  putAsset(gameId: string, name: string, bytes: Uint8Array, contentType: string): Promise<string>;
  progress(update: ProgressUpdate): Promise<void>;
  /**
   * Ask the client to render the bundle and send screenshots for the visual
   * check. Resolves null if the client does not answer in time; the pipeline
   * then skips the check rather than failing.
   */
  requestShots(bundle: GameBundle): Promise<Shot[] | null>;
  /**
   * The reference cards of published games (reference.ts), for the reference check during
   * generation. Optional: a host without it, or one that returns [], gives a run with no
   * references, which is byte-identical to a run before references existed.
   */
  loadReferences?(): Promise<import("./reference").ReferenceCard[]>;
  /**
   * Store a card outside a publish (the CLI host, the script that writes cards for games
   * that already exist). The server stores the card of a new version itself when it publishes.
   */
  saveReference?(card: import("./reference").ReferenceCard): Promise<void>;
  /**
   * Aggregates of real play (stream H's telemetry export; docs/feedback/streams/h-telemetry.md): the
   * parsed contents of telemetry/lessons.json, calibration.json and index.json as the export last
   * wrote them, or null when there are none. Optional: a host without it (tests, the identity test,
   * the CLI) gives the pipeline no play data and every request stays byte-identical. Each reader
   * parses its own part (parseLessons, parseCalibration, parseTelemetryIndex, which never throw) and
   * treats a missing or unreadable part as empty. `PIPELINE_TELEMETRY=0` makes the pipeline ignore it.
   */
  playData?(): Promise<{ lessons?: unknown; calibration?: unknown; index?: unknown } | null>;
}

export interface IntakeOutput {
  ok: boolean;
  /** Player-facing reason when ok is false. */
  refusal?: string;
  summary: string;
  questions: OnboardingQuestion[];
  /** Opaque state (axes, references) stored on the job and passed back to runPipeline. */
  state: unknown;
  cost: JobCost;
  /** Mature themes found in the prompt; the host stores them on the job (confirmed: false). */
  mature?: import("./vocab").MatureTheme[];
  /**
   * Player-facing: the prompt asks for a kind of game the engine cannot make yet (tower defense,
   * match-3, cards...), and the closest game it can. The host stores it on the job (Job.notice) and
   * the design sheet shows it above the questions, before anything is built. Absent otherwise.
   */
  notice?: string;
}

export interface PipelineInput {
  jobId: string;
  gameId: string;
  prompt: string;
  /** Question id to chosen option id. */
  answers: Record<string, string>;
  intake: unknown;
  seed: number;
  /**
   * The creator confirmed they are 18 or older for the mature themes intake found.
   * The pipeline then writes those themes plainly and marks spec.meta.mature; the four
   * fixed limits still apply (docs/OPENWORLD.md).
   */
  mature?: boolean;
  /** The creator's free-text note from the design sheet (docs/FLESHOUT.md, O1). Already checked by the host's intake call. */
  notes?: string;
  /**
   * The reviewed plan: `state` is PlanOutput.state from the last runPlan call. When
   * present runPipeline builds that plan instead of writing a new brief.
   */
  plan?: { state: unknown };
  /** runPlan only: what the creator asked to change in the plan shown before, oldest first. */
  planChanges?: string[];
  /**
   * The controls set on the design sheet, already checked by the host. The pipeline fits
   * them to the kind of game it built and writes `spec.controls`; no model sees them and
   * no prompt reads them.
   */
  controls?: import("./controls").ControlsSpec;
}

/** What runPlan returns: the plan to show, and the state to pass back in PipelineInput.plan. */
export interface PlanOutput {
  /** False when a change request was refused (content limits); `refusal` says why and the earlier plan stands. */
  ok: boolean;
  refusal?: string;
  plan: GamePlan;
  /** Opaque: the brief and whatever else the build needs, stored on the job. */
  state: unknown;
  cost: JobCost;
}

export interface PipelineOutput {
  bundle: GameBundle;
  report: VerifyReport;
  cost: JobCost;
  /** Title card URL, used as the share thumbnail. */
  thumbUrl?: string;
  /**
   * What the build changed from the game as written to make it playable, in plain words for the
   * creator (content the prompt asked for that was cut, places and missions cut, missions made
   * simpler). Absent or empty when nothing was.
   */
  changes?: string[];
  /** The visual plan: which states the game's mechanics reach and how each is drawn (docs/PIPELINE.md, "The visual plan"). */
  visuals?: import("./visuals").VisualCoverage;
  /**
   * The game's reference card (reference.ts), `version` left at 0: the host sets the version
   * and stores the card when it publishes. Absent from hosts and pipelines that write none.
   */
  reference?: import("./reference").ReferenceCard;
  /** What this game reused from published games, for the creator (Job.reuse). Absent when nothing was. */
  reuse?: import("./reference").ReuseNote;
  /**
   * The build record (issue #47): how this game was made, for operators. The host stores it apart
   * from the job and the game (never public: it holds the game as written). Absent from pipelines
   * that keep none; never needed to play or publish the game.
   */
  record?: BuildRecord;
}

/**
 * What a pipeline run leaves for an operator to find out why places were cut or a build failed.
 * Every part is optional and loosely typed on purpose: it is read by people and scripts
 * (scripts/replay.ts), never by the player, and its parts change with the pipeline.
 * A failed run carries the same parts on its error's `detail` (notes, ladder, issues, sections).
 */
export interface BuildRecord {
  /** The run's notes (skips, degradations, what was simplified). */
  notes?: string[];
  /** Wall-clock ms per stage, and the whole run. */
  timings?: Record<string, number>;
  totalMs?: number;
  /** The final verification report: issues with codes and paths, playtests, balance. */
  report?: VerifyReport;
  /** Model repair rounds, and the simplification ladder's record (steps, runs, fixes, codes). */
  repair?: { rounds?: number; degraded?: string[]; compileRepairs?: string[]; ladder?: unknown };
  /** Cost by model role. */
  breakdown?: unknown;
  /** The text pass's counts. */
  text?: unknown;
  /** The game as written: the authored sections the build started from (replayable). */
  sections?: unknown;
  /** What the reference check did (reference.ts); absent for a host that keeps no library. */
  references?: import("./reference").ReferenceCheckSummary;
  /** A failed run: the blocking issues ("code path: message") and the last game it played. */
  issues?: string[];
  spec?: unknown;
  crashes?: import("./verify").EngineCrash[];
  /**
   * A revision job (RevisionOutput.record): how the request was read, which path it took, the paths where the
   * unedited rebuild differed from the stored game and whether keeping the stored values made it exact, what
   * strayed outside the request, the edit calls and the boss bias. Operator-only, like the rest of the record.
   */
  revision?: unknown;
}

export type RunIntake = (prompt: string, host: PipelineHost) => Promise<IntakeOutput>;
export type RunPipeline = (input: PipelineInput, host: PipelineHost) => Promise<PipelineOutput>;
/**
 * Write (or revise) the plan of a game without building it. The host calls it for jobs
 * started with review, stores `state` and shows `plan`; on approval it calls runPipeline
 * with `plan: { state }`. With input.plan and input.planChanges set, it revises that plan.
 */
export type RunPlan = (input: PipelineInput, host: PipelineHost) => Promise<PlanOutput>;
/**
 * Check a creator's free text (design-sheet notes, plan change requests) the way intake
 * checks a prompt: the content limits, and mature themes it adds. Never rewrites it.
 */
export type CheckNotes = (text: string, host: PipelineHost) => Promise<{ ok: boolean; refusal?: string; mature?: import("./vocab").MatureTheme[]; cost: JobCost }>;
