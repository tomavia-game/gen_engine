import { CASE, SHAPE_FLAG, caseClueFlag, caseOf, type CaseShape, type DialogueView, type SimState, type UiCommand } from "@gen/spec";
import type { Bot } from "./bot";
import type { Brain } from "./brain";
import type { Task } from "./types";

export interface ShapeStyle {
  accuse?: string;
  hasty?: boolean;
  allClues?: boolean;
}

export function nearestTask(brain: Brain, tasks: readonly Task[]): Task | null {
  const here = brain.st.areaId;
  const p = brain.playerPos();
  let best: Task | null = null;
  let cost = Infinity;
  for (const t of tasks) {
    if (t.kind === "stuck") continue;
    const at = "x" in t ? t : null;
    const hops = t.area === here ? 0 : brain.host.know.route(here, t.area)?.length ?? 99;
    const d = hops * 1000 + (hops || !at ? 0 : Math.hypot(at.x - p.x, at.y - p.y));
    if (d < cost) (best = t), (cost = d);
  }
  return best ?? tasks[0] ?? null;
}

export function goTo(brain: Brain, ref: string, why: string, depth: number, r = 1.5): Task | null {
  const lm = brain.host.know.anchor(ref)[0];
  return lm ? brain.ensure({ kind: "go", area: lm.area, x: lm.x, y: lm.y, r, why }, depth) : null;
}

function clueTask(brain: Brain, s: CaseShape, depth: number, why: string): Task | null {
  const has = (id: string) => !!brain.st.flags[caseClueFlag(id)];
  const open = s.clues.filter((c) => !has(c.id) && (!c.after || has(c.after)));
  return nearestTask(brain, open.map((c) => {
    if (c.from === "person") return brain.talkTo(c.ref, why, depth);
    if (c.from === "thing") return brain.useObject(c.ref, why, depth);
    return goTo(brain, c.ref, why, depth) ?? brain.forObjective({ type: "reach", ref: c.ref, to: "", n: 1 }, depth);
  }));
}

export function unsure(s: CaseShape, st: SimState, style: ShapeStyle): boolean {
  const v = st.shape;
  if (v?.kind !== "case" || v.clues.length >= s.clues.length) return false;
  if (style.allClues) return true;
  if (style.hasty || style.accuse) return false;
  const rank = v.suspects.filter((x) => !x.cleared).map((x) => x.points).sort((a, b) => b - a);
  return (rank[0] ?? 0) < CASE.minOnCulprit || rank[0] === rank[1];
}

export function shapeTask(brain: Brain, flag: string, depth: number, why: string): Task | null {
  const mystery = caseOf(brain.spec);
  if (mystery) {
    if (flag === SHAPE_FLAG.caseReady) return clueTask(brain, mystery, depth, why);
    if (flag === SHAPE_FLAG.caseNamed) return (unsure(mystery, brain.st, brain.host.style) ? clueTask(brain, mystery, depth, why) : null) ?? brain.talkTo(mystery.hearer, why, depth);
  }
  return null;
}

function suspect(bot: Bot): string {
  const v = bot.state.shape;
  if (v?.kind !== "case") return "";
  if (bot.style.accuse) return bot.style.accuse;
  const left = v.suspects.filter((s) => !s.cleared);
  return [...(left.length ? left : v.suspects)].sort((a, b) => b.points - a.points)[0]!.npc;
}

export function shapeCommand(bot: Bot): UiCommand | null {
  const v = bot.state.shape;
  if (!v) return null;
  if (v.kind === "case") {
    return v.ready && v.here && !v.named && !unsure(caseOf(bot.spec)!, bot.state, bot.style) ? { type: "accuse", npc: suspect(bot) } : null;
  }
  return null;
}

export function shapeChoice(bot: Bot, d: DialogueView): number | null {
  if (d.id === "accuse") {
    if (unsure(caseOf(bot.spec)!, bot.state, bot.style)) return d.choices.length - 1;
    const i = caseOf(bot.spec)?.suspects.indexOf(suspect(bot)) ?? -1;
    return i >= 0 ? i : d.choices.length - 1;
  }
  return null;
}
