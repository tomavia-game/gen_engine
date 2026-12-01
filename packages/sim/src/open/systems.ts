/**
 * The open-world extension seam (docs/OPENWORLD.md, "Simulation seams").
 *
 * Every open-world system (core, vehicles, crime, survival, missions, ambient life)
 * lives in its own folder and plugs into the tick through this list, so no two work
 * packages edit the same lines of game.ts. The core calls the hooks below only when
 * spec.open is set: games without an open world never reach a system.
 *
 * Rules for systems:
 * - Plain data only, under g.d.ow[<system id>] (saved with everything else).
 * - Deterministic: g.rand() only, no clocks.
 * - Register from the system's own register.ts, imported by ./register.ts.
 */
import type { Injection, UiCommand } from "@gen/spec";
import type { QuestData } from "../data";
import type { Entity } from "../entity";
import type { Game } from "../game";

export interface OpenSystem {
  /** Stable id; also the key of the system's saved data in g.d.ow. */
  id: string;
  /** Lower runs first: core 0, vehicles 10, crime 20, survival 30, missions 40, ambient 50. */
  order: number;
  /** After an area is loaded, including after Sim.load() (fromSave true). */
  load?(g: Game, fromSave: boolean): void;
  /**
   * Every step, before the core mode handler (title, dialogue, dead...) and the world
   * tick, whatever the mode. For open-world modes the core does not run (sleep, menu,
   * offer, failed) and for reacting to a mode before the core does (a death before the
   * respawn). The input of the step is in g.input.
   */
  modes?(g: Game): void;
  /**
   * Before the on-foot player controller. Return true to skip the controller and the
   * interact pass this tick (the player is driving; the vehicle system moves them).
   */
  prePlayer?(g: Game): boolean | void;
  /** Update an entity whose kind the core does not handle ("vehicle", "ped"). Return true if handled. */
  entity?(g: Game, e: Entity): boolean;
  /**
   * Keep an entity active (updated, in the spatial hash) beyond the room range
   * (FEEL.activeRange) around the player. Asked each tick, before the spatial hash is
   * built, only for entities the range would deactivate. Return true to keep it active
   * (S2: traffic and pursuers driving toward the player from the spawn ring).
   */
  active?(g: Game, e: Entity): boolean;
  /** After every entity moved and contact damage, before rules and quests. */
  world?(g: Game): void;
  /** After the core views are synced: fill state.open. */
  sync?(g: Game): void;
  /** A UI command, before the core sees it. Return true to consume it. */
  ui?(g: Game, cmd: UiCommand): boolean;
  /** Apply the open-world fields of an Injection (hour, wanted, vehicle, rep, recipes, explore). */
  inject?(g: Game, inj: Injection): void;
  /**
   * A quest stage has just begun (quest start or advance), after its counters are reset
   * and before its first progress check, so a stage's begin actions run before anything
   * describes or evaluates it (S5).
   */
  stage?(g: Game, q: QuestData): void;
  /** Every logic signal (trigger type, ref, n), before quests re-evaluate on it (S5: counters, givers). */
  signal?(g: Game, type: string, ref: string, n: number): void;
  /**
   * Sim.blockAt: the block id at a tile of the current area after edits, "" for none.
   * Return undefined to let a later system answer (S4 survival owns the block layer).
   */
  blockAt?(g: Game, x: number, y: number): string | undefined;
}

export const OPEN_SYSTEMS: OpenSystem[] = [];

/** Add or replace a system (by id), keeping the list in order. */
export function registerOpenSystem(s: OpenSystem): void {
  const i = OPEN_SYSTEMS.findIndex((x) => x.id === s.id);
  if (i >= 0) OPEN_SYSTEMS.splice(i, 1);
  OPEN_SYSTEMS.push(s);
  OPEN_SYSTEMS.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
}

/** The saved data bag of a system, created on first use. */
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

/** Sim.blockAt for open worlds: the first system that answers; "" when none does or the game has no open world. */
export function openBlockAt(g: Game, x: number, y: number): string {
  if (!g.spec.open) return "";
  for (const s of OPEN_SYSTEMS) {
    const b = s.blockAt?.(g, x, y);
    if (b !== undefined) return b;
  }
  return "";
}
