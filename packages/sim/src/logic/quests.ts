/**
 * Quests and objectives. Every OBJECTIVES id has an entry in OBJECTIVE_IMPLS
 * that reports progress toward the stage goal from game counters; quests are
 * re-evaluated on every signal and once per tick.
 */
import { SIM_ACTIVATE_FRESH, type Objective, type QuestView } from "@gen/spec";
import type { QuestData } from "../data";
import type { Entity } from "../entity";
import { Team } from "../entity";
import type { Game } from "../game";
import { memory } from "../area";
import { runActions } from "./index";
import { takeItem } from "./items";
import { stageInstruction } from "../guide";
import { openSignal, openStage } from "../open/systems";
import { reachedWavesRemain, waveRegions } from "./waves";
import { defeatedOf } from "./foes-left";
import { tickDefend } from "./defend";

export interface ObjectiveImpl {
  /** Counter value captured when the stage begins (progress counts from it). */
  base?(g: Game, o: Objective): number;
  /** Progress toward the goal (clamped by the caller). */
  progress(g: Game, o: Objective, q: QuestData): number;
  /** Goal; defaults to o.n. */
  goal?(g: Game, o: Objective): number;
}

/** Was the same object already an activate target in an earlier stage of this quest? */
function repeatedActivate(g: Game, q: QuestData, ref: string): boolean {
  const qd = def(g, q.id);
  for (let i = 0; i < q.stage; i++) {
    const o = qd?.stages[i]?.objective;
    if (o?.type === "activate" && o.ref === ref) return true;
  }
  return false;
}

function countsAfresh(g: Game, ref: string): boolean {
  if (!g.spec.open || (g.spec.meta.sim ?? 1) < SIM_ACTIVATE_FRESH) return false;
  return ref === "altar" || g.spec.objects.some((x) => x.id === ref && x.type === "altar");
}

export function altarAskedFor(g: Game, ref: string): boolean {
  if (!countsAfresh(g, ref)) return false;
  return g.d.quests.some((q) => {
    if (q.state !== "active") return false;
    const o = objectiveOf(g, q);
    return o?.type === "activate" && (o.ref === ref || o.ref === "altar") && (g.d.used[o.ref] ?? 0) - q.base < o.n;
  });
}

/** Items of `item` already handed in for deliver stages of this quest after the current one. */
export function handedInLater(g: Game, q: QuestData, item: string): number {
  if (!q.got) return 0;
  const stages = def(g, q.id)?.stages ?? [];
  let n = 0;
  for (let i = q.stage + 1; i < stages.length; i++) {
    const o = stages[i]!.objective;
    if (o.type === "deliver" && o.ref === item) n += q.got[i] ?? 0;
  }
  return n;
}

/**
 * Bosses a `clear` stage leaves out (issue #73). In an open-world mission, a boss that a later stage
 * of the same mission asks to defeat is that stage's fight: the clear before it is the guards, so the
 * boss is fought under his own stage (and his pre-fight call plays before the fight, not after his
 * death). Quests that are not missions keep the old rule: a region is clear once its boss is down too.
 */
export function clearSpares(g: Game, q: QuestData | null | undefined): readonly string[] {
  const qd = q ? def(g, q.id) : undefined;
  if (!q || !qd?.mission) return [];
  const out: string[] = [];
  for (let i = q.stage + 1; i < qd.stages.length; i++) {
    const o = qd.stages[i]!.objective;
    if (o.type === "defeat" && g.spec.bosses.some((b) => b.id === o.ref)) out.push(o.ref);
  }
  return out;
}

/** A spared boss (clearSpares) or one of the minions it summoned (boss/helpers spawnMinion marks them `ai.boss`). */
export function sparedFoe(g: Game, spare: readonly string[], e: Entity): boolean {
  if (!spare.length) return false;
  if (e.kind === "boss") return spare.includes(e.ref);
  const boss = typeof e.ai.boss === "number" ? g.get(e.ai.boss) : undefined;
  return !!boss && boss.kind === "boss" && spare.includes(boss.ref);
}

function regionCleared(g: Game, region: string, spare: readonly string[] = []): boolean {
  let any = false;
  for (const id in g.world.areas) {
    const a = g.world.areas[id]!;
    if (a.regionId !== region) continue;
    any = true;
    const mem = g.d.areas[id];
    if (!mem?.visited) return false;
    for (const sp of a.spawns) {
      if (sp.kind !== "enemy" && sp.kind !== "boss") continue;
      if (sp.kind === "boss" && spare.includes(sp.ref)) continue;
      if (!mem.gone.includes(sp.uid)) return false;
    }
  }
  if (!any) return false;
  if (g.area.regionId === region) {
    for (const e of g.d.state.entities as Entity[]) if (e.alive && e.team === Team.Hostile && (e.kind === "enemy" || e.kind === "boss") && !sparedFoe(g, spare, e)) return false;
    // Only this region's own waves hold it: a wave of another region that the player walked away from (an open
    // world's district waves start inside its buildings and stay "running" once the player leaves) must not
    // keep a clear stage elsewhere from ever passing (a published western city's finale, issue #237).
    if (g.d.wave && g.d.wave.region === region) return false;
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
      return defeatedOf(g, o.ref, o.n, q.base);
    },
  },
  // What is held, plus what was gained and used up on the spot (armour, a heart, a blueprint: GameData.gained),
  // plus what was already handed in for a later deliver stage of this quest (tryDeliver takes early hand-ins).
  collect: { progress: (g, o, q) => (g.d.state.player.inventory[o.ref] ?? 0) + (g.d.gained?.[o.ref] ?? 0) + handedInLater(g, q, o.ref) },
  talk: { progress: (g, o) => (g.d.talked.includes(o.ref) ? 1 : 0), goal: () => 1 },
  // Each deliver stage counts its own hand-ins (tryDeliver), so a second "bring one more" needs a second item.
  deliver: { progress: (_g, _o, q) => q.got?.[q.stage] ?? 0 },
  // Uses so far; a stage that repeats an earlier stage's object ("pull the lever again") counts from its start.
  activate: {
    base: (g, o) => g.d.used[o.ref] ?? 0,
    progress: (g, o, q) => (g.d.used[o.ref] ?? 0) - (repeatedActivate(g, q, o.ref) || countsAfresh(g, o.ref) ? q.base : 0),
  },
  // In a game with waves, n is the number of waves to clear in this stage, never seconds: time
  // spent before the waves start counts for nothing. Once no wave is left anywhere there is
  // nothing more to survive, so the stage cannot hold the quest forever.
  survive: {
    base: (g) => g.d.wavesCleared,
    progress: (g, o, q) => {
      if (!waveRegions(g.spec).length) return Math.floor(q.timer);
      const cleared = g.d.wavesCleared - q.base;
      return reachedWavesRemain(g) ? cleared : Math.max(cleared, o.n);
    },
  },
  choice: { progress: (g, o) => (g.d.state.flags[o.ref] ? 1 : 0), goal: () => 1 },
  // Seconds the target held while under attack (logic/defend.ts); standing by it with nothing attacking counts for nothing.
  defend: {
    progress: (_g, _o, q) => Math.floor(q.timer),
  },
  clear: { progress: (g, o, q) => (regionCleared(g, o.ref, clearSpares(g, q)) ? 1 : 0), goal: () => 1 },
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
  // A fresh run of the quest (a repeatable mission comes back here) owes every hand-in again.
  delete q.got;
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
    else if (o.type === "defend") tickDefend(g, q, o);
  }
}

export function questSignal(g: Game, type: string, ref: string, n: number): void {
  openSignal(g, type, ref, n);
  updateQuests(g);
}

/**
 * Does an active quest want an item delivered to `to` (that the player holds now, unless
 * `held` is false)? The current stage and later deliver stages of the quest count, each for
 * its own n, so a player may hand over now what a later stage will ask for.
 */
export function deliveryWanted(g: Game, to: string, held = true): boolean {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const qd = def(g, q.id)!;
    for (let i = q.stage; i < qd.stages.length; i++) {
      const o = qd.stages[i]!.objective;
      if (o.type !== "deliver" || o.to !== to) continue;
      if ((q.got?.[i] ?? 0) < o.n && (!held || (g.d.state.player.inventory[o.ref] ?? 0) > 0)) return true;
    }
  }
  return false;
}

/** Hand quest items to an NPC or altar when an active quest wants them delivered there, stage by stage. */
export function tryDeliver(g: Game, to: string): void {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const qd = def(g, q.id)!;
    for (let i = q.stage; i < qd.stages.length; i++) {
      const o = qd.stages[i]!.objective;
      if (o.type !== "deliver" || o.to !== to) continue;
      const need = o.n - (q.got?.[i] ?? 0);
      if (need <= 0) continue;
      const got = takeItem(g, o.ref, need);
      if (got > 0) {
        (q.got ??= {})[i] = (q.got[i] ?? 0) + got;
        const key = `${o.ref}>${to}`;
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
