import { z } from "zod";

export const SCHEMA_VERSION = 1;

export const SUITE_IDS = ["image-gen", "vector", "match", "elements", "games"] as const;
export type SuiteId = (typeof SUITE_IDS)[number];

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
  id: z.string(),
  label: z.string(),
  about: z.string(),
  unit: z.enum(["usd", "seconds", "share", "count", "score", "bytes", "ratio"]),
  better: z.enum(["lower", "higher", "none"]),
  kind: z.enum(["measured", "judged", "labelled"]),
  category: z.enum(CATEGORIES).optional(),
  ratio: z.object({ num: z.string(), den: z.string() }).optional(),
  scope: z.string().optional(),
  notRankedFor: z.array(z.string()).optional(),
  notRankedWhy: z.string().optional(),
  judgedBy: z.string().optional(),
});
export type MetricDef = z.infer<typeof MetricDef>;

export const Subject = z.object({
  kind: z.enum(["text", "image", "lineup"]),
  id: z.string(),
  label: z.string(),
  provider: z.enum(["openai", "anthropic", "subq", "mixed"]),
  models: z.record(z.string(), z.string()),
});
export type Subject = z.infer<typeof Subject>;

export const Judged = z.object({
  scores: z.array(z.number()),
  mean: z.number(),
  n: z.number(),
  spread: z.number(),
});
export type Judged = z.infer<typeof Judged>;

export const EvalItem = z.object({
  item: z.string(),
  rep: z.number(),
  ok: z.boolean(),
  seconds: z.number(),
  usd: z.number(),
  metrics: z.record(z.string(), z.number()),
  flags: z.record(z.string(), z.string()).optional(),
  tallies: z.record(z.string(), z.record(z.string(), z.number())).optional(),
  samples: z.array(z.string()).optional(),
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
  reps: z.number().optional(),
  repMin: z.number().optional(),
  repMax: z.number().optional(),
  items: z.number().optional(),
  itemsKey: z.string().optional(),
});
export type Stat = z.infer<typeof Stat>;

export const EvalRun = z.object({
  schema: z.literal(SCHEMA_VERSION),
  id: z.string(),
  suite: z.enum(SUITE_IDS),
  subject: Subject,
  commit: z.string(),
  date: z.string(),
  runner: z.enum(["workspace", "actions", "dry"]),
  inputs: z.object({
    items: z.array(z.string()),
    hash: z.string(),
    seeds: z.array(z.number()),
    code: z.string().optional(),
    library: z.string().optional(),
    dirty: z.boolean().optional(),
  }),
  reps: z.number(),
  spendUsd: z.number(),
  usdEstimated: z.boolean().optional(),
  seconds: z.number(),
  complete: z.boolean(),
  items: z.array(EvalItem),
  summary: z.record(z.string(), Stat),
  notes: z.array(z.string()),
  limits: z.array(z.string()),
});
export type EvalRun = z.infer<typeof EvalRun>;

export const IndexEntry = z.object({
  id: z.string(),
  file: z.string(),
  suite: z.enum(SUITE_IDS),
  subject: Subject,
  date: z.string(),
  commit: z.string(),
  code: z.string().optional(),
  library: z.string().optional(),
  dirty: z.boolean().optional(),
  runner: z.string(),
  reps: z.number(),
  items: z.number(),
  okItems: z.number(),
  spendUsd: z.number(),
  usdEstimated: z.boolean().optional(),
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
