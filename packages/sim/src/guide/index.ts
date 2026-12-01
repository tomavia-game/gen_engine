/**
 * Wayfinding: engine-written quest instructions, quest targets and the guide.
 *
 * `refreshGuide` runs at the end of every step. It is cheap per tick (follow
 * moving targets, count the no-progress timer) and recomputes the plans only
 * when something that matters happened (`d.guideDirty`, set by events and
 * signals) or every half second. All of its state lives in GameData, so a
 * loaded save continues exactly like the original run.
 */
import { placeInSentence, type Exit, type GuideView, type Objective, type ObjectiveTarget } from "@gen/spec";
import type { QuestData } from "../data";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { Knowledge } from "./knowledge";
import { Ctx } from "./places";
import { Planner, type Plan, type Spot } from "./plan";
import { OBJECTIVE_GUIDES } from "./registry";
import { bossName, enemyCount, itemCount, itemOne, landmarkName, npcName } from "./names";
import { sentence } from "./words";

/** Recompute at least this often (ticks) while playing, so slow changes (walking past a landmark) show. */
const REFRESH_TICKS = 30;
/** Seconds without getting closer to the guide's target before it is repeated as a hint. */
export const NAG_SECONDS = 45;

const known = new WeakMap<Game, Knowledge>();

export function knowledge(g: Game): Knowledge {
  let k = known.get(g);
  if (!k) {
    k = new Knowledge(g.spec, g.world);
    known.set(g, k);
  }
  return k;
}

/** Plain words for a plan whose spot may be elsewhere: add which exit to take. */
function withDirections(c: Ctx, plan: Plan): string {
  const s = plan.spot;
  if (!s || s.area === c.area) return plan.text;
  const r = c.route(c.area, s.area, true) ?? c.route(c.area, s.area);
  const ex = r?.[0];
  if (!ex) return plan.text;
  const open = openExit(c, ex);
  if (open) return open.words ? `${plan.text} ${open.words}` : plan.text;
  return `${plan.text} ${c.exitDirections(c.area, ex)}`;
}

/**
 * Exits of an open world read as buildings, not compass exits: inside a building the way
 * is out of it ("Leave Juno's Loft."); in the open area an exit is a building's door (its
 * name and district are already in the sentence) or the entrance of a special region
 * ("Its entrance is in the Glass Mile."). Null outside open worlds.
 */
function openExit(c: Ctx, ex: Exit): { words: string; label: string } | null {
  const g = c.g;
  if (!g.spec.open) return null;
  const here = g.world.areas[c.area]!;
  const to = g.world.areas[ex.toArea];
  if (here.parent && to?.open) {
    const poi = to.open.pois.find((p) => p.interior === here.id);
    const name = poi ? placeInSentence(poi.name) : "";
    return { words: name ? `Leave ${name}.` : "Go back outside.", label: "the way out" };
  }
  if (here.open && to) {
    const poi = here.open.pois.find((p) => p.interior === to.id);
    if (poi) return { words: "", label: placeInSentence(poi.name) };
    const door = { x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2 };
    return { words: `Its entrance is ${c.where(c.area, door)}.`, label: `the way to ${placeInSentence(c.k.regionName(to.regionId))}` };
  }
  return null;
}

/** The target in the current area for a spot: the spot itself, or the exit toward it. */
export function targetOf(c: Ctx, s: Spot | null): ObjectiveTarget | null {
  if (!s) return null;
  if (s.area === c.area) {
    const t: ObjectiveTarget = { area: s.area, x: s.x, y: s.y, label: s.label };
    if (s.entity) t.entity = s.entity;
    return t;
  }
  const r = c.route(c.area, s.area, true) ?? c.route(c.area, s.area);
  const ex = r?.[0];
  if (!ex) return null;
  const open = openExit(c, ex);
  if (open) return { area: c.area, x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2, label: open.label };
  return c.exitTarget(ex, c.k.regionOf(s.area));
}

/** The instruction for a quest's current stage, composed now (used for quest events too). */
export function stageInstruction(g: Game, q: QuestData): { text: string; target: ObjectiveTarget | null } {
  const qd = g.spec.quests.find((x) => x.id === q.id);
  const st = qd?.stages[q.stage];
  if (!qd || !st) return { text: "", target: null };
  const c = new Ctx(g, knowledge(g));
  return instructionIn(c, st.objective, q, st.text);
}

function instructionIn(c: Ctx, o: Objective, q: QuestData, fallback: string): { text: string; target: ObjectiveTarget | null } {
  let plan: Plan | null = null;
  const p = new Planner(c, false);
  try {
    plan = p.objective(o, q);
  } catch (err) {
    c.g.warnOnce(`guide:${o.type}`, `instruction for ${o.type} failed: ${(err as Error).message}`);
  }
  if (!plan) return { text: (c.g.spec.open && namedFallback(c, o)) || sentence(fallback), target: null };
  return { text: withDirections(c, plan), target: stageTarget(p, o, q, plan) };
}

/**
 * Open worlds: when nothing in the world can be pointed at yet (the item is not out
 * there yet), the stage is still said from names, not from the model's tracker text.
 */
function namedFallback(c: Ctx, o: Objective): string {
  const k = c.k;
  switch (o.type) {
    case "collect":
      return sentence(`Get ${o.n > 1 ? itemCount(k, o.ref, o.n) : itemOne(k, o.ref)}`);
    case "talk":
      return k.npcs.has(o.ref) ? sentence(`Talk to ${npcName(k, o.ref)}`) : "";
    case "defeat":
      return sentence(`Defeat ${k.bosses.has(o.ref) ? bossName(k, o.ref) : enemyCount(k, o.ref, Math.max(1, o.n))}`);
    case "deliver":
      return k.npcs.has(o.to) ? sentence(`Bring ${itemCount(k, o.ref, Math.max(1, o.n))} to ${npcName(k, o.to)}`) : "";
    case "reach":
      return sentence(`Reach ${k.regions.has(o.ref) ? placeInSentence(k.regionName(o.ref)) : landmarkName(k, o.ref)}`);
    default:
      return "";
  }
}

/** The target of a plan for an objective: the objective's own targeter when it has one, else the plan's spot. */
function stageTarget(p: Planner, o: Objective, q: QuestData | null, plan: Plan): ObjectiveTarget | null {
  const own = OBJECTIVE_GUIDES[o.type]?.target?.(p, o, q, plan);
  return own === undefined ? targetOf(p.c, plan.spot) : own;
}

/**
 * The objective the guide works toward: the first active main quest stage, else the win
 * condition. In an open world the active mission comes first whatever its kind (only one
 * runs at a time), and with none active the guide works toward the finale mission, so it
 * walks back through the mission chain to the next giver.
 */
function mainGoal(g: Game): { o: Objective; q: QuestData | null; fallback: string } | null {
  if (g.spec.open) {
    for (const q of g.d.quests) {
      if (q.state !== "active") continue;
      const qd = g.spec.quests.find((x) => x.id === q.id);
      const st = qd?.mission ? qd.stages[q.stage] : undefined;
      if (st) return { o: st.objective, q, fallback: st.text };
    }
  }
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const qd = g.spec.quests.find((x) => x.id === q.id);
    if (!qd?.main) continue;
    const st = qd.stages[q.stage];
    if (st) return { o: st.objective, q, fallback: st.text };
  }
  const w = g.spec.win;
  if (w.kind === "boss") return { o: { type: "defeat", ref: w.ref, to: "", n: 1 }, q: null, fallback: w.text };
  if (w.kind === "flag") return { o: { type: "choice", ref: w.ref, to: "", n: 1 }, q: null, fallback: w.text };
  if (w.kind === "survive") return { o: { type: "survive", ref: "", to: "", n: w.n }, q: null, fallback: "" };
  return null;
}

function computeGuide(c: Ctx): GuideView | null {
  const g = c.g;
  const goal = mainGoal(g);
  let plan: Plan | null = null;
  const p = new Planner(c, true);
  const finale = goal?.q ? "" : openFinale(g);
  try {
    if (finale) plan = p.questDone(finale);
    if (!plan && goal) plan = p.objective(goal.o, goal.q);
    else if (!plan && g.spec.win.kind === "quest" && g.spec.win.ref) plan = p.questDone(g.spec.win.ref);
  } catch (err) {
    g.warnOnce("guide:plan", `guide failed: ${(err as Error).message}`);
  }
  if (plan) {
    const target = goal && !finale && !plan.reason ? stageTarget(p, goal.o, goal.q, plan) : targetOf(c, plan.spot);
    return { instruction: withDirections(c, plan), reason: plan.reason, target };
  }
  if (!goal) return null;
  // Nothing sensible to work back through: the stage's own instruction.
  const own = goal.q ? instructionIn(c, goal.o, goal.q, goal.fallback) : { text: sentence(goal.fallback), target: null };
  return own.text ? { instruction: own.text, reason: "", target: own.target } : null;
}

/** Open worlds: the mission the guide works toward when none is active (the finale, else the last main mission not done). */
function openFinale(g: Game): string {
  if (!g.spec.open) return "";
  const missions = g.spec.quests.filter((q) => q.mission && q.main);
  const pick = missions.find((q) => q.mission!.kind === "finale") ?? missions[missions.length - 1];
  if (!pick) return "";
  return g.d.quests.find((x) => x.id === pick.id)?.state === "done" ? "" : pick.id;
}

function sameTarget(a: ObjectiveTarget | null, b: ObjectiveTarget | null): boolean {
  if (!a || !b) return a === b;
  return a.area === b.area && a.entity === b.entity && a.label === b.label && Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
}

/** Recompute instructions, targets and the guide now. */
export function recomputeGuide(g: Game): void {
  const s = g.d.state;
  g.d.guideDirty = false;
  g.d.guideT = s.tick;
  const c = new Ctx(g, knowledge(g));
  for (let i = 0; i < s.quests.length; i++) {
    const v = s.quests[i]!;
    const q = g.d.quests[i];
    if (!q || q.id !== v.id) continue;
    if (q.state !== "active") {
      v.instruction = q.state === "done" ? `${v.title}: done.` : "";
      v.target = null;
      continue;
    }
    const st = g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage];
    const r = st ? instructionIn(c, st.objective, q, st.text) : { text: "", target: null };
    v.instruction = r.text;
    if (!sameTarget(v.target, r.target)) v.target = r.target;
  }
  const next = computeGuide(c);
  const cur = s.guide;
  if (!next) s.guide = null;
  else if (!cur || cur.instruction !== next.instruction || cur.reason !== next.reason || !sameTarget(cur.target, next.target)) s.guide = next;
}

/** Live targets follow their entity; no allocation. */
function follow(g: Game, t: ObjectiveTarget | null): void {
  if (!t || t.entity === undefined) return;
  const e = g.get(t.entity) as Entity | undefined;
  if (!e || !e.alive) {
    g.d.guideDirty = true;
    return;
  }
  t.x = e.x;
  t.y = g.side ? e.y - e.h / 2 : e.y;
}

/** End of every step: keep the read model current. */
export function refreshGuide(g: Game): void {
  const s = g.d.state;
  const mode = s.mode;
  if (mode === "title" || mode === "intro" || mode === "won" || mode === "lost") {
    if (s.guide) s.guide = null;
    if (mode === "won" || mode === "lost") for (const v of s.quests) v.target = null;
    return;
  }
  if (g.d.guideDirty || s.tick - (g.d.guideT ?? -1e9) >= REFRESH_TICKS) recomputeGuide(g);
  for (const v of s.quests) follow(g, v.target);
  follow(g, s.guide?.target ?? null);
  if (mode === "playing") nag(g);
}

/** No headway toward the guide's target for a while: say the step again, once per step. */
function nag(g: Game): void {
  const s = g.d.state;
  const gd = s.guide;
  const t = gd?.target;
  const n = (g.d.nag ??= { key: "", best: 0, t: 0 });
  if (!gd || !t || t.area !== s.areaId) {
    n.t = 0;
    return;
  }
  const p = g.player;
  const d = Math.hypot(p.x - t.x, (g.side ? p.y - p.h / 2 : p.y) - t.y);
  // Next to the target, or fighting a boss: the player knows where to go.
  if (d < 6 || s.boss) {
    n.t = 0;
    n.best = Math.min(n.best, d);
    return;
  }
  if (n.key !== gd.instruction) {
    n.key = gd.instruction;
    n.best = d;
    n.t = 0;
    return;
  }
  if (d < n.best - 1) {
    n.best = d;
    n.t = 0;
    return;
  }
  n.t += g.dt;
  if (n.t < NAG_SECONDS) return;
  n.t = 0;
  const told = `guide:${gd.instruction}`;
  if (g.d.hints.includes(told)) return;
  g.d.hints.push(told);
  g.emit({ t: "hint", about: "guide", text: gd.reason ? `${gd.reason} ${gd.instruction}` : gd.instruction });
}

