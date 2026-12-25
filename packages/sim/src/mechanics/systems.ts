import type { GameSpec, GuideView, Injection, SimEvent, UiCommand } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";

export interface Mechanic {
  id: string;
  order: number;
  on(spec: GameSpec): boolean;
  load?(g: Game, fromSave: boolean): void;
  restore?(g: Game): void;
  prePlayer?(g: Game): void;
  postPlayer?(g: Game): void;
  frozen?(g: Game, e: Entity): boolean;
  entity?(g: Game, e: Entity): boolean;
  world?(g: Game): void;
  sync?(g: Game): void;
  ui?(g: Game, cmd: UiCommand): boolean;
  inject?(g: Game, inj: Injection): void;
  signal?(g: Game, type: string, ref: string, n: number): void;
  hides?(g: Game, e: Entity, x0: number, y0: number, x1: number, y1: number): boolean;
  event?(g: Game, ev: SimEvent): void;
  holdEnd?(g: Game, result: "won" | "lost", text: string): boolean;
  guide?(g: Game): GuideView | undefined;
  end?(g: Game, result: "won" | "lost", text: string): string | undefined;
  greet?(g: Game, npc: string): Greeting | undefined;
  price?(g: Game, npc: string, item: string, price: number): number;
}

export interface Greeting {
  text: string;
  refuses: boolean;
}

const MECHANICS: Mechanic[] = [];

export function registerMechanic(m: Mechanic): void {
  const i = MECHANICS.findIndex((x) => x.id === m.id);
  if (i >= 0) MECHANICS.splice(i, 1);
  MECHANICS.push(m);
  MECHANICS.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
}

export const mechanicsOf = (spec: GameSpec): readonly Mechanic[] => MECHANICS.filter((m) => m.on(spec));

export function mechData<T extends object>(g: Game, id: string, init: () => T): T {
  const mx = (g.d.mx ??= {});
  return (mx[id] ??= init()) as T;
}

export function mechLoad(g: Game, fromSave: boolean): void {
  for (const m of g.mechanics) m.load?.(g, fromSave);
}

export function mechRestore(g: Game): void {
  for (const m of g.mechanics) m.restore?.(g);
}

export function mechPrePlayer(g: Game): void {
  for (const m of g.mechanics) m.prePlayer?.(g);
}

export function mechPostPlayer(g: Game): void {
  for (const m of g.mechanics) m.postPlayer?.(g);
}

export function mechFrozen(g: Game, e: Entity): boolean {
  for (const m of g.mechanics) if (m.frozen?.(g, e)) return true;
  return false;
}

export function mechHides(g: Game, e: Entity, x0: number, y0: number, x1: number, y1: number): boolean {
  for (const m of g.mechanics) if (m.hides?.(g, e, x0, y0, x1, y1)) return true;
  return false;
}

export function mechEntity(g: Game, e: Entity): boolean {
  for (const m of g.mechanics) if (m.entity?.(g, e)) return true;
  return false;
}

export function mechWorld(g: Game): void {
  for (const m of g.mechanics) m.world?.(g);
}

export function mechSync(g: Game): void {
  for (const m of g.mechanics) m.sync?.(g);
}

export function mechUi(g: Game, cmd: UiCommand): boolean {
  for (const m of g.mechanics) if (m.ui?.(g, cmd)) return true;
  return false;
}

export function mechInject(g: Game, inj: Injection): void {
  for (const m of g.mechanics) m.inject?.(g, inj);
}

export function mechSignal(g: Game, type: string, ref: string, n: number): void {
  for (const m of g.mechanics) m.signal?.(g, type, ref, n);
}

export function mechEvent(g: Game, ev: SimEvent): void {
  for (const m of g.mechanics) m.event?.(g, ev);
}

export function mechHoldEnd(g: Game, result: "won" | "lost", text: string): boolean {
  for (const m of g.mechanics) if (m.holdEnd?.(g, result, text)) return true;
  return false;
}

export function mechGuide(g: Game): GuideView | undefined {
  for (const m of g.mechanics) {
    const own = m.guide?.(g);
    if (own) return own;
  }
  return undefined;
}

export function mechEnd(g: Game, result: "won" | "lost", text: string): string {
  let out = text;
  for (const m of g.mechanics) out = m.end?.(g, result, out) ?? out;
  return out;
}

export function mechGreet(g: Game, npc: string): Greeting | undefined {
  for (const m of g.mechanics) {
    const said = m.greet?.(g, npc);
    if (said) return said;
  }
  return undefined;
}

export function mechPrice(g: Game, npc: string, item: string, price: number): number {
  let out = price;
  for (const m of g.mechanics) out = m.price?.(g, npc, item, out) ?? out;
  return out;
}
