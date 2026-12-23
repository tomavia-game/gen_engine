import type { Injection, UiCommand } from "@gen/spec";
import type { QuestData } from "../data";
import type { Entity } from "../entity";
import type { Game } from "../game";

export interface OpenSystem {
  id: string;
  order: number;
  load?(g: Game, fromSave: boolean): void;
  modes?(g: Game): void;
  prePlayer?(g: Game): boolean | void;
  entity?(g: Game, e: Entity): boolean;
  active?(g: Game, e: Entity): boolean;
  world?(g: Game): void;
  sync?(g: Game): void;
  ui?(g: Game, cmd: UiCommand): boolean;
  inject?(g: Game, inj: Injection): void;
  stage?(g: Game, q: QuestData): void;
  signal?(g: Game, type: string, ref: string, n: number): void;
  blockAt?(g: Game, x: number, y: number): string | undefined;
}

export const OPEN_SYSTEMS: OpenSystem[] = [];

export function registerOpenSystem(s: OpenSystem): void {
  const i = OPEN_SYSTEMS.findIndex((x) => x.id === s.id);
  if (i >= 0) OPEN_SYSTEMS.splice(i, 1);
  OPEN_SYSTEMS.push(s);
  OPEN_SYSTEMS.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
}

export function owData<T extends object>(g: Game, id: string, init: () => T): T {
  const ow = (g.d.ow ??= {});
  return (ow[id] ??= init()) as T;
}

export function openLoad(g: Game, fromSave: boolean): void {
  if (!g.spec.open) return;
  for (const s of OPEN_SYSTEMS) s.load?.(g, fromSave);
}

export function openModes(g: Game): void {
  if (!g.spec.open) return;
  for (const s of OPEN_SYSTEMS) s.modes?.(g);
}

export function openPrePlayer(g: Game): boolean {
  if (!g.spec.open) return false;
  let skip = false;
  for (const s of OPEN_SYSTEMS) if (s.prePlayer?.(g)) skip = true;
  return skip;
}

export function openEntity(g: Game, e: Entity): void {
  if (!g.spec.open) return;
  for (const s of OPEN_SYSTEMS) if (s.entity?.(g, e)) return;
}

export function openActive(g: Game, e: Entity): boolean {
  if (!g.spec.open) return false;
  for (const s of OPEN_SYSTEMS) if (s.active?.(g, e)) return true;
  return false;
}

export function openWorld(g: Game): void {
  if (!g.spec.open) return;
  for (const s of OPEN_SYSTEMS) s.world?.(g);
}

export function openSync(g: Game): void {
  if (!g.spec.open) return;
  for (const s of OPEN_SYSTEMS) s.sync?.(g);
}

export function openInject(g: Game, inj: Injection): void {
  if (!g.spec.open) return;
  for (const s of OPEN_SYSTEMS) s.inject?.(g, inj);
}

export function openUi(g: Game, cmd: UiCommand): boolean {
  if (!g.spec.open) return false;
  for (const s of OPEN_SYSTEMS) if (s.ui?.(g, cmd)) return true;
  return false;
}

export function openStage(g: Game, q: QuestData): void {
  if (!g.spec.open) return;
  for (const s of OPEN_SYSTEMS) s.stage?.(g, q);
}

export function openSignal(g: Game, type: string, ref: string, n: number): void {
  if (!g.spec.open) return;
  for (const s of OPEN_SYSTEMS) s.signal?.(g, type, ref, n);
}

export function openBlockAt(g: Game, x: number, y: number): string {
  if (!g.spec.open) return "";
  for (const s of OPEN_SYSTEMS) {
    const b = s.blockAt?.(g, x, y);
    if (b !== undefined) return b;
  }
  return "";
}
