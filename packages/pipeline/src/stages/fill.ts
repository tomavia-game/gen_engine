/**
 * Stage 4: parallel fill. Narrative and encounters (mid model) and tables
 * (small model) all work from the brief and the canonical skeleton digest.
 * Each is optional: a failure is logged and compile() falls back to code
 * defaults for that section.
 */
import type { GameSpec } from "@gen/spec";
import { encountersSchema, narrativeSchema, tablesSchema, type EncountersOut, type NarrativeOut, type TablesOut } from "../authoring/schemas";
import { encountersSystem, encountersUser, narrativeSystem, narrativeUser, tablesSystem, tablesUser } from "../prompts/stages";
import { digest, timed, type Run } from "./context";
import type { BriefOut } from "../authoring/schemas";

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

export async function stageFill(run: Run, brief: BriefOut, preview: GameSpec): Promise<Fill> {
  const b = JSON.stringify(brief);
  const dg = digest(preview);
  const view = run.axes.view;
  const timeout = run.deadline.callTimeout(70_000);
  const [narrative, encounters, tables] = await Promise.all([
    preview.npcs.length
      ? optional(run, "narrative", () =>
          run.models.json<NarrativeOut>({
            role: "mid", label: "narrative", system: narrativeSystem(view), user: narrativeUser(b, dg),
            schema: narrativeSchema().json, schemaName: "narrative", effort: "low", maxTokens: 20000, timeoutMs: timeout,
          }),
        )
      : Promise.resolve({ dialogues: [] }),
    optional(run, "encounters", () =>
      run.models.json<EncountersOut>({
        role: "mid", label: "encounters", system: encountersSystem(view), user: encountersUser(b, dg),
        schema: encountersSchema().json, schemaName: "encounters", effort: "low", maxTokens: 12000, timeoutMs: timeout,
      }),
    ),
    optional(run, "tables", () =>
      run.models.json<TablesOut>({
        role: "small", label: "tables", system: tablesSystem(view), user: tablesUser(b, dg),
        schema: tablesSchema().json, schemaName: "tables", effort: "low", maxTokens: 8000, timeoutMs: timeout,
      }),
    ),
  ]);
  return { narrative, encounters, tables };
}
