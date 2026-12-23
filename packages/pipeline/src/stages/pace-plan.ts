import { PipelineError } from "../errors";
import type { Pace } from "../providers/pace";
import { SUBQ_STAGE_TOKENS } from "../providers/subq";
import type { Models } from "../providers/types";
import { S } from "../schema/builder";

export const DEFAULT_WALL_MS = 900_000;

export function wallMs(env: Record<string, string | undefined>): number {
  const v = Number(env.PIPELINE_WALL_MS);
  return v >= 60_000 ? v : DEFAULT_WALL_MS;
}

export type PlanKind = "open" | "regional";

export const CRITICAL_PATH: Record<PlanKind, { stages: string[]; fixedS: number }> = {
  regional: { stages: ["brief", "skeleton", "narrative", "text_repair"], fixedS: 60 },
  open: { stages: ["brief", "story", "missions_act", "narrative", "text_repair"], fixedS: 200 },
};

export const WALL_MARGIN_MS = 60_000;

export function projectSeconds(kind: PlanKind, tokS: number, done: readonly string[] = []): number {
  const path = CRITICAL_PATH[kind];
  const tokens = path.stages.filter((s) => !done.includes(s)).reduce((a, s) => a + (SUBQ_STAGE_TOKENS[s] ?? 0), 0);
  return tokens / Math.max(1, tokS) + path.fixedS;
}

export interface PaceDecision {
  plan: PlanKind | "fail";
  tokS: number;
  openS: number;
  regionalS: number;
  leftS: number;
}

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

export function paceLine(d: PaceDecision, pace: Pace, open: number, asked: PlanKind, measured: boolean): string {
  const why =
    d.plan === "regional" && asked === "open" ? ` (open world would need ~${Math.round(d.openS)} s, ${Math.round(d.leftS)} s left)` : d.plan === "fail" ? ` (a regional game would need ~${Math.round(d.regionalS)} s, ${Math.round(d.leftS)} s left)` : "";
  return `[models] subq pace=${Math.round(d.tokS)} tok/s${measured ? "" : " (assumed)"} scale=${pace.stretch().toFixed(1)} open=${open} plan=${d.plan}${why}`;
}

export const SLOW_OPEN_PROGRESS = "The writing model is slow right now, so this will be a smaller game with regions instead of one open world";
export const SLOW_OPEN_CHANGE = "Made as a smaller game with regions instead of one open world: the writing model was too slow today to finish an open world in time.";
export const SLOW_FAIL = "The writing model is running too slowly right now to finish a game in time, so we stopped before spending more. Please try again later, or switch off SubQ Savant to use the usual models.";
export const SLOW_FAIL_CODE = "pace.slow_model";
export function slowFail(): PipelineError {
  const e = new PipelineError(SLOW_FAIL);
  e.detail = { code: SLOW_FAIL_CODE, reason: SLOW_FAIL };
  return e;
}

const paceCheckSchema = S.obj({ places: S.arr(S.str("A place name, a colon, then six words about it.")) });

export async function measurePace(models: Models, timeoutMs = 90_000): Promise<void> {
  try {
    await models.json({
      role: "small", label: "pace_check", system: "You write short lists for a game designer. Reply with JSON only.",
      user: "List 40 varied place names for a game world. After each name write a colon and six plain words about the place.",
      schema: paceCheckSchema.json, schemaName: "pace_check", effort: "low", maxTokens: 3000, timeoutMs, noRetry: true,
    });
  } catch {
  }
}
