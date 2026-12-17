/**
 * Deciding, on a slow text model, what fits before the expensive part starts (docs/PIPELINE.md,
 * "Provider specifics"). The worker Lambda stops a job at 900 s whatever it is doing, so a job that
 * cannot finish there should not start: an open world that would need longer is made as a regional
 * game (the same honest way PIPELINE_OPEN_WORLD=0 does), and a job that would not finish even as a
 * regional game fails at once with a plain message instead of at the wall.
 *
 * Only runs whose text roles are on a provider that measures its pace (SubQ) read any of this.
 */
import { PipelineError } from "../errors";
import type { Pace } from "../providers/pace";
import { SUBQ_STAGE_TOKENS } from "../providers/subq";
import type { Models } from "../providers/types";
import { S } from "../schema/builder";

/** The worker Lambda's hard limit (infra/). PIPELINE_WALL_MS overrides it; it is read on SubQ runs only. */
export const DEFAULT_WALL_MS = 900_000;

export function wallMs(env: Record<string, string | undefined>): number {
  const v = Number(env.PIPELINE_WALL_MS);
  return v >= 60_000 ? v : DEFAULT_WALL_MS;
}

export type PlanKind = "open" | "regional";

/**
 * The model calls on each kind's critical path (the slowest of each parallel group), and the seconds of
 * everything else (compile, verification and the ladder's first runs, art, the content review). With
 * SUBQ_STAGE_TOKENS this projects 330 s for a regional game and 620 s for an open world at the tuned
 * 140 tokens a second, against 210 to 310 s and 630 to 770 s measured on 2026-12-03.
 */
export const CRITICAL_PATH: Record<PlanKind, { stages: string[]; fixedS: number }> = {
  regional: { stages: ["brief", "skeleton", "narrative", "text_repair"], fixedS: 60 },
  open: { stages: ["brief", "story", "missions_act", "narrative", "text_repair"], fixedS: 200 },
};

/** Kept free before the wall: the ladder's grace past the deadline and the late review land here. */
export const WALL_MARGIN_MS = 60_000;

/** Seconds the rest of a kind of game needs at `tokS`, without the stages already `done`. */
export function projectSeconds(kind: PlanKind, tokS: number, done: readonly string[] = []): number {
  const path = CRITICAL_PATH[kind];
  const tokens = path.stages.filter((s) => !done.includes(s)).reduce((a, s) => a + (SUBQ_STAGE_TOKENS[s] ?? 0), 0);
  return tokens / Math.max(1, tokS) + path.fixedS;
}

export interface PaceDecision {
  /** What to make: as asked, the regional game in place of an open world, or nothing (fail now). */
  plan: PlanKind | "fail";
  tokS: number;
  /** Seconds each kind would need from now, at that pace. */
  openS: number;
  regionalS: number;
  /** Seconds left before the wall less its margin. */
  leftS: number;
}

/**
 * What to make, from what the creator asked for, the pace and the time already spent. With nothing
 * measured the job makes what was asked: the first measured call corrects the caps and the deadline,
 * and `checkAfterBrief` still stops a regional game that cannot fit.
 */
export function decide(asked: PlanKind, pace: Pace, elapsedMs: number, wall: number, done: readonly string[] = []): PaceDecision {
  const tokS = pace.tokS();
  const openS = projectSeconds("open", tokS, done);
  const regionalS = projectSeconds("regional", tokS, done);
  const leftS = (wall - WALL_MARGIN_MS - elapsedMs) / 1000;
  const base = { tokS, openS, regionalS, leftS };
  if (!pace.known()) return { plan: asked, ...base };
  if (asked === "open" && openS <= leftS) return { plan: "open", ...base };
  if (regionalS <= leftS) return { plan: "regional", ...base };
  return { plan: "fail", ...base };
}

/** The log line of the decision: the pace, the stretch, the open calls and the plan. No prompt text, no keys. */
export function paceLine(d: PaceDecision, pace: Pace, open: number, asked: PlanKind, measured: boolean): string {
  const why =
    d.plan === "regional" && asked === "open" ? ` (open world would need ~${Math.round(d.openS)} s, ${Math.round(d.leftS)} s left)` : d.plan === "fail" ? ` (a regional game would need ~${Math.round(d.regionalS)} s, ${Math.round(d.leftS)} s left)` : "";
  return `[models] subq pace=${Math.round(d.tokS)} tok/s${measured ? "" : " (assumed)"} scale=${pace.stretch().toFixed(1)} open=${open} plan=${d.plan}${why}`;
}

/** What the creator is told when the open world is made as a regional game. */
export const SLOW_OPEN_PROGRESS = "The writing model is slow right now, so this will be a smaller game with regions instead of one open world";
export const SLOW_OPEN_CHANGE = "Made as a smaller game with regions instead of one open world: the writing model was too slow today to finish an open world in time.";
/** What the creator is told when nothing can be finished in time. */
export const SLOW_FAIL = "The writing model is running too slowly right now to finish a game in time, so we stopped before spending more. Please try again later, or switch off SubQ Savant to use the usual models.";
/** The code of that stop on the error (`detail.code`): the server tells the creator the sentence itself instead of its generic one (issue #267). */
export const SLOW_FAIL_CODE = "pace.slow_model";
/** The stop as an error: the sentence is the message and the reason, so a script and the creator read the same words. */
export function slowFail(): PipelineError {
  const e = new PipelineError(SLOW_FAIL);
  e.detail = { code: SLOW_FAIL_CODE, reason: SLOW_FAIL };
  return e;
}

const paceCheckSchema = S.obj({ places: S.arr(S.str("A place name, a colon, then six words about it.")) });

/**
 * One small call that measures the pace before an open world is planned, when intake left nothing
 * measured (its call is capped inside the API's 30 s request, so on a slow day it times out while still
 * thinking). It asks for a list of about 1,500 output tokens with thinking, which the router records into
 * the pace; a failure or timeout records a bound or nothing, and the run goes on either way.
 */
export async function measurePace(models: Models, timeoutMs = 90_000): Promise<void> {
  try {
    await models.json({
      role: "small", label: "pace_check", system: "You write short lists for a game designer. Reply with JSON only.",
      user: "List 40 varied place names for a game world. After each name write a colon and six plain words about the place.",
      schema: paceCheckSchema.json, schemaName: "pace_check", effort: "low", maxTokens: 3000, timeoutMs, noRetry: true,
    });
  } catch {
    // Measured or bounded by the router either way; nothing to do here.
  }
}
