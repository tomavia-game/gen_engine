import type { StageContext } from "../../pipeline";
import type { OpenNotes } from "../../open";
import { dyn, issue, worldFor } from "../shared";
import { asPlaytest, openIssues, openPlaytests, type OpenPlaytestReport } from "./playtest";
import { openHumanForStage, openHumanReport, type OpenHumanResult } from "./human";

export const OPEN_BUDGET_MS = 110_000;

const REPORTS = new WeakMap<StageContext, OpenPlaytestReport>();
const HUMANS = new WeakMap<StageContext, OpenHumanResult>();

export const openHumanOf = (ctx: StageContext) => HUMANS.get(ctx);

export const openReportOf = (ctx: StageContext) => REPORTS.get(ctx);

export function openPlaytestStage(ctx: StageContext): void {
  const d = dyn(ctx);
  const notes = ctx.static?.notes.get("open") as OpenNotes | undefined;
  const plan = notes?.plan;
  if (plan && !plan.won) {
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
  if (ctx.options.human?.off !== true && ctx.options.human?.open !== false) {
    const clockMs = ctx.options.human?.clockMs;
    const hardEnd = clockMs !== undefined ? (ctx.startedAt ?? d.t0) + clockMs : undefined;
    const h = openHumanForStage(ctx.spec, rep, (seed) => worldFor(ctx, seed), plan, { budgetMs: ctx.options.human?.budgetMs, seeds: ctx.options.human?.seeds, ...(hardEnd !== undefined ? { hardEnd } : {}) });
    ctx.report.issues.push(...h.issues);
    if (h.eased && Object.keys(h.eased).length) ctx.report.balance = { ...(ctx.report.balance ?? {}), ...h.eased };
    if (h.result) {
      HUMANS.set(ctx, h.result);
      if (Object.keys(h.result.steered).length) ctx.report.balance = { ...(ctx.report.balance ?? {}), ...h.result.steered };
      ctx.report.human ??= openHumanReport(h.result);
    }
  }
}
