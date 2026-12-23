import { OPEN } from "@gen/spec";
import type { Game } from "../../game";
import { core } from "./data";
import { currentRegion } from "./district";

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

export function emitSave(g: Game): void {
  core(g).saved = g.d.playTime;
  g.emit({ t: "save", label: saveLabel(g) });
}

export function tickAutosave(g: Game): void {
  const c = core(g);
  if (g.d.playTime - c.saved < OPEN.autosaveSeconds) return;
  if (!g.player.alive || g.d.bossId || g.d.state.mode !== "playing") return;
  emitSave(g);
}
