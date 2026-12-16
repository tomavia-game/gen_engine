/**
 * The results format of the evals: one `EvalRun` per file under `evals/runs/<suite>/`, and
 * `evals/index.json`, which is all the site reads first.
 *
 * The contract: every number in `summary` carries `n`, the count of values behind it; a run
 * says which models, commit, date, inputs and seeds produced it and what it cost; a judged
 * score keeps every judge's score. New columns are new keys in `metrics` plus a `MetricDef`
 * in the suite's `metrics.ts`. Nothing here may be renamed or removed: committed result
 * files must keep loading.
 */
import { z } from "zod";

export const SCHEMA_VERSION = 1;

export const SUITE_IDS = ["image-gen", "vector", "match", "elements", "games"] as const;
export type SuiteId = (typeof SUITE_IDS)[number];

/** What a leaderboard on the overview page ranks. */
export const CATEGORIES = ["cost", "complexity", "speed_generation", "speed_combination", "bugs", "validity", "judged"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  cost: "Cost",
  complexity: "Visual complexity",
  speed_generation: "Speed in generation",
  speed_combination: "Speed in combination",
  bugs: "Bugs",
  validity: "Validity",
  judged: "Judged quality",
};

export const MetricDef = z.object({
  /** Key in `EvalItem.metrics` and `EvalRun.summary`. Judged metrics are `judged.<criterion>`. */
  id: z.string(),
  label: z.string(),
  /** One plain sentence: what is counted and how. Shown on the method page. */
  about: z.string(),
  unit: z.enum(["usd", "seconds", "share", "count", "score", "bytes", "ratio"]),
  /** Which direction wins a leaderboard. "none": shown, never ranked. */
  better: z.enum(["lower", "higher", "none"]),
  /**
   * "measured": computed in code from the output. "judged": scored by judges (blind judges, or a model's verdict
   * the column's `about` names). "labelled": the arithmetic is code, but the reference it is scored against was
   * written by models (the `about` names them); the site badges it "against model-written labels".
   */
  kind: z.enum(["measured", "judged", "labelled"]),
  /** The overview leaderboard this metric is the suite's entry for, if any. */
  category: z.enum(CATEGORIES).optional(),
  /**
   * A run-level ratio: the summary's mean is the sum of metric `num` over the sum of metric `den`
   * across all items (the built-ins "usd" and "seconds" count as metrics), so items with a zero
   * denominator still weigh on the result. `n` is the number of items that reported `num`.
   */
  ratio: z.object({ num: z.string(), den: z.string() }).optional(),
  /**
   * The block of items this column is computed over (image-gen: "sheets" or "edits"). Columns with the same scope
   * are shown together under that heading and computed over that block's items only. Absent: every item.
   */
  scope: z.string().optional(),
  /** Subject ids never ranked or highlighted on this metric (e.g. the model that wrote the labels it is scored against). */
  notRankedFor: z.array(z.string()).optional(),
  /** Why, in plain words shown as the unranked reason (e.g. "it wrote these labels"). */
  notRankedWhy: z.string().optional(),
  /**
   * For a column that is not measured in code alone (kind "judged" or "labelled"): who gave the verdict or wrote
   * the labels, in plain words. Shown beside the column wherever it appears.
   */
  judgedBy: z.string().optional(),
});
export type MetricDef = z.infer<typeof MetricDef>;

export const Subject = z.object({
  kind: z.enum(["text", "image", "lineup"]),
  /** Stable slug used in file names and URLs, e.g. "gpt-6.2-sol", "claude-opus-5-5", "lineup-claude". */
  id: z.string(),
  label: z.string(),
  provider: z.enum(["openai", "anthropic", "subq", "mixed"]),
  /** Model ids as sent to the provider. A text or image model has one entry, "model"; a line-up has small, mid, top. */
  models: z.record(z.string(), z.string()),
});
export type Subject = z.infer<typeof Subject>;

export const Judged = z.object({
  /** Every judge's score, 1 to 5, in the order the judges were merged. */
  scores: z.array(z.number()),
  mean: z.number(),
  n: z.number(),
  /** Largest score minus smallest: 0 means the judges agreed. */
  spread: z.number(),
});
export type Judged = z.infer<typeof Judged>;

export const EvalItem = z.object({
  /** Id of the fixed input (a brief, a game, a prompt). */
  item: z.string(),
  /** Repetition, from 1. */
  rep: z.number(),
  ok: z.boolean(),
  seconds: z.number(),
  usd: z.number(),
  metrics: z.record(z.string(), z.number()),
  /** Categorical results (a verify path, a failure reason), for tables and tallies. */
  flags: z.record(z.string(), z.string()).optional(),
  /** Counted lists (issue codes, cuts): name to how often. */
  tallies: z.record(z.string(), z.record(z.string(), z.number())).optional(),
  /** Paths the site serves (under apps/web/public), smallest first. */
  samples: z.array(z.string()).optional(),
  /** A short text sample (an SVG's first lines, a title) shown beside the item. */
  excerpt: z.string().optional(),
  judged: z.record(z.string(), Judged).optional(),
  error: z.string().optional(),
});
export type EvalItem = z.infer<typeof EvalItem>;

export const Stat = z.object({
  mean: z.number(),
  min: z.number(),
  max: z.number(),
  n: z.number(),
  /**
   * The spread across repetitions: for each repetition, the metric's mean over that repetition's
   * items (for a ratio metric, that repetition's total numerator over its total denominator).
   * `reps` counts the repetitions that reported the metric; `repMin` and `repMax` are the lowest
   * and highest of those per-repetition means. A leaderboard ranks a number only with `reps >= 3`,
   * and two neighbours whose [repMin, repMax] overlap tie. Absent in files written before the rule.
   */
  reps: z.number().optional(),
  repMin: z.number().optional(),
  repMax: z.number().optional(),
  /** How many distinct items (item ids, repetitions not counted) stand behind the number. Absent in older files. */
  items: z.number().optional(),
  /**
   * A short hash of the sorted distinct item ids that reported the metric. Runs are ranked together on a metric
   * only when this matches; a Stat without it is an unknown item set. Absent in older files.
   */
  itemsKey: z.string().optional(),
});
export type Stat = z.infer<typeof Stat>;

export const EvalRun = z.object({
  schema: z.literal(SCHEMA_VERSION),
  /** "<suite>--<subject id>--<yyyymmdd>-<commit7>". */
  id: z.string(),
  suite: z.enum(SUITE_IDS),
  subject: Subject,
  commit: z.string(),
  /** ISO date and time the run started. */
  date: z.string(),
  runner: z.enum(["workspace", "actions", "dry"]),
  inputs: z.object({
    items: z.array(z.string()),
    /** sha256 of every prompt, brief and gold set the suite sent or scored against. */
    hash: z.string(),
    seeds: z.array(z.number()),
    /**
     * What determines the results besides the model: the git tree hash of `packages/` at HEAD
     * (unlike the commit, it does not change with docs or result commits), and the sha256 of
     * `library/manifest.json`. `dirty` is true when `packages/` or the manifest had uncommitted
     * changes, so the tree hash does not describe the code that ran. Leaderboards rank only runs
     * that share `code` and `library` and are not dirty. Absent in files written before the rule.
     */
    code: z.string().optional(),
    library: z.string().optional(),
    dirty: z.boolean().optional(),
  }),
  /** Repetitions asked for per item. */
  reps: z.number(),
  spendUsd: z.number(),
  /** True when a model in the run has no confirmed list price and was priced at its tier's fallback. */
  usdEstimated: z.boolean().optional(),
  seconds: z.number(),
  /** False while a run is still being written (it can be resumed). */
  complete: z.boolean(),
  items: z.array(EvalItem),
  summary: z.record(z.string(), Stat),
  notes: z.array(z.string()),
  /** What this run does not show: small samples, skipped items, judged columns. Shown on the site. */
  limits: z.array(z.string()),
});
export type EvalRun = z.infer<typeof EvalRun>;

export const IndexEntry = z.object({
  id: z.string(),
  /** Path of the run file relative to the evals root. */
  file: z.string(),
  suite: z.enum(SUITE_IDS),
  subject: Subject,
  date: z.string(),
  commit: z.string(),
  /** Copied from the run's `inputs` (see there); absent for runs written before they were recorded. */
  code: z.string().optional(),
  library: z.string().optional(),
  dirty: z.boolean().optional(),
  runner: z.string(),
  reps: z.number(),
  items: z.number(),
  okItems: z.number(),
  spendUsd: z.number(),
  usdEstimated: z.boolean().optional(),
  /** True for the newest complete run of this suite and subject: the one leaderboards use. */
  latest: z.boolean(),
  summary: z.record(z.string(), Stat),
});
export type IndexEntry = z.infer<typeof IndexEntry>;

export const SuiteInfo = z.object({
  id: z.enum(SUITE_IDS),
  title: z.string(),
  about: z.string(),
  subjectKind: z.enum(["text", "image", "lineup"]),
  items: z.array(z.object({ id: z.string(), label: z.string() })),
  metrics: z.array(MetricDef),
  limits: z.array(z.string()),
});
export type SuiteInfo = z.infer<typeof SuiteInfo>;

export const EvalIndex = z.object({
  schema: z.literal(SCHEMA_VERSION),
  suites: z.array(SuiteInfo),
  runs: z.array(IndexEntry),
  totalSpendUsd: z.number(),
});
export type EvalIndex = z.infer<typeof EvalIndex>;
