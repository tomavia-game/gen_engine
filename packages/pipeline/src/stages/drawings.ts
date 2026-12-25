import { DRAWN_FAMILIES, artFamilyOf, type ArtFamily, type ArtSpec, type Drawing, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { issuesOf, settleDrawing } from "../drawings/check";
import { drawingsSchema, type DrawingOut, type DrawingsOut } from "../drawings/schema";
import { drawingRefs, drawingSubjects, twiceSeen, type Subject } from "../drawings/subjects";
import { drawingsSystem, drawingsUser } from "../prompts/drawings";
import { DRAWING_ALTERNATE } from "../providers/router";
import { RefusalError } from "../util/retry";
import { timed, type Run } from "./context";

const PER_CALL = 2;
const CALL_MS = 110_000;
const LEAST_MS = 45_000;
const PERSON_TILES = 2.1;

export const familyDrawn = (f: string | undefined): boolean => DRAWN_FAMILIES.includes(f as ArtFamily);

export interface DrawingWork {
  asked: string[];
  drawn: Record<string, Drawing>;
}

export async function stageDrawings(run: Run, spec: GameSpec): Promise<DrawingWork> {
  const family = artFamilyOf(spec);
  if (!familyDrawn(family) || run.host.env.PIPELINE_DRAWINGS === "0") return { asked: [], drawn: {} };
  const cast = drawingSubjects(spec);
  const batches: Subject[][] = [];
  for (let i = 0; i < cast.length; i += PER_CALL) batches.push(cast.slice(i, i + PER_CALL));
  const drawn: Record<string, Drawing> = {};
  const failed = (await Promise.all(batches.map((b, i) => batch(run, spec, family, b, cast, `drawings_${i + 1}`, drawn)))).reduce((a, x) => a + x, 0);
  run.notes.push(`drawings: ${Object.keys(drawn).length} of ${cast.length} drawn by a model${failed ? `, ${failed} left to the engine's own drawing` : ""}`);
  return { asked: cast.map((s) => s.ref), drawn };
}

async function batch(run: Run, spec: GameSpec, family: ArtFamily, subjects: Subject[], cast: Subject[], label: string, drawn: Record<string, Drawing>): Promise<number> {
  const art: ArtSpec = spec.look.art ?? { family };
  let left = subjects;
  let problems: string | undefined;
  for (let round = 0; round < 2 && left.length; round++) {
    if (!run.deadline.has(LEAST_MS)) break;
    let out: DrawingsOut;
    try {
      out = await timed(run, label, () => run.models.json<DrawingsOut>({
        role: "mid", label: round ? `${label}_again` : label, system: drawingsSystem(family), user: drawingsUser(spec, art, left, cast, problems),
        schema: drawingsSchema(left.map((s) => s.ref)).json, schemaName: "drawings", effort: "low", maxTokens: 16000,
        timeoutMs: run.deadline.callTimeout(CALL_MS), alternate: DRAWING_ALTERNATE,
      }));
    } catch (err) {
      run.log(`[${label}] ${err instanceof RefusalError ? "declined" : "failed"}: ${String((err as Error).message).slice(0, 160)}`);
      break;
    }
    const wrong: string[] = [];
    left = left.filter((s) => {
      const raw = (out.drawings ?? []).find((d) => d.ref === s.ref) as DrawingOut | undefined;
      const d = raw ? settleDrawing(raw) : null;
      const issues = raw ? issuesOf(raw, d, art.ground) : ["it was not drawn"];
      if (!issues.length && d) {
        drawn[s.ref] = d;
        return false;
      }
      wrong.push(`- ${s.ref}: ${issues.join("; ")}`);
      return true;
    });
    if (left.length) problems = `Your last drawings had these faults. Draw these again whole:\n${wrong.join("\n")}`;
  }
  return left.length;
}

export function withDrawings(resolved: ResolvedAssets, spec: GameSpec, work: DrawingWork): ResolvedAssets {
  const live = drawingRefs(spec);
  const kept = Object.fromEntries(Object.entries(work.drawn).filter(([ref]) => live.has(ref)).sort(([a], [b]) => (a < b ? -1 : 1)));
  for (const [npc, boss] of twiceSeen(spec)) if (kept[boss]) kept[npc] = { ...kept[boss]!, tiles: PERSON_TILES };
  return Object.keys(kept).length ? { ...resolved, drawings: kept } : resolved;
}
