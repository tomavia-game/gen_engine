/**
 * The open-world branch of the "playtest" stage (called from dynamic/playtest.ts for
 * games with `spec.open`). It replaces the regional full playthrough with the
 * per-mission runs and the survival ladder (playtest.ts), pushes one PlaytestResult
 * row per mission run and issues repair can act on. It sets no main playthrough, so
 * the inject and balance stages, which start from one, skip open worlds.
 */
import type { StageContext } from "../../pipeline";
import type { OpenNotes } from "../../open";
import { dyn, issue, worldFor } from "../shared";
import { asPlaytest, openIssues, openPlaytests, type OpenPlaytestReport } from "./playtest";
import { openHumanForStage, openHumanReport, type OpenHumanResult } from "./human";

/**
 * Wall-clock budget for all open-world runs of one verify call (ms). Runs here are
 * sequential, so this is what one worker affords. Generated open worlds have nine or
 * ten story missions, a finale and four to six side missions and activities (the
 * pipeline's six-minute budget, docs/PIPELINE.md). Story missions and the finale run
 * first; side missions and activities only while time is left; the rest are reported
 * as static-only.
 */
export const OPEN_BUDGET_MS = 110_000;

const REPORTS = new WeakMap<StageContext, OpenPlaytestReport>();
const HUMANS = new WeakMap<StageContext, OpenHumanResult>();

/** The open-world human pass of a verify run (tests and tables), when it ran. */
export const openHumanOf = (ctx: StageContext) => HUMANS.get(ctx);

/** The open playtest report of a verify run (CLI and tests). */
export const openReportOf = (ctx: StageContext) => REPORTS.get(ctx);

export function openPlaytestStage(ctx: StageContext): void {
  const d = dyn(ctx);
  const notes = ctx.static?.notes.get("open") as OpenNotes | undefined;
  const plan = notes?.plan;
  if (plan && !plan.won) {
    // The static solver found no winning path: its errors already say why; nothing to inject.
    ctx.report.issues.push(issue("playtest.open_static_only", "", "No open-world playtests ran: the progression solver found no winning path to plan them from."));
    return;
  }
  const seeds = ctx.options.seeds?.length ? ctx.options.seeds : [ctx.spec.meta.seed];
  const budgetMs = Math.max(5_000, OPEN_BUDGET_MS - (performance.now() - d.t0));
  const rep = openPlaytests(ctx.spec, (seed) => worldFor(ctx, seed), { seeds, plan, budgetMs, finaleFromHome: !!ctx.options.finaleFromHome });
  REPORTS.set(ctx, rep);
  if (Object.keys(rep.balance).length) {
    ctx.report.balance = { ...(ctx.report.balance ?? {}), ...rep.balance };
    ctx.report.issues.push(issue("balance.applied", "", `Auto-balance multipliers (open-world bosses): ${Object.entries(rep.balance).map(([k, v]) => `${k} x${v}`).join(", ")}.`));
  }
  for (const r of rep.runs) ctx.report.playtests.push(asPlaytest(r));
  ctx.report.issues.push(...openIssues(ctx.spec, rep));
  // Stream G: the difficulty's profile, once the mid bot has proved the missions (open/human.ts).
  // On unless switched off (HumanOptions.open: false, or the whole stage with human.off).
  if (ctx.options.human?.off !== true && ctx.options.human?.open !== false) {
    // The job's clock (HumanOptions.clockMs, from the verify run's start), as the regional human stage takes it: the
    // pass stops there rather than at its own outer limit (HUMAN_OPEN.budgetMs x abortFactor).
    const clockMs = ctx.options.human?.clockMs;
    const hardEnd = clockMs !== undefined ? (ctx.startedAt ?? d.t0) + clockMs : undefined;
    const h = openHumanForStage(ctx.spec, rep, (seed) => worldFor(ctx, seed), plan, { budgetMs: ctx.options.human?.budgetMs, seeds: ctx.options.human?.seeds, ...(hardEnd !== undefined ? { hardEnd } : {}) });
    ctx.report.issues.push(...h.issues);
    if (h.eased && Object.keys(h.eased).length) ctx.report.balance = { ...(ctx.report.balance ?? {}), ...h.eased };
    if (h.result) {
      HUMANS.set(ctx, h.result);
      if (Object.keys(h.result.steered).length) ctx.report.balance = { ...(ctx.report.balance ?? {}), ...h.result.steered };
      // The regional human stage owns the HumanReport; an open world gets its own here when nothing made one.
      ctx.report.human ??= openHumanReport(h.result);
    }
  }
}
