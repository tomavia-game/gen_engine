import { MESSAGE_POLICY, textStyleOf, type GameSpec, type ObjectiveTarget, type QuestView, type SimState } from "@gen/spec";

export function goalText(spec: GameSpec): string {
  return (spec.text.goal || "").trim() || (spec.meta.synopsis || "").trim() || (spec.meta.tagline || "").trim();
}

const sameWords = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const STOP = new Set(["the", "and", "then", "than", "with", "from", "into", "onto", "for", "you", "your", "our", "its", "his", "her", "their", "this", "that", "back", "all"]);
const contentWords = (t: string) => new Set(sameWords(t).split(" ").filter((w) => w.length > 2 && !STOP.has(w)));

function restatesGoal(goal: Set<string>, line: string): boolean {
  if (goal.size < 3) return false;
  let shared = 0;
  for (const w of contentWords(line)) if (goal.has(w)) shared++;
  return shared >= 0.7 * goal.size;
}

export function introLines(spec: GameSpec, max: number = MESSAGE_POLICY[textStyleOf(spec).density].introLines): string[] {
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
  return out.slice(0, Math.max(0, max));
}

export function questLine(q: QuestView): string {
  return (q.instruction || "").trim() || q.text;
}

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
  detour: boolean;
  target: ObjectiveTarget | null;
}

const norm = (s: string) => s.trim().replace(/[.!\s]+$/, "").toLowerCase();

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

export function waypointTarget(state: SimState): ObjectiveTarget | null {
  const t = state.guide?.target ?? mainQuest(state)?.target ?? null;
  if (!t || (t.area && state.areaId && t.area !== state.areaId)) return null;
  if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) return null;
  return t;
}
