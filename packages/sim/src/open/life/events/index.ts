/**
 * Street events (docs/FLESHOUT.md, L1): the scheduler and the table of kinds.
 *
 * One event at a time. With spec.open.life.events > 0 the scheduler tries to start one
 * of `eventKinds` every LIFE.eventEvery[tier] seconds of play in the open area, never
 * within LIFE.eventQuiet seconds of the last one ending, never during a timed, chase,
 * race, tail or escort mission stage, never while the player stands in a safe place.
 * The event takes place LIFE.eventMin or more tiles away, out of sight (and, when it
 * brings hostiles, where `hostileSpawnOk` allows), and ends by itself after
 * LIFE.eventSeconds. Events are never needed for progress: the bots ignore them, and a
 * respawn or an area change simply ends the one in progress.
 */
import { LIFE, type WorldEventView } from "@gen/spec";
import type { Game } from "../../../game";
import { core, inSafeZone } from "../../core";
import { stageDef, stageOf } from "../../missions/data";
import { life, type EventRec } from "../data";
import { AMBUSH } from "./ambush";
import { disband, eventPoint, sweepLeftovers, type EventImpl } from "./kit";
import { MUGGING } from "./mugging";
import { STRANDED } from "./stranded";
import { SUPPLY_DROP } from "./supply";
import { TRADER } from "./trader";

/** The kinds this package ships (WORLD_EVENT_IMPLS). */
export const EVENTS: Record<string, EventImpl> = {
  mugging: MUGGING,
  ambush: AMBUSH,
  supply_drop: SUPPLY_DROP,
  trader: TRADER,
  stranded: STRANDED,
};

export const eventEvery = (tier: number): number => LIFE.eventEvery[Math.max(1, Math.min(5, tier)) - 1]!;

/** Objectives during which nothing may start: they are timed or need the player's full attention. */
const BUSY = new Set(["escort", "tail", "chase", "race"]);

export function busyStage(g: Game): boolean {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const st = stageDef(g, q.id, q.stage);
    if (!st) continue;
    if (BUSY.has(st.objective.type)) return true;
    const rec = stageOf(g, q.id);
    if (rec && rec.limit > 0) return true;
  }
  return false;
}

/** Start an event of `kind` near the player now (scheduler, action, injection). */
export function startEvent(g: Game, kind: string): boolean {
  const impl = EVENTS[kind];
  if (!impl || !g.area.open || impl.unfit(g.spec)) return false;
  const d = life(g);
  if (d.evt) finishEvent(g, "missed");
  const pt = eventPoint(g, impl.hostile);
  if (!pt) return false;
  const ev: EventRec = { kind, x: pt.x, y: pt.y, t: LIFE.eventSeconds, st: "", ids: [], n: {}, s: {} };
  if (!impl.start(g, ev)) {
    for (const id of ev.ids) {
      const e = g.get(id);
      if (e) g.remove(e);
    }
    return false;
  }
  d.evt = ev;
  g.emit({ t: "world_event", kind, state: "start", text: impl.text(g, ev), x: round(ev.x), y: round(ev.y) });
  return true;
}

export function finishEvent(g: Game, how: "done" | "missed"): void {
  const d = life(g);
  const ev = d.evt;
  if (!ev) return;
  const impl = EVENTS[ev.kind];
  impl?.end?.(g, ev, how);
  disband(g, ev, d.leftovers);
  d.evt = null;
  d.quiet = 0;
  const tier = g.spec.open?.life?.events ?? 0;
  d.evtT = tier > 0 ? eventEvery(tier) : -1;
  const text = impl ? (how === "done" ? impl.doneText(g, ev) : impl.missedText(g, ev)) : "";
  g.emit({ t: "world_event", kind: ev.kind, state: how, text, x: round(ev.x), y: round(ev.y) });
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Per playing tick in the open area (games with the life block). */
export function tickEvents(g: Game): void {
  const d = life(g);
  sweepLeftovers(g, d.leftovers);
  const ev = d.evt;
  if (ev) {
    ev.t -= g.dt;
    const impl = EVENTS[ev.kind];
    const res = impl ? impl.tick(g, ev) : "missed";
    if (res !== "run") finishEvent(g, res);
    else if (ev.t <= 0) finishEvent(g, impl?.timeout?.(g, ev) ?? "missed");
    return;
  }
  const lf = g.spec.open?.life;
  const tier = lf?.events ?? 0;
  const kinds = (lf?.eventKinds ?? []).filter((k) => EVENTS[k] && !EVENTS[k]!.unfit(g.spec));
  if (tier <= 0 || !kinds.length) return;
  d.quiet += g.dt;
  if (d.evtT < 0) d.evtT = eventEvery(tier);
  d.evtT -= g.dt;
  if (d.evtT > 0 || d.quiet < LIFE.eventQuiet) return;
  const p = g.player;
  if (!p.alive || core(g).dying || busyStage(g) || inSafeZone(g, p.x, p.y)) return;
  const kind = kinds[Math.floor(g.rand() * kinds.length) % kinds.length]!;
  // A failed try (no room out of sight right now) tries again a few seconds later.
  d.evtT = startEvent(g, kind) ? eventEvery(tier) : 5;
}

export function eventView(g: Game): WorldEventView | null {
  const ev = g.d.ow?.life ? life(g).evt : null;
  if (!ev) return null;
  const impl = EVENTS[ev.kind];
  return { kind: ev.kind, text: impl ? impl.text(g, ev) : "", x: round(ev.x), y: round(ev.y), timeLeft: Math.max(0, Math.round(ev.t * 10) / 10) };
}

export function eventLabel(kind: string): string {
  return EVENTS[kind]?.label ?? kind;
}
