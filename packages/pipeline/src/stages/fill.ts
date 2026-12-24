/**
 * Stage 4: fill. Encounters (mid) and tables (small) need only the brief and
 * its id plan, so they start right after the brief and run alongside the
 * skeleton. Narrative (mid) needs the quests and objects, so it starts after
 * the skeleton with the canonical digest. Each is optional: a failure is
 * logged and compile() falls back to code defaults for that section.
 */
import type { GameSpec } from "@gen/spec";
import { encountersSchema, factsSchema, narrativeSchema, readingsSchema, tablesSchema, type BriefOut, type EncountersOut, type NarrativeOut, type TablesOut } from "../authoring/schemas";
import { encountersSystem, encountersUser, narrativeSystem, narrativeUser, rulesUser, skeletonSystem, tablesSystem, tablesUser } from "../prompts/stages";
import { skeletonSchema, type SkeletonOut } from "../authoring/schemas";
import { join, pick } from "../schema/builder";
import { readingsBlock, readingsWanted } from "./reading";
import { factsBlock } from "./teach";
import { digest, timed, type Run } from "./context";
import { playtestsAvailable } from "../adapters/verify";
import { characterBriefing, openingFacts } from "../text/briefing";
import { budgetOf } from "../util/budget";
import { storyForDialogue } from "../prompts/story";
import { elementsOn } from "../elements/switch";
import { encountersElements } from "../elements/prompt";
import { withReferenceBlock } from "../reference/block";
import { storedContext } from "../context/stored";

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
  // Gameplay elements (docs/ELEMENTS.md): a shortlist in the context part; nothing at all when off.
  const elements = elementsOn(run.host.env) ? encountersElements(run.axes, brief) : "";
  // Stored context (context/stored.ts: proven set-ups from close published games): after the elements; nothing when there is none.
  const context = withReferenceBlock(elements || undefined, storedContext(run, "encounters"));
  return {
    encounters: optional(run, "encounters", () =>
      run.models.json<EncountersOut>({
        role: "mid", label: "encounters", system: encountersSystem(view, open), ...(context ? { context } : {}), user: encountersUser(b, plan),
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
  if (run.open) return openNarrative(run, brief, preview);
  return optional(run, "narrative", () =>
    run.models.json<NarrativeOut>({
      role: "mid", label: "narrative", system: narrativeSystem(run.axes.view, !!run.open), user: narrativeUser(JSON.stringify(brief), digest(preview), characterBriefing(preview)),
      schema: narrativeSchema().json, schemaName: "narrative", effort: "low", maxTokens: 20000, timeoutMs: Math.min(fillTimeout(run), NARRATIVE_CAP_MS * run.deadline.callScale),
    }),
  );
}

/** Characters per narrative call in an open world: more than this and the cast is split over two calls in parallel. */
export const NARRATIVE_GROUP = 6;

/**
 * Open worlds: deeper conversations and barks for a cast of up to sixteen, written from
 * the story bible. A cast over NARRATIVE_GROUP is split in two halves written in parallel,
 * the givers and the rival (whose conversations carry the story) first. Each call's
 * answer is kept only for its own characters. A failed call leaves its characters to
 * compile's one-line greeting; null only when every call failed.
 */
async function openNarrative(run: Run, brief: BriefOut, preview: GameSpec): Promise<NarrativeOut | null> {
  const givers = new Set(preview.quests.flatMap((q) => (q.mission?.giver ? [q.mission.giver] : [])));
  const rival = preview.open?.story?.rival ?? "";
  const first = preview.npcs.filter((n) => givers.has(n.id) || n.id === rival);
  const rest = preview.npcs.filter((n) => !first.includes(n));
  // Halves of the cast in story order (givers and the rival first): in a real run every named character can be a giver.
  const ordered = [...first, ...rest];
  const half = Math.ceil(ordered.length / 2);
  const groups = ordered.length <= NARRATIVE_GROUP ? [ordered] : [ordered.slice(0, half), ordered.slice(half)];
  const briefing = characterBriefing(preview).split("\n");
  const story = storyForDialogue(run.story);
  const results = await Promise.all(groups.map((g, i) => {
    const ids = new Set(g.map((n) => n.id));
    const mine = briefing.filter((l) => g.some((n) => l.includes(`(${n.id})`))).join("\n");
    const only = groups.length > 1 ? `Write dialogues and barks only for these characters (others are written by another designer): ${g.map((n) => `${n.name} (${n.id})`).join(", ")}.` : "";
    const label = i === 0 ? "narrative" : "narrative_cast";
    return optional(run, label, () =>
      run.models.json<NarrativeOut>({
        role: "mid", label, system: narrativeSystem(run.axes.view, true), user: [narrativeUser(JSON.stringify(brief), digest(preview), mine), story, only].filter(Boolean).join("\n\n"),
        schema: narrativeSchema(true).json, schemaName: "narrative", effort: "low", maxTokens: 24000, timeoutMs: Math.min(fillTimeout(run), budgetOf(run).narrativeMs * run.deadline.callScale),
      }),
    ).then((out) => (out && groups.length > 1 ? keepOwn(out, ids) : out));
  }));
  const ok = results.filter((r): r is NarrativeOut => !!r);
  if (!ok.length) return null;
  return { dialogues: ok.flatMap((r) => r.dialogues ?? []), barks: ok.flatMap((r) => r.barks ?? []) };
}

/** A narrative answer restricted to the characters a call was given (by dialogue owner and bark speaker). */
function keepOwn(out: NarrativeOut, ids: Set<string>): NarrativeOut {
  const owner = (d: NarrativeOut["dialogues"][number]) => d.npc || d.nodes?.find((n) => ids.has(n.who))?.who || "";
  return { dialogues: (out.dialogues ?? []).filter((d) => ids.has(owner(d))), barks: (out.barks ?? []).filter((b) => ids.has(b.npc)) };
}

/**
 * Rules, written once every id exists (alongside the narrative). Shares the
 * skeleton's cached system prompt. Null on failure: the game ships without
 * custom rules rather than failing.
 */
export async function stageRules(run: Run, brief: BriefOut, preview: GameSpec): Promise<Pick<SkeletonOut, "rules" | "facts" | "readings"> | null> {
  const subject = run.axes.facts;
  const reads = run.axes.reads ? readingsWanted(preview, run.axes.reads) : [];
  const user = [rulesUser(JSON.stringify(brief), digest(preview)), subject ? factsBlock(subject, run.prompt, preview.regions) : "", reads.length ? readingsBlock(run.axes.reads!, run.prompt, reads) : ""].filter(Boolean).join("\n\n");
  const extra = [...(subject ? [factsSchema().json] : []), ...(reads.length ? [readingsSchema().json] : [])];
  const schema = extra.reduce((s, x) => join(s, x), pick(skeletonSchema(run.axes.view, !!run.open).json, ["rules"]));
  return optional(run, "rules", () =>
    run.models.json<Pick<SkeletonOut, "rules" | "facts" | "readings">>({
      role: "mid", label: "rules", system: skeletonSystem(run.axes.view, !!run.open), user,
      schema, schemaName: "rules", effort: "low", maxTokens: 10000, timeoutMs: fillTimeout(run),
    }),
  );
}
