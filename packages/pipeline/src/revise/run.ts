/**
 * runRevision: change a finished game the way its creator asked, prove the changed game
 * with the bots like a new one, and return it ready to publish as the next version
 * (docs/feedback/streams/e-revise.md, "The revision pipeline"; contract in
 * @gen/spec revision.ts).
 *
 *   read the request (triage.ts) -> balance operations in code (balance.ts)
 *   -> decompile -> rewrite only the touched sections (edit.ts) -> compile
 *   -> verify and repair (stages/repair.ts) -> content review -> boss bias and its
 *   confirming playtest (confirm.ts) -> never worse (accept.ts) -> art (assets.ts)
 *   -> what changed (diff.ts)
 *
 * A request it cannot honour is an outcome, never a throw: refused, unsupported,
 * unchanged or unproven, each with a plain reason. Only real breakage throws (every
 * rewrite call failing, a bug).
 */
import {
  REVISION_LIMITS, parseSpec, type GameBundle, type GameSpec, type PipelineHost, type RevisionArea, type RevisionInput, type RevisionOutput,
} from "@gen/spec";
import { decompile } from "../compile/decompile";
import { CostMeter } from "../providers/cost";
import { createModels, timeProfile } from "../providers/router";
import { markMature, normaliseThemes, themesFromKeywords, withContentPolicy, type ContentPolicy } from "../prompts/mature";
import { contentReview } from "../stages/review";
import { build, verifyAndRepair, type RepairResult } from "../stages/repair";
import type { Run, Sections } from "../stages/context";
import { openWorldsEnabled } from "../stages/open";
import { PipelineError } from "../errors";
import { Deadline, realClock } from "../util/clock";
import { budgetOf } from "../util/budget";
import { clip } from "../util/text";
import type { RunDeps } from "../run";
import { acceptRevision } from "./accept";
import { reviseAssets } from "./assets";
import { diffSpecs } from "./diff";
import { applyBalanceOps, biasBalance, biasFor, carriedBias, combineBias, harderBias, softenBias, type BossBias } from "./balance";
import { confirmBalance } from "./confirm";
import { carryOver, pinText } from "./pin";
import { editSections, type EditResult } from "./edit";
import { triage, type Triage } from "./triage";

export interface RevisionDeps extends RunDeps {
  /** Replace verification and repair (tests that do not need playtests). */
  verify?: (run: Run, sections: Sections) => Promise<RepairResult>;
  /** Replace the confirming playtest of a balance bias (tests). */
  confirm?: typeof confirmBalance;
}

export interface RevisionDebug {
  timings: Record<string, number>;
  notes: string[];
  triage?: Triage;
  edit?: Pick<EditResult, "calls" | "failed" | "removed" | "renamed" | "labels">;
  balance: { notes: string[]; bias: BossBias; confirm?: string[] };
  ladder?: string;
  breakdown: ReturnType<CostMeter["breakdown"]>;
  totalMs: number;
}

const SUGGEST = {
  smaller: ["Ask for one smaller change at a time.", "Change a name or a line of dialogue.", "Make the game a little easier or harder."],
  unchanged: ["Name the character, place or thing you want changed.", "Say what should be different, such as \"make the final boss easier\"."],
} as const;

/** Prepare a Run for an existing game: no intake; axes from the spec, seed from the spec. */
function prepare(input: RevisionInput, host: PipelineHost, deps: RunDeps) {
  const clock = deps.clock ?? realClock;
  const meter = deps.meter ?? new CostMeter();
  const log = deps.log ?? (() => {});
  const spec = input.bundle.spec;
  const d = decompile(spec);
  const family = spec.open && openWorldsEnabled(host.env) ? spec.open.family : undefined;
  let axes = family ? { ...d.axes, view: "top" as const } : d.axes;
  const budget = budgetOf(family ? { open: family } : {});
  const pace = timeProfile(host.env);
  const deadline = new Deadline(clock, deps.deadlineMs ?? (Number(host.env.PIPELINE_DEADLINE_MS) || Math.round(budget.deadlineMs * pace.deadlineScale)), pace.callScale);
  const baseModels = deps.models ?? createModels({ env: host.env, meter, clock, canRetry: () => deadline.has(25_000), log });
  // The game's own themes, and any the request adds; written plainly only with the creator's 18+ confirmation.
  const had = normaliseThemes(spec.meta.themes ?? []);
  const asked = themesFromKeywords(input.prompt).filter((t) => !had.includes(t));
  const themes = normaliseThemes([...had, ...asked]);
  const policy: ContentPolicy = { themes, mature: !!input.mature && themes.length > 0 };
  if (policy.mature) axes = { ...axes, mature: true };
  const models = withContentPolicy(baseModels, policy);
  const earlier = (input.earlier ?? []).map((e) => e.trim()).filter(Boolean);
  let lastPct = 0;
  const run: Run = {
    host, models, meter, clock, deadline, log, axes, preferences: [],
    textMode: host.env.PIPELINE_TEXT_PASS === "measure" ? "measure" : "fix",
    prompt: input.prompt, gameId: input.gameId, seed: spec.meta.seed,
    timings: {}, notes: [],
    ...(family ? { open: family } : {}),
    creatorNotes: [...earlier, input.prompt].map((c) => `Change asked for: ${c}`).join("\n"),
    async progress(stage, status, pct, extra = {}) {
      pct = lastPct = Math.max(lastPct, Math.min(100, pct));
      try {
        await host.progress({ stage, status, pct, ...(extra.note ? { note: extra.note } : {}), ...(extra.reveal ? { reveal: extra.reveal } : {}), cost: meter.total() });
      } catch (err) {
        log(`[progress] host.progress threw: ${String((err as Error).message).slice(0, 120)}`);
      }
    },
  };
  return { run, meter, deadline, policy, asked, earlier, models };
}

/** The authoring sections of a spec, as a revision edits them. */
export function sectionsOf(spec: GameSpec): Sections {
  const d = decompile(spec);
  return { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}) };
}

/** Lines of "what changed", capped as the history keeps them. */
function capLines(lines: string[]): string[] {
  const seen = new Set<string>();
  return lines.map((l) => clip(l, REVISION_LIMITS.changeChars)).filter((l) => l && !seen.has(l) && (seen.add(l), true)).slice(0, REVISION_LIMITS.changeLines);
}

/** Plain lines for a bias that the spec diff cannot see (it lives in the bundle's balance). */
function biasLines(spec: GameSpec, bias: BossBias, before: BossBias): string[] {
  const out: string[] = [];
  for (const [id, f] of Object.entries(bias)) {
    const b = before[id];
    if (b && b.hp === f.hp && b.damage === f.damage) continue;
    const name = spec.bosses.find((x) => x.id === id)?.name ?? id;
    const was = b ? b.hp * b.damage : 1;
    out.push(f.hp * f.damage < was ? `${name} is easier to beat.` : `${name} is harder to beat.`);
  }
  return out;
}

export async function runRevisionDetailed(input: RevisionInput, host: PipelineHost, deps: RevisionDeps = {}): Promise<{ output: RevisionOutput; debug: RevisionDebug }> {
  const { run, meter, deadline, policy, asked } = prepare(input, host, deps);
  const before = input.bundle.spec;
  const debug: RevisionDebug = { timings: run.timings, notes: run.notes, balance: { notes: [], bias: {} }, breakdown: [] as unknown as RevisionDebug["breakdown"], totalMs: 0 };
  let editCalls = 0;
  let areas: RevisionArea[] = [];
  const done = async (o: Omit<RevisionOutput, "cost" | "areas" | "changes"> & { changes?: string[] }, extra: { ladder?: string; newSlots?: number } = {}) => {
    const out: RevisionOutput = {
      ...o, areas, changes: o.changes ?? [], cost: meter.total(),
      ...(asked.length ? { mature: asked } : {}),
      stats: { ms: deadline.elapsed(), editCalls, ...(extra.ladder ? { ladder: extra.ladder } : {}), ...(extra.newSlots !== undefined ? { newSlots: extra.newSlots } : {}) },
    };
    await run.progress("publish", "done", 100, { note: o.outcome === "published" ? "Your change is ready" : "Nothing was changed" });
    debug.breakdown = meter.breakdown();
    debug.totalMs = deadline.elapsed();
    return { output: out, debug };
  };

  /* ------------------------------------------------------------ read */
  await run.progress("intake", "running", 5, { note: "Reading your change" });
  const tri = await triage(run, before, input.prompt, input.earlier ?? []);
  debug.triage = tri;
  areas = tri.areas;
  if (tri.refused) return done({ outcome: "refused", reason: "That change can't be made here, so your game is unchanged.", suggestions: [...SUGGEST.smaller] });
  if (!tri.supported) return done({ outcome: "unsupported", reason: tri.reason, suggestions: tri.suggestions });
  await run.progress("intake", "done", 10);

  /* --------------------------------------------- balance in code, then sections */
  const carried = carriedBias(input.bundle.balance, before);
  let spec = before;
  let bias = carried;
  if (tri.balance.length) {
    const b = applyBalanceOps(before, tri.balance);
    spec = b.spec;
    debug.balance.notes = b.notes;
    bias = combineBias(carried, biasFor(before, tri.balance));
  }
  debug.balance.bias = bias;
  const original = sectionsOf(before);
  let sections = spec === before ? structuredClone(original) : sectionsOf(spec);

  /* -------------------------------------------------- rewrite what is touched */
  const editAreas = tri.areas.filter((a) => a !== "balance");
  if (editAreas.length) {
    await run.progress("fill", "running", 15, { note: "Rewriting the parts you asked about" });
    const edit = await editSections(run, sections, { request: input.prompt, earlier: input.earlier ?? [], areas: editAreas, rename: tri.rename, spec });
    editCalls = edit.calls;
    debug.edit = { calls: edit.calls, failed: edit.failed, removed: edit.removed, renamed: edit.renamed, labels: edit.labels };
    if (edit.refused) return done({ outcome: "refused", reason: "That change can't be made here, so your game is unchanged.", suggestions: [...SUGGEST.smaller] });
    if (edit.calls > 0 && edit.failed === edit.calls) throw new PipelineError("We couldn't work on your change just now. Please try again in a moment.", true);
    sections = edit.sections;
    await run.progress("fill", "done", 40);
  }
  const biasChanged = JSON.stringify(bias) !== JSON.stringify(carried);
  if (JSON.stringify(sections) === JSON.stringify(original) && !biasChanged) {
    return done({ outcome: "unchanged", reason: "Your game already works that way, so nothing was changed.", suggestions: [...SUGGEST.unchanged] });
  }

  /* ------------------------------------------------------ compile and prove */
  let written: GameSpec;
  try {
    written = build(run, sections).spec;
  } catch (err) {
    run.log(`[revise] compile failed: ${String((err as Error).message).slice(0, 200)}`);
    return done({ outcome: "unproven", reason: "That change didn't fit together into a working game, so your game is unchanged.", suggestions: [...SUGGEST.smaller] });
  }
  await run.progress("verify", "running", 45, { note: "Playtesting the new version" });
  // Every line of the published game the request did not reach keeps its published wording (pin.ts).
  const pinned = pinText(before, sections, written);
  let rr: RepairResult;
  try {
    rr = await (deps.verify ?? verifyAndRepair)(run, pinned);
  } catch (err) {
    if (!(err instanceof PipelineError)) throw err;
    run.log(`[revise] verification failed: ${err.message}`);
    return done({ outcome: "unproven", reason: "We couldn't keep the game playable with that change, so your game is unchanged.", suggestions: [...SUGGEST.smaller] }, { ladder: "failed" });
  }
  debug.ladder = rr.ladder.path;

  /* ------------------------------------- content limits (mature games, M1) */
  // The mature notice of the published game first (a rebuild cannot know it), then the review and markMature,
  // which add the themes this request brought when the creator confirmed 18+.
  rr.spec = carryOver(before, rr.spec);
  const review = await contentReview(run, rr.spec, policy);
  rr.spec = markMature(review.spec, policy);

  /* -------------------------------------------- boss bias, confirmed by a playtest */
  let balance = rr.report.balance ?? {};
  if (Object.keys(bias).length) {
    const confirm = deps.confirm ?? confirmBalance;
    const lines: string[] = [];
    let b = bias;
    // Regional playthroughs are cheap: every bias is confirmed. An open world's story run is not: only a harder one is.
    const needs = !rr.spec.open || harderBias(b);
    for (let tries = 0; ; tries++) {
      const candidate = biasBalance(balance, b);
      if (!needs) {
        balance = candidate;
        break;
      }
      await run.progress("verify", "running", 85, { note: "Playtesting the new difficulty" });
      const c = await confirm(rr.spec, candidate);
      lines.push(`${JSON.stringify(b)}: ${c.won ? "won" : "not won"} (${c.note})`);
      if (c.won) {
        balance = candidate;
        break;
      }
      const softer = softenBias(b);
      if (tries >= 2 || JSON.stringify(softer) === JSON.stringify(b) || !Object.keys(softer).length) {
        run.notes.push("revision: the bot could not win with the boss bias; the fight keeps auto-balance's numbers");
        b = {};
        break;
      }
      b = softer;
    }
    bias = b;
    debug.balance.bias = b;
    debug.balance.confirm = lines;
  }

  /* ------------------------------------------------------------ never worse */
  const verdict = acceptRevision({ before, written, after: rr.spec, report: rr.report, ladder: rr.ladder, areas });
  if (!verdict.ok) return done({ outcome: "unproven", reason: verdict.reason, suggestions: verdict.suggestions, report: rr.report }, { ladder: rr.ladder.path });

  /* -------------------------------------------------------------------- art */
  await run.progress("assets", "running", 90, { note: "Finding art for anything new" });
  const art = await reviseAssets(run, input.bundle, rr.spec);
  await run.progress("assets", "done", 95);
  const after = parseSpec(art.spec);

  /* ---------------------------------------------------------- what changed */
  const changes = capLines([...diffSpecs(before, after), ...biasLines(after, bias, carried)]);
  if (!changes.length) return done({ outcome: "unchanged", reason: "Your game already works that way, so nothing was changed.", suggestions: [...SUGGEST.unchanged] }, { ladder: rr.ladder.path });
  for (const n of run.notes) rr.report.issues.push({ code: "pipeline.note", severity: "info", path: "", message: n });
  const bundle: GameBundle = { spec: after, assets: art.resolved, balance };
  return done({ outcome: "published", bundle, report: rr.report, changes }, { ladder: rr.ladder.path, newSlots: art.newSlots });
}

export async function runRevision(input: RevisionInput, host: PipelineHost): Promise<RevisionOutput> {
  return (await runRevisionDetailed(input, host)).output;
}
