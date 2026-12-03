/**
 * Quests and objectives. Every OBJECTIVES id has an entry in OBJECTIVE_IMPLS
 * that reports progress toward the stage goal from game counters; quests are
 * re-evaluated on every signal and once per tick.
 */
import type { Objective, QuestView } from "@gen/spec";
import type { QuestData } from "../data";
import type { Entity } from "../entity";
import { Team } from "../entity";
import type { Game } from "../game";
import { memory } from "../area";
import { runActions } from "./index";
import { takeItem } from "./items";
import { stageInstruction } from "../guide";
import { openSignal, openStage } from "../open/systems";

export interface ObjectiveImpl {
  /** Counter value captured when the stage begins (progress counts from it). */
  base?(g: Game, o: Objective): number;
  /** Progress toward the goal (clamped by the caller). */
  progress(g: Game, o: Objective, q: QuestData): number;
  /** Goal; defaults to o.n. */
  goal?(g: Game, o: Objective): number;
}

function regionHasWaves(g: Game, region: string): boolean {
  return !!g.spec.regions.find((r) => r.id === region)?.waves;
}

function regionCleared(g: Game, region: string): boolean {
  let any = false;
  for (const id in g.world.areas) {
    const a = g.world.areas[id]!;
    if (a.regionId !== region) continue;
    any = true;
    const mem = g.d.areas[id];
    if (!mem?.visited) return false;
    for (const sp of a.spawns) if ((sp.kind === "enemy" || sp.kind === "boss") && !mem.gone.includes(sp.uid)) return false;
  }
  if (!any) return false;
  if (g.area.regionId === region) {
    for (const e of g.d.state.entities as Entity[]) if (e.alive && e.team === Team.Hostile && (e.kind === "enemy" || e.kind === "boss")) return false;
    if (g.d.wave) return false;
  }
  return true;
}

export const OBJECTIVE_IMPLS: Record<string, ObjectiveImpl> = {
  reach: {
    progress: (g, o) => (g.area.regionId === o.ref || g.d.landmarksSeen.includes(o.ref) ? 1 : 0),
    goal: () => 1,
  },
  defeat: {
    base: (g, o) => (g.spec.bosses.some((b) => b.id === o.ref) ? 0 : g.d.killsBy[o.ref] ?? 0),
    progress: (g, o, q) => {
      if (g.spec.bosses.some((b) => b.id === o.ref)) return g.d.bossesDown.includes(o.ref) ? o.n : 0;
      return (g.d.killsBy[o.ref] ?? 0) - q.base;
    },
  },
  // What is held, plus what was gained and used up on the spot (armour, a heart, a blueprint: GameData.gained).
  collect: { progress: (g, o) => (g.d.state.player.inventory[o.ref] ?? 0) + (g.d.gained?.[o.ref] ?? 0) },
  talk: { progress: (g, o) => (g.d.talked.includes(o.ref) ? 1 : 0), goal: () => 1 },
  deliver: { progress: (g, o) => g.d.delivered[`${o.ref}>${o.to}`] ?? 0 },
  activate: { progress: (g, o) => g.d.used[o.ref] ?? 0 },
  survive: {
    base: (g) => g.d.wavesCleared,
    progress: (g, o, q) => (regionHasWaves(g, g.area.regionId) && g.d.wave ? g.d.wavesCleared - q.base : Math.floor(q.timer)),
  },
  choice: { progress: (g, o) => (g.d.state.flags[o.ref] ? 1 : 0), goal: () => 1 },
  defend: {
    progress: (_g, _o, q) => Math.floor(q.timer),
  },
  clear: { progress: (g, o) => (regionCleared(g, o.ref) ? 1 : 0), goal: () => 1 },
};

function def(g: Game, id: string) {
  return g.spec.quests.find((q) => q.id === id);
}

function objectiveOf(g: Game, q: QuestData): Objective | undefined {
  return def(g, q.id)?.stages[q.stage]?.objective;
}

function goalOf(g: Game, o: Objective): number {
  return Math.max(1, OBJECTIVE_IMPLS[o.type]?.goal?.(g, o) ?? o.n);
}

export function initQuests(g: Game): void {
  if (g.d.quests.length) return;
  g.d.quests = g.spec.quests.map((q) => ({ id: q.id, state: "inactive", stage: 0, progress: 0, timer: 0, base: 0 }));
}

export function startQuestsAtStart(g: Game): void {
  initQuests(g);
  for (const q of g.spec.quests) if (q.auto) startQuest(g, q.id);
}

function beginStage(g: Game, q: QuestData): void {
  const o = objectiveOf(g, q);
  q.timer = 0;
  q.progress = 0;
  q.base = o ? OBJECTIVE_IMPLS[o.type]?.base?.(g, o) ?? 0 : 0;
  openStage(g, q);
  // Progress already made counts from the start, so the stage's first instruction says "(6 of 12)", not "(0 of 12)".
  if (o) q.progress = Math.max(0, Math.min(goalOf(g, o), OBJECTIVE_IMPLS[o.type]?.progress(g, o, q) ?? 0));
}

export function startQuest(g: Game, id: string): void {
  initQuests(g);
  const q = g.d.quests.find((x) => x.id === id);
  const qd = def(g, id);
  if (!q || !qd || q.state !== "inactive") return;
  q.state = "active";
  q.stage = 0;
  beginStage(g, q);
  g.emit({ t: "quest", quest: id, state: "started", text: stageInstruction(g, q).text || qd.title });
  g.signal("quest_started", id, 0);
  updateQuests(g);
}

/** Complete the current stage of a quest (objective met, or the advance_quest action). */
export function completeStage(g: Game, id: string): void {
  const q = g.d.quests.find((x) => x.id === id);
  const qd = def(g, id);
  if (!q || !qd || q.state !== "active") return;
  const stage = qd.stages[q.stage];
  const n = q.stage + 1;
  q.stage++;
  if (q.stage >= qd.stages.length) {
    q.state = "done";
    q.stage = qd.stages.length - 1;
    q.progress = goalOf(g, qd.stages[q.stage]!.objective);
  } else beginStage(g, q);
  if (stage) runActions(g, stage.then);
  g.signal("quest_stage", id, n);
  if (q.state === "done") {
    g.emit({ t: "quest", quest: id, state: "done", text: qd.title });
    runActions(g, qd.rewards);
    g.signal("quest_done", id, 0);
    if (qd.next) startQuest(g, qd.next);
  } else g.emit({ t: "quest", quest: id, state: "advanced", text: stageInstruction(g, q).text || qd.stages[q.stage]!.text });
}

let evaluating = false;

/** Re-evaluate active objectives; completes stages whose goal is met. */
export function updateQuests(g: Game): void {
  if (evaluating) return;
  evaluating = true;
  try {
    for (let guard = 0; guard < 32; guard++) {
      let advanced = false;
      for (const q of g.d.quests) {
        if (q.state !== "active") continue;
        const o = objectiveOf(g, q);
        if (!o) continue;
        const impl = OBJECTIVE_IMPLS[o.type];
        if (!impl) continue;
        const goal = goalOf(g, o);
        q.progress = Math.max(0, Math.min(goal, impl.progress(g, o, q)));
        if (q.progress >= goal) {
          completeStage(g, q.id);
          advanced = true;
          break;
        }
      }
      if (!advanced) break;
    }
  } finally {
    evaluating = false;
  }
}

/** Per-tick timers for survive and defend. */
export function tickQuestTimers(g: Game): void {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const o = objectiveOf(g, q);
    if (!o) continue;
    if (o.type === "survive") q.timer += g.dt;
    else if (o.type === "defend") {
      const t = (g.d.state.entities as Entity[]).find((e) => e.kind === "object" && (e.ref === o.ref || e.uid === o.ref));
      if (t && t.alive) q.timer += g.dt;
    }
  }
}

export function questSignal(g: Game, type: string, ref: string, n: number): void {
  openSignal(g, type, ref, n);
  updateQuests(g);
}

/** Does an active quest want an item delivered to `to` (that the player holds now, unless `held` is false)? */
export function deliveryWanted(g: Game, to: string, held = true): boolean {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const qd = def(g, q.id)!;
    for (let i = q.stage; i < qd.stages.length; i++) {
      const o = qd.stages[i]!.objective;
      if (o.type !== "deliver" || o.to !== to) continue;
      if ((g.d.delivered[`${o.ref}>${to}`] ?? 0) < o.n && (!held || (g.d.state.player.inventory[o.ref] ?? 0) > 0)) return true;
    }
  }
  return false;
}

/** Hand quest items to an NPC or altar when an active quest wants them delivered there. */
export function tryDeliver(g: Game, to: string): void {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const qd = def(g, q.id)!;
    for (let i = q.stage; i < qd.stages.length; i++) {
      const o = qd.stages[i]!.objective;
      if (o.type !== "deliver" || o.to !== to) continue;
      const key = `${o.ref}>${to}`;
      const need = o.n - (g.d.delivered[key] ?? 0);
      if (need <= 0) continue;
      const got = takeItem(g, o.ref, need);
      if (got > 0) {
        g.d.delivered[key] = (g.d.delivered[key] ?? 0) + got;
        g.emit({ t: "toast", text: `Delivered ${g.spec.items.find((x) => x.id === o.ref)?.name ?? o.ref}.` });
      }
    }
  }
  updateQuests(g);
}

export function syncQuestViews(g: Game): void {
  const views = g.d.state.quests;
  const list = g.d.quests;
  if (views.length !== list.length) views.length = 0;
  for (let i = 0; i < list.length; i++) {
    const q = list[i]!;
    const qd = def(g, q.id);
    if (!qd) continue;
    const st = qd.stages[q.stage];
    const goal = st ? goalOf(g, st.objective) : 1;
    let v: QuestView | undefined = views[i];
    if (!v) {
      v = { id: q.id, title: qd.title, state: q.state, stage: q.stage, text: "", progress: 0, goal: 1, main: qd.main, instruction: "", target: null };
      views[i] = v;
    }
    if (v.stage !== q.stage || v.state !== q.state || v.progress !== q.progress) g.d.guideDirty = true;
    v.state = q.state;
    v.stage = q.stage;
    v.text = st?.text ?? "";
    // `instruction` and `target` are written by the guide (guide/index.ts) when it recomputes.
    v.progress = q.progress;
    v.goal = goal;
  }
}

export { memory };
