/**
 * verify: a pipeline of named stages over one spec.
 *
 * Static stages (code-first fixes and static checks, then the checklist) are
 * defined here. Dynamic stages (headless playtests, state injection,
 * auto-balance) live in ./dynamic.ts and are appended after the static ones;
 * they read and may replace `ctx.spec`, and fill `ctx.report.playtests` and
 * `ctx.report.balance`.
 */
import type { GameSpec, Issue, Verify, VerifyOptions, VerifyReport } from "@gen/spec";
import type { Ctx, StaticOptions } from "./context";
import { runStatic } from "./static";
import { evaluateChecklist } from "./checklist";
import { DYNAMIC_STAGES } from "./dynamic";
import { finishKeep } from "./dynamic/keep";
import { worldFor } from "./dynamic/shared";
import { outrankSolver } from "./outrank";
import { playtestCrashes, stageCrash } from "./crash";

export interface StageContext {
  /** The spec as given to verify. Never mutated. */
  readonly input: GameSpec;
  /** The current spec. Stages that fix or rebalance replace it. */
  spec: GameSpec;
  readonly options: VerifyOptions;
  readonly report: VerifyReport;
  /** The static run: its notes hold the progression model and search result ("progress"). */
  static?: Ctx;
  /** Names of the stages that have run, in order. */
  readonly ran: string[];
  /** performance.now() when this verification started: a caller's clock (HumanOptions.clockMs) counts from here. */
  readonly startedAt?: number;
}

export interface VerifyStage {
  name: string;
  /** Dynamic stages are skipped when options.staticOnly is set. */
  kind: "static" | "dynamic";
  /** Extra skip rule, e.g. balance honours options.noBalance. */
  skip?(ctx: StageContext): boolean;
  run(ctx: StageContext): void | Promise<void>;
}

export const hasErrors = (issues: readonly Issue[]) => issues.some((i) => i.severity === "error" && !i.fixed);

export function staticStage(options: StaticOptions = {}): VerifyStage {
  return {
    name: "static",
    kind: "static",
    run(ctx) {
      const s = runStatic(ctx.spec, options);
      ctx.static = s;
      ctx.spec = s.spec;
      ctx.report.issues.push(...s.issues);
    },
  };
}

export const checklistStage: VerifyStage = {
  name: "checklist",
  kind: "static",
  run(ctx) {
    ctx.report.checklist = evaluateChecklist(ctx.spec);
  },
};

export interface CreateVerifyOptions {
  /** Options for the static stage (protected-names finder, search cap). */
  static?: StaticOptions;
  /** Replace the stage list entirely (tests, custom pipelines). */
  stages?: VerifyStage[];
}

/** The default stage list: static, checklist, then every registered dynamic stage. */
export function defaultStages(options: StaticOptions = {}): VerifyStage[] {
  return [staticStage(options), checklistStage, ...DYNAMIC_STAGES];
}

export function createVerify(opts: CreateVerifyOptions = {}): Verify {
  return async (spec, options = {}) => {
    const t0 = performance.now();
    const report: VerifyReport = { ok: false, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 };
    const ctx: StageContext = { input: spec, spec, options, report, ran: [], startedAt: t0 };
    const stages = opts.stages ?? defaultStages(opts.static);
    for (const stage of stages) {
      if (stage.kind === "dynamic" && options.staticOnly) continue;
      if (stage.skip?.(ctx)) continue;
      try {
        await stage.run(ctx);
        ctx.ran.push(stage.name);
        // Conditions the caller says the stored game already had are carried as warnings (VerifyOptions.known).
        if (options.known?.length) {
          const known = new Set(options.known);
          for (const i of report.issues) {
            if (i.severity !== "error" || !known.has(`${i.code}|${i.path}`)) continue;
            i.severity = "warn";
            i.hint = `${i.hint ? `${i.hint} ` : ""}The published game already had this; it is listed, not repaired.`;
          }
        }
      } catch (err) {
        report.issues.push({
          code: "verify.stage_failed", severity: "error", path: "",
          message: `Verification stage ${stage.name} threw: ${err instanceof Error ? err.message : String(err)}.`,
          hint: "This is an engine bug, not a spec problem; report it.",
        });
        (report.crashes ??= []).push(stageCrash(stage.name, err));
      }
    }
    const crashed = playtestCrashes(report.playtests);
    if (crashed.length) report.crashes = [...crashed, ...(report.crashes ?? [])];
    const dynamicRan = report.playtests.length > 0 || ctx.ran.includes("playtest");
    if (!dynamicRan) {
      report.issues.push({
        code: "verify.playtests_skipped", severity: "info", path: "",
        message: "No playtest stage ran, so ok reflects static checks only.",
      });
    }
    // Every whole run won where the solver says it cannot be: the sim outranks the solver (outrank.ts).
    if (dynamicRan) outrankSolver(ctx.spec, report, (seed) => worldFor(ctx, seed));
    // The bot won a game the solver calls unwinnable: one of the two models is wrong. Counted on its own
    // (a note, not a verdict), so such disagreements can be found and fixed where they are.
    const unreachable = report.issues.find((i) => i.code === "win.unreachable" && !i.fixed);
    const botWon = report.playtests.find((p) => p.outcome === "won");
    if (unreachable && botWon) {
      report.issues.push({
        code: "verify.solver_disagrees", severity: "info", path: "win",
        message: `The ${botWon.skill}-skill bot won (seed ${botWon.seed}) a game the progression solver calls unwinnable: ${unreachable.message}`,
        hint: "Check which model is wrong: the solver's order of events or the sim's.",
      });
    }
    // A revision that keeps a stored balance says, per key, what was kept and what was tuned again and why.
    if (options.keep && dynamicRan) finishKeep(ctx, report);
    // Contract: ok needs no errors and a winning playtest. Until playtests exist (or when skipped), static issues decide.
    report.ok = !hasErrors(report.issues) && (report.playtests.length === 0 || report.playtests.some((p) => p.outcome === "won"));
    report.ms = performance.now() - t0;
    return { spec: ctx.spec, report };
  };
}

export const verify: Verify = createVerify();
