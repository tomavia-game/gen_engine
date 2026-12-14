/**
 * What a suite implements. A suite is fixed inputs plus pure measurements of what a model
 * made of them. It reaches models only through `ctx` (so `--dry` costs nothing and is
 * repeatable) and through the product's own code paths.
 */
import type { CostMeter } from "@gen/pipeline";
import type { Models } from "@gen/pipeline";
import type { JsonRequest, ImageRequest, ImageResult } from "@gen/pipeline/providers/types";
import type { EvalItem, MetricDef, SuiteId } from "./record";
import type { SubjectDef } from "./subjects";

export interface SuiteItem {
  id: string;
  label: string;
  /** Everything about this input that a model sees or is scored against, as text; hashed into `inputs.hash`. */
  input: string;
}

export interface DryReplies {
  /** The fake model's reply to a JSON request, by the request's label. Must be deterministic. */
  json?: (req: JsonRequest) => unknown;
  image?: (req: ImageRequest) => ImageResult | Promise<ImageResult>;
}

export interface SuiteContext {
  subject: SubjectDef;
  dry: boolean;
  /** The process environment with the subject's model variables laid over it. Pass this as `PipelineHost.env`. */
  env: Record<string, string | undefined>;
  /** Repository root. */
  repo: string;
  /** Milliseconds; frozen at 0 in a dry run so results repeat exactly. Use this, never Date.now(). */
  now(): number;
  /**
   * The pipeline's router for the subject's models, metered. In a dry run the replies come from `dry`
   * and nothing is spent. A suite that needs models must go through this.
   */
  models(meter: CostMeter, dry: DryReplies): Models;
  /** Writes a small file the site will serve (a WebP sample) and returns its site path ("/eval-samples/..."). */
  saveSample(name: string, bytes: Uint8Array): Promise<string>;
  /** Writes a raw output outside the repository's tracked files (for judges and debugging) and returns its absolute path. */
  saveRaw(name: string, bytes: Uint8Array | string): Promise<string>;
  log(line: string): void;
}

/** What a suite returns for one item and repetition. The runner adds `item` and `rep`, and times it when `seconds` is absent. */
export type ItemOutcome = Omit<EvalItem, "item" | "rep" | "seconds" | "judged"> & { seconds?: number };

export interface Suite {
  id: SuiteId;
  title: string;
  about: string;
  subjectKind: "text" | "image" | "lineup";
  defaultReps: number;
  /** Seeds the suite fixes (world seeds, sampling seeds), recorded in the run. */
  seeds: number[];
  items: SuiteItem[];
  metrics: MetricDef[];
  /** What the suite cannot show, in plain sentences. */
  limits: string[];
  /** Notes every run of the suite carries (e.g. how far the gold set's labellers agree). */
  notes?: string[];
  /**
   * The text an item's `inputs.hash` is made from in this environment, when settings outside the item decide what
   * is measured (the games suite's reference switch and library). Absent: `item.input`.
   */
  inputOf?(item: SuiteItem, env: Record<string, string | undefined>): string;
  /** How many items may run at once for this subject (provider limits, memory). Default 1. */
  concurrency?(subject: SubjectDef): number;
  run(ctx: SuiteContext, item: SuiteItem, rep: number): Promise<ItemOutcome>;
}
