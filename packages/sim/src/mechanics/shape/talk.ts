import type { Cond, UiCommand } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { conditionsHold } from "../../logic";
import { endDialogue } from "../../logic/dialogue";
import type { Plan, Planner } from "../../guide/plan";

export interface Say {
  id: string;
  who: string;
  name: string;
  text: string;
  choices?: { text: string; enabled: boolean }[];
}

export function openSay(g: Game, say: Say): boolean {
  const s = g.d.state;
  if (s.mode !== "playing" && s.mode !== "dialogue") return false;
  const fresh = s.mode === "playing";
  s.mode = "dialogue";
  g.d.dialogue = { id: say.id, node: "" };
  s.dialogue = { id: say.id, who: say.who, name: say.name, text: say.text, emote: "neutral", choices: say.choices ?? [] };
  g.emit({ t: "dialogue", state: fresh ? "open" : "node", id: say.id });
  return true;
}

export const saying = (g: Game, id: string): boolean => g.d.state.mode === "dialogue" && g.d.dialogue?.id === id;

export function closeSay(g: Game, id: string): void {
  if (saying(g, id)) endDialogue(g);
}

export function chosen(g: Game, cmd: UiCommand, id: string): number {
  if (cmd.type !== "dialogue_choice" || !saying(g, id)) return -1;
  return g.d.state.dialogue?.choices[cmd.index]?.enabled ? cmd.index : -1;
}

export function entityOf(g: Game, kind: Entity["kind"], ref: string): Entity | undefined {
  return (g.d.state.entities as Entity[]).find((e) => e.kind === kind && e.ref === ref && e.alive && !e.gone);
}

export function near(g: Game, at: { x: number; y: number } | undefined, r: number): boolean {
  return !!at && Math.hypot(g.player.x - at.x, g.player.y - at.y) <= r;
}

export function askedFor(g: Game, flag: string): boolean {
  if (!g.spec.open) return true;
  return g.d.quests.some((q) => {
    const o = q.state === "active" ? g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective : undefined;
    return o?.type === "choice" && o.ref === flag;
  });
}

export const npcCalled = (g: Game, id: string): string => g.spec.npcs.find((n) => n.id === id)?.name ?? id;

export function planCost(p: Planner, plan: Plan | null): number {
  if (!plan) return Infinity;
  const s = plan.spot;
  if (!s) return 1e7;
  if (s.area === p.c.area) return Math.hypot(s.x - p.c.px, s.y - p.c.py);
  const r = p.c.route(p.c.area, s.area, true) ?? p.c.route(p.c.area, s.area);
  return r ? 1000 * r.length : 1e6;
}

export function cheapest(p: Planner, plans: readonly (Plan | null)[]): Plan | null {
  let best: Plan | null = null;
  let cost = Infinity;
  for (const plan of plans) {
    const c = planCost(p, plan);
    if (plan && c < cost) (best = plan), (cost = c);
  }
  return best;
}

export function say(text: string, extra: string): string {
  return extra ? `${text.replace(/\s+$/, "")} ${extra}` : text;
}

export function wayToFlag(p: Planner, flag: string): Plan | null {
  const plan = p.setFlag(flag);
  if (plan) return plan;
  const holds = (c: Cond) => conditionsHold(p.g, [c]);
  for (const d of p.g.spec.dialogues)
    for (const n of d.nodes)
      for (const c of n.choices) {
        if (!c.do.some((a) => a.do === "set_flag" && a.ref === flag)) continue;
        const missing = c.if.filter((x) => !holds(x));
        const need = missing[0];
        if (!need || missing.length > 1) continue;
        const first = need.test === "has_item" ? p.acquire(need.ref, Math.max(1, need.n)) : need.test === "flag" && need.op !== "not" ? p.setFlag(need.ref) : null;
        if (first) return first;
      }
  return null;
}
