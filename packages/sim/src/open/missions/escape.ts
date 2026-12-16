/**
 * The escape rule (#211, spec.meta.sim >= SIM_ESCAPE_ALIVE): an escape stage passes only when the player loses
 * the pursuit alive and free. A knockout clears the wanted level through the respawn (crime/system.ts) and an
 * arrest clears it before the respawn (city/busted.ts); both signal the quest engine, which re-read the escape's
 * progress at once and passed the stage. Under the rule:
 *
 * - the escape makes no progress while the player is down, after a respawn the stage did not begin with, or
 *   while an arrest is being carried out (`holdEscapes` marks the stage before the stars clear);
 * - the knockout or arrest fails the stage like a timed stage (stages.ts tickStages, deathFails), with Retry;
 * - the retry puts back the stars the stage began with before its begin actions run again, so a stage whose
 *   stars came from an earlier stage is not passed by retrying it with none.
 *
 * A game stored before the rule (meta.sim absent or below the constant) plays exactly as it was verified.
 */
import { SIM_ESCAPE_ALIVE, type QuestStage } from "@gen/spec";
import type { Game } from "../../game";
import { ACTION_IMPLS } from "../../logic";
import { core } from "../core";
import { missions, questDef, stageDef, type StageData } from "./data";
import { missionDeps } from "./deps";

export const ARRESTED = "You were arrested.";

/** The one place the rule is read: this game was proved under the escape rule. */
export const escapeAlive = (g: Game): boolean => (g.spec.meta.sim ?? 1) >= SIM_ESCAPE_ALIVE;

/** Does the escape rule hold this stage (an escape in a game proved under it)? */
export function escapeHeld(g: Game, st: QuestStage | undefined): boolean {
  return st?.objective.type === "escape" && escapeAlive(g);
}

/** May an escape stage's progress count now: the player is up, has not fallen since it began, and is not being arrested. */
export function escapeFree(g: Game, s: StageData): boolean {
  if (!escapeAlive(g)) return true;
  const c = core(g);
  return g.player.alive && !c.dying && c.respawns === s.respawns && !s.c.arrested;
}

/** An arrest is about to clear the stars (city/busted.ts): every running escape stage is marked, so it cannot pass on it. */
export function holdEscapes(g: Game): void {
  if (!escapeAlive(g)) return;
  const m = missions(g);
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const s = m.stages[q.id];
    if (s && !s.pending && escapeHeld(g, stageDef(g, q.id, q.stage)) && questDef(g, q.id)) s.c.arrested = 1;
  }
}

/** A new stage record: the stars it began with, kept across retries. */
export function noteStars(g: Game, s: StageData, old: StageData | undefined, retry: boolean, st: QuestStage): void {
  if (!escapeHeld(g, st)) return;
  s.c.stars = retry && old ? old.c.stars ?? 0 : missionDeps().wanted(g);
  if (retry) s.c.restore = 1;
}

/** Before a retried escape's begin actions run again: the stars it began with come back (once). */
export function restoreStars(g: Game, s: StageData): void {
  if (!s.c.restore) return;
  delete s.c.restore;
  const lack = (s.c.stars ?? 0) - missionDeps().wanted(g);
  const add = ACTION_IMPLS.add_wanted;
  if (lack > 0 && add) add(g, { do: "add_wanted", ref: "", n: lack, at: "", text: "" });
}
