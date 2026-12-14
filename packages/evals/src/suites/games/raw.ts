/**
 * The raw record of one whole game, in the shape of a smoke result (packages/pipeline/scripts/smoke.ts)
 * so `scripts/replay.ts` can replay a stored game, failed ones included: `spec`, `sections`, `axes`,
 * `repair`, `failure`, `notes`, `text`, `calls`, `meterNotes`. A few fields smoke does not write are
 * added (`issues`, `bundleSlots`, `authoredRegions` inside the ladder already exists). Everything the
 * suite measures is read back from this record, so a stored raw file can be measured again later.
 */
import type { GameSpec, IntakeOutput, PipelineOutput } from "@gen/spec";
import type { CallRecord } from "@gen/pipeline/providers/cost";
import type { PipelineDebug } from "@gen/pipeline";

export interface RawCall {
  label: string;
  model: string;
  kind: string;
  ok: boolean;
  seconds: number;
  stop?: string;
  tokensIn: number;
  tokensOut: number;
  usd: number;
  instructed?: boolean;
  note?: string;
}

export interface RawLadder {
  path: string;
  fullRuns: number;
  seeds: number[];
  fixes: string[];
  codes: string[];
  runs: string[];
  steps: string[];
  cut: string[];
  authoredRegions: number;
}

export interface GameRaw {
  prompt: string;
  answers?: Record<string, string>;
  seed: number;
  ok: boolean;
  /** First line of the failure, when the game did not ship. */
  error?: string;
  /** Intake plus pipeline, as the evals clock measured it. */
  seconds: number;
  /** The pipeline's own deadline clock (debug.totalMs), when it finished. */
  pipelineSeconds?: number;
  usd: number;
  intake?: { ok: boolean; refusal?: string; summary?: string; mature?: string[] };
  axes?: { genre?: unknown; view?: unknown; combat?: unknown; choice?: unknown };
  repair?: { rounds: number; degraded: string[]; compileRepairs: string[]; ladder: RawLadder };
  /** On a failed ladder: the ladder as it stood and the blocking issues it ended on (PipelineError.detail). */
  failure?: { ladder?: RawLadder; issues?: string[] };
  /** The shipped report: ok, unfixed blocking errors as lines, warnings, checklist. */
  verify?: { ok: boolean; playtests: number; errors: string[]; warns: string[]; checklist: { id: string; pass: boolean }[] };
  /** Every non-info issue of the shipped report (not in smoke results). */
  issues?: { code: string; severity: string; fixed?: boolean }[];
  notes?: string[];
  /**
   * What the build told the creator it changed (output.changes, shown as Job.changes), in full; [] when it
   * returned none. Shipped games only. Absent from smoke results and records written before it was kept.
   */
  changes?: string[];
  text?: { issuesBefore?: string[]; issuesAfter?: string[]; comprehension?: { label: string; pass: boolean }[] };
  /** The shipped spec, or on failure the last spec tried. */
  spec?: GameSpec;
  /** The authoring sections after the text pass (and after any static model repair round), before the ladder. */
  sections?: unknown;
  /** The shipped bundle's resolved art slots (not in smoke results; smoke keeps only counts in `slots`). */
  bundleSlots?: PipelineOutput["bundle"]["assets"]["slots"];
  slots?: { resolved: number; generated: number };
  calls: RawCall[];
  meterNotes: string[];
  /** What the chosen difficulty's human profile found at verification (bundle.human; stream G). Absent before it existed. */
  human?: { verdict: string; difficulty: string; minutes: number };
  /**
   * References (refs.ts; every real run since references existed, absent from dry runs and older records): the switch as used, the cards in the
   * library folder, the cards handed to the pipeline, and what the pipeline says it reused (output.reuse).
   */
  references?: { mode: string; library: number; offered: number; reuse?: { games: number; art: number; sprites: number; combinations: number; lines: string[] } };
  /** Where the game's own reference card was saved, when it left one. */
  referenceCard?: string;
}

const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

export function rawCalls(calls: CallRecord[]): RawCall[] {
  return calls.map((c) => ({
    label: c.label, model: c.model, kind: c.kind, ok: c.ok, seconds: round(c.ms / 1000, 1),
    ...(c.stop ? { stop: c.stop } : {}),
    tokensIn: c.usage.tokensIn, tokensOut: c.usage.tokensOut, usd: round(c.usd, 6),
    ...(c.instructed ? { instructed: true } : {}), ...(c.note ? { note: c.note } : {}),
  }));
}

export interface RawBase {
  prompt: string;
  answers: Record<string, string>;
  seed: number;
  seconds: number;
  usd: number;
  intake?: IntakeOutput;
  calls: CallRecord[];
  meterNotes: string[];
}

function base(b: RawBase): Omit<GameRaw, "ok"> {
  const st = b.intake?.state as { axes?: Record<string, unknown>; choice?: unknown } | null | undefined;
  return {
    prompt: b.prompt, ...(Object.keys(b.answers).length ? { answers: b.answers } : {}), seed: b.seed,
    seconds: round(b.seconds, 1), usd: round(b.usd, 5),
    ...(b.intake ? { intake: { ok: b.intake.ok, ...(b.intake.refusal ? { refusal: b.intake.refusal } : {}), summary: b.intake.summary, ...(b.intake.mature?.length ? { mature: b.intake.mature } : {}) } } : {}),
    ...(st?.axes ? { axes: { genre: st.axes.genre, view: st.axes.view, combat: st.axes.combat, choice: st.choice } } : {}),
    calls: rawCalls(b.calls), meterNotes: b.meterNotes,
  };
}

/** A game the pipeline returned. */
export function rawFromOutput(b: RawBase, output: PipelineOutput, debug: PipelineDebug): GameRaw {
  const r = output.report;
  const slots = output.bundle.assets.slots;
  return {
    ...base(b),
    ok: r.ok,
    ...(r.ok ? {} : { error: "the pipeline returned a game its own report does not pass" }),
    pipelineSeconds: round(debug.totalMs / 1000, 1),
    repair: { rounds: debug.repair.rounds, degraded: debug.repair.degraded, compileRepairs: debug.repair.compileRepairs, ladder: debug.repair.ladder },
    verify: {
      ok: r.ok, playtests: r.playtests.length,
      errors: r.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code} ${i.path}: ${i.message}`),
      warns: r.issues.filter((i) => i.severity === "warn").map((i) => `${i.code}${i.fixed ? " (fixed)" : ""} ${i.path}`),
      checklist: r.checklist.map((c) => ({ id: c.id, pass: c.pass })),
    },
    issues: r.issues.filter((i) => i.severity !== "info").map((i) => ({ code: i.code, severity: i.severity, ...(i.fixed ? { fixed: true } : {}) })),
    notes: debug.notes,
    changes: output.changes ?? [],
    text: { issuesBefore: debug.text.issuesBefore, issuesAfter: debug.text.issuesAfter, comprehension: debug.text.comprehension.map((c) => ({ label: c.label, pass: c.pass })) },
    spec: output.bundle.spec,
    sections: debug.sections,
    bundleSlots: slots,
    slots: { resolved: Object.keys(slots).length, generated: Object.values(slots).filter((x) => x.url).length },
    ...(output.bundle.human ? { human: { verdict: output.bundle.human.verdict, difficulty: output.bundle.human.difficulty, minutes: output.bundle.human.minutes } } : {}),
  };
}

/** The diagnostics a PipelineError carries (errors.ts). */
export interface FailureDetail {
  spec?: unknown;
  notes?: string[];
  text?: unknown;
  ladder?: unknown;
  issues?: string[];
  sections?: unknown;
}

/** A game that did not ship: a refusal, a PipelineError, a deadline, a provider failure. */
export function rawFromFailure(b: RawBase, error: string, detail?: FailureDetail): GameRaw {
  const text = detail?.text as GameRaw["text"] | undefined;
  return {
    ...base(b),
    ok: false,
    error: error.split("\n")[0]!.slice(0, 300),
    ...(detail?.ladder || detail?.issues ? { failure: { ...(detail.ladder ? { ladder: detail.ladder as RawLadder } : {}), ...(detail.issues ? { issues: detail.issues } : {}) } } : {}),
    ...(detail?.notes ? { notes: detail.notes } : {}),
    ...(text ? { text: { issuesBefore: text.issuesBefore, issuesAfter: text.issuesAfter, comprehension: text.comprehension?.map((c) => ({ label: c.label, pass: c.pass })) } } : {}),
    ...(detail?.spec ? { spec: detail.spec as GameSpec } : {}),
    ...(detail?.sections ? { sections: detail.sections } : {}),
  };
}

/**
 * A stored smoke result (packages/pipeline/smoke-results/) read as a record, so games the smoke
 * workflow made can be measured the same way. Smoke keeps no bundle slots and no issue severities:
 * the art-slot details and the shipped warning count come out coarser for these.
 */
export function rawFromSmoke(j: Record<string, unknown>, seed = 1234): GameRaw {
  const pick = <T>(k: string) => j[k] as T | undefined;
  const spec = pick<GameSpec>("spec");
  const error = pick<string>("error");
  return {
    prompt: String(j.prompt ?? ""), seed, ok: !!j.ok,
    ...(error ? { error: error.split("\n")[0]!.slice(0, 300) } : {}),
    seconds: Number(j.seconds ?? 0), usd: Number(j.usd ?? 0),
    ...(j.pipelineSeconds !== undefined ? { pipelineSeconds: Number(j.pipelineSeconds) } : {}),
    ...(pick("axes") ? { axes: pick<GameRaw["axes"]>("axes") } : {}),
    ...(pick("repair") ? { repair: pick<GameRaw["repair"]>("repair") } : {}),
    ...(pick("failure") ? { failure: pick<GameRaw["failure"]>("failure") } : {}),
    ...(pick("verify") ? { verify: pick<GameRaw["verify"]>("verify") } : {}),
    ...(pick("notes") ? { notes: pick<string[]>("notes") } : {}),
    ...(pick("text") ? { text: pick<GameRaw["text"]>("text") } : {}),
    ...(spec ? { spec } : {}),
    ...(pick("sections") ? { sections: pick("sections") } : {}),
    ...(pick("slots") ? { slots: pick<GameRaw["slots"]>("slots") } : {}),
    calls: pick<RawCall[]>("calls") ?? [],
    meterNotes: pick<string[]>("meterNotes") ?? [],
  };
}
