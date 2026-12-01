/**
 * Save points (docs/OPENWORLD.md, "Saving"). The sim only says when: it emits `save` with
 * a label for the continue screen at safehouses, beds, mission completion (S5 calls
 * `emitSave`) and every OPEN.autosaveSeconds of play; the runtime then calls Sim.save()
 * and writes a SaveGame. `Sim.save()` already includes g.d.ow, and the core's load hook
 * rebuilds every open-world cache from it.
 */
import { OPEN } from "@gen/spec";
import type { Game } from "../../game";
import { core } from "./data";
import { currentRegion } from "./district";

/** "Day 3, Harbor Row, 4 of 6 story missions" (story missions only when the game has them). */
export function saveLabel(g: Game): string {
  const c = core(g);
  const region = currentRegion(g);
  const name = g.spec.regions.find((r) => r.id === region)?.name ?? "";
  const parts = [`Day ${c.day}`];
  if (name) parts.push(name);
  const story = g.spec.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale"));
  if (story.length) {
    const done = story.filter((q) => g.d.quests.find((x) => x.id === q.id)?.state === "done").length;
    parts.push(`${done} of ${story.length} story missions`);
  }
  return parts.join(", ");
}

/** Emit a save point now. */
export function emitSave(g: Game): void {
  core(g).saved = g.d.playTime;
  g.emit({ t: "save", label: saveLabel(g) });
}

/** Per playing tick: the periodic save point, never mid-fight with a boss or while dead. */
export function tickAutosave(g: Game): void {
  const c = core(g);
  if (g.d.playTime - c.saved < OPEN.autosaveSeconds) return;
  if (!g.player.alive || g.d.bossId || g.d.state.mode !== "playing") return;
  emitSave(g);
}
