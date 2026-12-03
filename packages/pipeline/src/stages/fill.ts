/**
 * Stage 4: fill. Encounters (mid) and tables (small) need only the brief and
 * its id plan, so they start right after the brief and run alongside the
 * skeleton. Narrative (mid) needs the quests and objects, so it starts after
 * the skeleton with the canonical digest. Each is optional: a failure is
 * logged and compile() falls back to code defaults for that section.
 */
import type { GameSpec } from "@gen/spec";
import { encountersSchema, narrativeSchema, tablesSchema, type BriefOut, type EncountersOut, type NarrativeOut, type TablesOut } from "../authoring/schemas";
import { encountersSystem, encountersUser, narrativeSystem, narrativeUser, rulesUser, skeletonSystem, tablesSystem, tablesUser } from "../prompts/stages";
import { skeletonSchema, type SkeletonOut } from "../authoring/schemas";
import { pick } from "../schema/builder";
import { digest, timed, type Run } from "./context";
import { playtestsAvailable } from "../adapters/verify";
import { characterBriefing, openingFacts } from "../text/briefing";
import { budgetOf } from "../util/budget";

export interface Fill {
  narrative: NarrativeOut | null;
  encounters: EncountersOut | null;
  tables: TablesOut | null;
}

async function optional<T>(run: Run, label: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await timed(run, label, fn);
  } catch (err) {
    run.log(`[${label}] failed: ${String((err as Error).message).slice(0, 200)}`);
    run.notes.push(`${label} stage failed; code defaults used`);
    return null;
  }
}

/**
 * Whatever time is left after keeping enough for verify and asset resolution:
 * about 20 s once playtests are registered in @gen/verify, 10 s for static checks only.
 */
const fillTimeout = (run: Run) => {
  const b = budgetOf(run);
  // Open worlds keep their verification reserve: every story mission is played before the game ships.
  const reserve = run.open ? b.verifyReserveMs : playtestsAvailable() ? 20_000 : 10_000;
  return Math.min(run.deadline.callTimeout(b.fillMs), Math.max(8_000, run.deadline.remaining() - reserve));
};

export function startEarlyFill(run: Run, brief: BriefOut, plan: string): { encounters: Promise<EncountersOut | null> } {
  const b = JSON.stringify(brief);
  const view = run.axes.view;
  const open = !!run.open;
  return {
    encounters: optional(run, "encounters", () =>
      run.models.json<EncountersOut>({
        role: "mid", label: "encounters", system: encountersSystem(view, open), user: encountersUser(b, plan),
        schema: encountersSchema(open).json, schemaName: "encounters", effort: "low", maxTokens: 12000, timeoutMs: fillTimeout(run),
      }),
    ),
  };
}

/**
 * Tables (goal, intro, item text, endings, look) run after the skeleton,
 * alongside the narrative, so the goal and the first step can name the real
 * quest targets. The small model finishes well before the narrative, so this
 * adds nothing to the critical path.
 */
export async function stageTables(run: Run, brief: BriefOut, preview: GameSpec): Promise<TablesOut | null> {
  return optional(run, "tables", () =>
    run.models.json<TablesOut>({
      role: "small", label: "tables", system: tablesSystem(run.axes.view, !!run.open), user: tablesUser(JSON.stringify(brief), digest(preview), openingFacts(preview)),
      schema: tablesSchema().json, schemaName: "tables", effort: "low", maxTokens: 8000, timeoutMs: fillTimeout(run),
    }),
  );
}

/**
 * The narrative normally takes 15 to 40 s. A call that hangs is cut here, not at the
 * fill timeout, so the model layer's single retry still fits before the deadline: the
 * fallback for a failed narrative is one template line per character, which is the
 * weakest text a game can ship with.
 */
export const NARRATIVE_CAP_MS = 50_000;

export async function stageNarrative(run: Run, brief: BriefOut, preview: GameSpec): Promise<NarrativeOut | null> {
  if (!preview.npcs.length) return { dialogues: [] };
  return optional(run, "narrative", () =>
    run.models.json<NarrativeOut>({
      role: "mid", label: "narrative", system: narrativeSystem(run.axes.view, !!run.open), user: narrativeUser(JSON.stringify(brief), digest(preview), characterBriefing(preview)),
      schema: narrativeSchema().json, schemaName: "narrative", effort: "low", maxTokens: 20000, timeoutMs: Math.min(fillTimeout(run), run.open ? budgetOf(run).narrativeMs : NARRATIVE_CAP_MS),
    }),
  );
}

/**
 * Rules, written once every id exists (alongside the narrative). Shares the
 * skeleton's cached system prompt. Null on failure: the game ships without
 * custom rules rather than failing.
 */
export async function stageRules(run: Run, brief: BriefOut, preview: GameSpec): Promise<SkeletonOut["rules"] | null> {
  const out = await optional(run, "rules", () =>
    run.models.json<Pick<SkeletonOut, "rules">>({
      role: "mid", label: "rules", system: skeletonSystem(run.axes.view, !!run.open), user: rulesUser(JSON.stringify(brief), digest(preview)),
      schema: pick(skeletonSchema(run.axes.view, !!run.open).json, ["rules"]), schemaName: "rules", effort: "low", maxTokens: 10000, timeoutMs: fillTimeout(run),
    }),
  );
  return out?.rules ?? null;
}
