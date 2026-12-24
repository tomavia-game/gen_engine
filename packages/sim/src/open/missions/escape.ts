import { SIM_ESCAPE_ALIVE, type QuestStage } from "@gen/spec";
import type { Game } from "../../game";
import { ACTION_IMPLS } from "../../logic";
import { core } from "../core";
import { missions, questDef, stageDef, type StageData } from "./data";
import { missionDeps } from "./deps";

export const ARRESTED = "You were arrested.";

export const escapeAlive = (g: Game): boolean => (g.spec.meta.sim ?? 1) >= SIM_ESCAPE_ALIVE;

export function escapeHeld(g: Game, st: QuestStage | undefined): boolean {
  return st?.objective.type === "escape" && escapeAlive(g);
}

export function escapeFree(g: Game, s: StageData): boolean {
  if (!escapeAlive(g)) return true;
  const c = core(g);
  return g.player.alive && !c.dying && c.respawns === s.respawns && !s.c.arrested;
}

export function holdEscapes(g: Game): void {
  if (!escapeAlive(g)) return;
  const m = missions(g);
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const s = m.stages[q.id];
    if (s && !s.pending && escapeHeld(g, stageDef(g, q.id, q.stage)) && questDef(g, q.id)) s.c.arrested = 1;
  }
}

export function noteStars(g: Game, s: StageData, old: StageData | undefined, retry: boolean, st: QuestStage): void {
  if (!escapeHeld(g, st)) return;
  s.c.stars = retry && old ? old.c.stars ?? 0 : missionDeps().wanted(g);
  if (retry) s.c.restore = 1;
}

export function restoreStars(g: Game, s: StageData): void {
  if (!s.c.restore) return;
  delete s.c.restore;
  const lack = (s.c.stars ?? 0) - missionDeps().wanted(g);
  const add = ACTION_IMPLS.add_wanted;
  if (lack > 0 && add) add(g, { do: "add_wanted", ref: "", n: lack, at: "", text: "" });
}
