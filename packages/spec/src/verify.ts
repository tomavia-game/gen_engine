import type { GameSpec } from "./spec";

export type Severity = "error" | "warn" | "info";

export interface Issue {
  code: string;
  severity: Severity;
  path: string;
  message: string;
  hint?: string;
  fixed?: boolean;
}

export interface PlaytestResult {
  seed: number;
  skill: "low" | "mid" | "high";
  outcome: "won" | "lost" | "softlock" | "timeout" | "error";
  seconds: number;
  deaths: number;
  kills: number;
  damageTaken: number;
  questsDone: string[];
  regionsVisited: string[];
  stuck?: { area: string; x: number; y: number; objective: string; note: string };
  bossFights: Record<string, { won: boolean; seconds: number; hpLostPct: number; attempts: number }>;
  error?: string;
  from?: "boss";
  run?: number;
  profile?: import("./human").HumanProfileId;
}

export interface VerifyReport {
  ok: boolean;
  issues: Issue[];
  playtests: PlaytestResult[];
  balance: Record<string, number>;
  checklist: { id: string; pass: boolean; note: string; unchecked?: true }[];
  ms: number;
  human?: import("./human").HumanReport;
  kept?: string[];
  retuned?: Retune[];
  crashes?: EngineCrash[];
  signature?: import("./signature").SignatureProof;
}

export interface EngineCrash {
  stage: string;
  seed?: number;
  message: string;
  frames: string[];
}

export interface Retune {
  key: string;
  before: number;
  after: number;
  why: string;
}

export interface KeepBalance {
  balance: Record<string, number>;
  touched?: string[];
}

export interface VerifyOptions {
  seeds?: number[];
  maxSeconds?: number;
  staticOnly?: boolean;
  noBalance?: boolean;
  finaleFromHome?: boolean;
  known?: string[];
  human?: import("./human").HumanOptions;
  keep?: KeepBalance;
}

export type StaticCheck = (spec: GameSpec) => { spec: GameSpec; issues: Issue[] };

export type Verify = (spec: GameSpec, options?: VerifyOptions) => Promise<{ spec: GameSpec; report: VerifyReport }>;
