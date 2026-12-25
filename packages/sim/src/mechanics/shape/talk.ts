import type { UiCommand } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { endDialogue } from "../../logic/dialogue";
import type { Plan } from "../../guide/plan";
import type { Planner } from "../../guide/plan";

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
