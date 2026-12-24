export type StageId = "intake" | "brief" | "skeleton" | "fill" | "assets" | "verify" | "repair" | "publish";

export interface OnboardingQuestion {
  id: string;
  text: string;
  options: { id: string; label: string; hint?: string }[];
  default: string;
  kind?: "one" | "many" | "text";
  max?: number;
  group?: string;
  help?: string;
  advanced?: boolean;
}

export interface GamePlan {
  title: string;
  pitch: string;
  loop: string;
  view: string;
  camera?: string;
  places: { name: string; about: string }[];
  cast: { name: string; role: string; about: string }[];
  story: { title: string; about: string }[];
  systems: string[];
  minutes: number;
  caveats?: string[];
}

export interface ApproveJobRequest {
  changes?: string;
}

export const PLAN_LIMITS = {
  notesChars: 600,
  changesChars: 400,
  rounds: 3,
} as const;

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

export interface Reveal {
  title?: string;
  tagline?: string;
  cast?: string[];
  regions?: string[];
  titleCardUrl?: string;
  notes?: string[];
}

export interface JobCost {
  usd: number;
  tokensIn: number;
  tokensOut: number;
  images: number;
  notes?: string[];
}

export interface MatureInfo {
  themes: import("./vocab").MatureTheme[];
  confirmed: boolean;
  confirmedAt?: number;
}

export const MODEL_CHOICES = ["default", "savant"] as const;
export type ModelChoice = (typeof MODEL_CHOICES)[number];

export interface ApiHealth {
  ok: boolean;
  storage: string;
  pipeline: string;
  accessCode?: boolean;
  models?: ModelChoice[];
  telemetry?: boolean;
  telemetryCounts?: { today: TelemetryDayCounts; yesterday: TelemetryDayCounts };
}

export interface TelemetryDayCounts {
  day: string;
  accepted: number;
  duplicate: number;
  refused: number;
  reasons: Record<string, number>;
}

export interface TelemetryAnswer {
  stored: boolean;
  why?: string;
}

export interface PlayDataGameRow {
  id: string;
  title: string;
  thumbUrl: string;
  version: number;
  sessions: number;
  people: number;
  automated: number;
  wins: number;
  minutes: number;
  findings: number;
  serious: number;
  worst: string | null;
  updated: string;
}

export interface PlayDataListResponse {
  at: number | null;
  games: PlayDataGameRow[];
  index: unknown;
  probe: unknown;
  counts?: { today: TelemetryDayCounts; yesterday: TelemetryDayCounts };
}

export interface PlayDataGameResponse {
  game: { id: string; title: string; thumbUrl: string; version: number };
  at: number | null;
  summary: unknown;
  traces: unknown;
  brief: unknown;
  briefMarkdown: string | null;
}

export interface CreateJobRequest {
  prompt: string;
  accessCode?: string;
  model?: ModelChoice;
}

export interface StartJobRequest {
  answers: Record<string, string>;
  mature?: boolean;
  notes?: string;
  review?: boolean;
  controls?: import("./controls").ControlsSpec;
}

export interface SaveControlsRequest {
  editToken?: string;
  controls: import("./controls").ControlsSpec;
}

export interface JobFailure {
  stage: StageId;
  kind: "refused" | "timeout" | "model" | "unproven" | "engine" | "storage" | "internal";
  codes?: string[];
  status?: number;
  error: string;
  seconds: number;
  told?: boolean;
}

export interface Job {
  id: string;
  status: "questions" | "running" | "needs_shots" | "done" | "failed" | "review";
  prompt: string;
  model?: ModelChoice;
  summary?: string;
  notice?: string;
  questions?: OnboardingQuestion[];
  answers?: Record<string, string>;
  notes?: string;
  review?: boolean;
  plan?: GamePlan;
  planRound?: number;
  planNote?: string;
  stages: StageStatus[];
  pct: number;
  reveal: Reveal;
  gameId?: string;
  draftBundleUrl?: string;
  editToken?: string;
  error?: string;
  cost?: JobCost;
  changes?: string[];
  visualCheck?: { ran: boolean; skipped?: "late" | "none" | "behind" | "model" };
  visuals?: import("./visuals").VisualCoverage;
  reuse?: import("./reference").ReuseNote;
  failure?: JobFailure;
  mature?: MatureInfo;
  revision?: import("./revision").JobRevision;
  playtest?: { difficulty: import("./human").Difficulty; line: string };
  createdAt: number;
  updatedAt: number;
}

export interface Shot {
  label: string;
  dataUrl: string;
}

export interface GameCheck {
  version: number;
  at: number;
  verdict: "passes" | "new_numbers" | "repair" | "fails";
  codes?: string[];
}

export interface VariantMark {
  set: string;
  key: string;
  label: string;
  tag: string;
  name: string;
  question: string;
  note?: string;
}

export interface VariantSetView {
  set: string;
  name: string;
  tag: string;
  question: string;
  games: GameRecord[];
}

export interface GameRecord {
  id: string;
  title: string;
  tagline: string;
  synopsis: string;
  view: "side" | "top";
  render: "2d" | "3d";
  version: number;
  specUrl: string;
  assetsUrl: string;
  thumbUrl: string;
  published: boolean;
  createdAt: number;
  mature?: boolean;
  themes?: import("./vocab").MatureTheme[];
  open?: boolean;
  camera?: string;
  model?: ModelChoice;
  contentVersion?: number;
  check?: GameCheck;
  revisions?: import("./revision").RevisionInfo;
  difficulty?: import("./human").Difficulty;
  variant?: VariantMark;
}

export interface GameBundle {
  spec: import("./spec").GameSpec;
  assets: import("./assets").ResolvedAssets;
  balance: Record<string, number>;
  human?: import("./human").HumanReport;
}
