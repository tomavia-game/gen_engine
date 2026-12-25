import type { GameBundle, GamePlan, JobCost, OnboardingQuestion, Reveal, Shot, StageId, StageStatus } from "./api";
import type { AssetManifest } from "./assets";
import type { VerifyReport } from "./verify";

export interface ProgressUpdate {
  stage: StageId;
  status: StageStatus["status"];
  pct: number;
  note?: string;
  reveal?: Partial<Reveal>;
  cost?: JobCost;
}

export interface PipelineHost {
  env: Record<string, string | undefined>;
  cdnBase: string;
  loadLibrary(): Promise<AssetManifest>;
  putAsset(gameId: string, name: string, bytes: Uint8Array, contentType: string): Promise<string>;
  progress(update: ProgressUpdate): Promise<void>;
  requestShots(bundle: GameBundle): Promise<Shot[] | null>;
  loadReferences?(): Promise<import("./reference").ReferenceCard[]>;
  saveReference?(card: import("./reference").ReferenceCard): Promise<void>;
  playData?(): Promise<{ lessons?: unknown; calibration?: unknown; index?: unknown } | null>;
  recentGames?(): Promise<import("./fingerprint").GameFingerprint[]>;
}

export interface IntakeOutput {
  ok: boolean;
  refusal?: string;
  summary: string;
  questions: OnboardingQuestion[];
  state: unknown;
  cost: JobCost;
  mature?: import("./vocab").MatureTheme[];
  notice?: string;
}

export interface PipelineInput {
  jobId: string;
  gameId: string;
  prompt: string;
  answers: Record<string, string>;
  intake: unknown;
  seed: number;
  mature?: boolean;
  notes?: string;
  plan?: { state: unknown };
  planChanges?: string[];
  controls?: import("./controls").ControlsSpec;
}

export interface PlanOutput {
  ok: boolean;
  refusal?: string;
  plan: GamePlan;
  state: unknown;
  cost: JobCost;
}

export interface PipelineOutput {
  bundle: GameBundle;
  report: VerifyReport;
  cost: JobCost;
  thumbUrl?: string;
  changes?: string[];
  visuals?: import("./visuals").VisualCoverage;
  reference?: import("./reference").ReferenceCard;
  reuse?: import("./reference").ReuseNote;
  record?: BuildRecord;
}

export interface BuildRecord {
  notes?: string[];
  timings?: Record<string, number>;
  totalMs?: number;
  report?: VerifyReport;
  repair?: { rounds?: number; degraded?: string[]; compileRepairs?: string[]; ladder?: unknown };
  breakdown?: unknown;
  text?: unknown;
  sections?: unknown;
  references?: import("./reference").ReferenceCheckSummary;
  issues?: string[];
  spec?: unknown;
  crashes?: import("./verify").EngineCrash[];
  revision?: unknown;
}

export type RunIntake = (prompt: string, host: PipelineHost) => Promise<IntakeOutput>;
export type RunPipeline = (input: PipelineInput, host: PipelineHost) => Promise<PipelineOutput>;
export type RunPlan = (input: PipelineInput, host: PipelineHost) => Promise<PlanOutput>;
export type CheckNotes = (text: string, host: PipelineHost) => Promise<{ ok: boolean; refusal?: string; mature?: import("./vocab").MatureTheme[]; cost: JobCost }>;
