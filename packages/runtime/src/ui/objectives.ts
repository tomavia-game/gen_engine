/**
 * What the player should be doing, derived from the spec and state. Pure helpers
 * shared by the tracker, the waypoint, the briefing, the help panel and the pause
 * menu, so every surface says the same thing.
 */
import type { GameSpec, ObjectiveTarget, QuestView, SimState } from "@gen/spec";

/** The game's goal in one sentence: the written goal, else the synopsis, else the tagline. */
export function goalText(spec: GameSpec): string {
  return (spec.text.goal || "").trim() || (spec.meta.synopsis || "").trim() || (spec.meta.tagline || "").trim();
}

const sameWords = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const STOP = new Set(["the", "and", "then", "than", "with", "from", "into", "onto", "for", "you", "your", "our", "its", "his", "her", "their", "this", "that", "back", "all"]);
/** The words that carry meaning: no short words, no glue words. */
const contentWords = (t: string) => new Set(sameWords(t).split(" ").filter((w) => w.length > 2 && !STOP.has(w)));

/** True when `line` says most of what the goal says: at least 70% of the goal's content words. */
function restatesGoal(goal: Set<string>, line: string): boolean {
  if (goal.size < 3) return false;
  let shared = 0;
  for (const w of contentWords(line)) if (goal.has(w)) shared++;
  return shared >= 0.7 * goal.size;
}

/**
 * #30: the lines the intro pager pages through: the spec's intro without blank lines, repeats,
 * or the goal sentence the title screen and the goal card already show (said again in other
 * words counts: a line that carries most of the goal's words is the goal).
 */
export function introLines(spec: GameSpec): string[] {
  const goalLine = goalText(spec);
  const goal = sameWords(goalLine);
  const goalWords = contentWords(goalLine);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of spec.text.intro) {
    const k = sameWords(line);
    if (!k || k === goal || seen.has(k) || restatesGoal(goalWords, line)) continue;
    seen.add(k);
    out.push(line.trim());
  }
  return out;
}

/** The line a quest shows: the engine's instruction, or the stage title when there is none. */
export function questLine(q: QuestView): string {
  return (q.instruction || "").trim() || q.text;
}

/** Active quests, main first, then side quests that changed most recently. */
export function activeQuests(quests: readonly QuestView[], flash: Record<string, number> = {}): QuestView[] {
  const active = quests.filter((q) => q.state === "active");
  const main = active.filter((q) => q.main);
  const side = active.filter((q) => !q.main).sort((a, b) => (flash[b.id] ?? 0) - (flash[a.id] ?? 0));
  return [...main, ...side];
}

export function mainQuest(state: SimState): QuestView | null {
  return state.quests.find((q) => q.state === "active" && q.main) ?? null;
}

export interface NextStep {
  instruction: string;
  reason: string;
  /** True when the step is not the main quest's stage itself (something is in the way). */
  detour: boolean;
  target: ObjectiveTarget | null;
}

const norm = (s: string) => s.trim().replace(/[.!\s]+$/, "").toLowerCase();

/**
 * The single next thing to do: the guide, else the main quest. `against` is the quest the
 * caller already shows (an open world's active mission, which need not be a main quest):
 * the step is a detour when the guide says something other than that quest's line.
 */
export function nextStep(state: SimState, against?: QuestView | null): NextStep | null {
  const main = against ?? mainQuest(state);
  const g = state.guide;
  if (g && g.instruction.trim()) {
    const detour = !main || norm(g.instruction) !== norm(questLine(main));
    return { instruction: g.instruction.trim(), reason: (g.reason || "").trim(), detour: detour && !!main, target: g.target ?? main?.target ?? null };
  }
  if (main) return { instruction: questLine(main), reason: "", detour: false, target: main.target };
  return null;
}

/** Where the waypoint points: the guide's target, else the main quest's; only in the current area. */
export function waypointTarget(state: SimState): ObjectiveTarget | null {
  const t = state.guide?.target ?? mainQuest(state)?.target ?? null;
  if (!t || (t.area && state.areaId && t.area !== state.areaId)) return null;
  if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) return null;
  return t;
}
