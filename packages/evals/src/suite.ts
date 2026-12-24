import type { CostMeter } from "@gen/pipeline";
import type { Models } from "@gen/pipeline";
import type { JsonRequest, ImageRequest, ImageResult } from "@gen/pipeline/providers/types";
import type { EvalItem, MetricDef, SuiteId } from "./record";
import type { SubjectDef } from "./subjects";

export interface SuiteItem {
  id: string;
  label: string;
  input: string;
}

export interface DryReplies {
  json?: (req: JsonRequest) => unknown;
  image?: (req: ImageRequest) => ImageResult | Promise<ImageResult>;
}

export interface SuiteContext {
  subject: SubjectDef;
  dry: boolean;
  env: Record<string, string | undefined>;
  repo: string;
  now(): number;
  models(meter: CostMeter, dry: DryReplies): Models;
  saveSample(name: string, bytes: Uint8Array): Promise<string>;
  saveRaw(name: string, bytes: Uint8Array | string): Promise<string>;
  log(line: string): void;
}

export type ItemOutcome = Omit<EvalItem, "item" | "rep" | "seconds" | "judged"> & { seconds?: number };

export interface Suite {
  id: SuiteId;
  title: string;
  about: string;
  subjectKind: "text" | "image" | "lineup";
  defaultReps: number;
  seeds: number[];
  items: SuiteItem[];
  metrics: MetricDef[];
  limits: string[];
  notes?: string[];
  inputOf?(item: SuiteItem, env: Record<string, string | undefined>): string;
  concurrency?(subject: SubjectDef): number;
  run(ctx: SuiteContext, item: SuiteItem, rep: number): Promise<ItemOutcome>;
}
