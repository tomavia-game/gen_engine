/**
 * Sneaking (M1), as a person reading the stealth view would: hold Sneak on foot during a
 * stage that fails when someone sees the player (a `spotted` fail) while a watcher whose
 * sight cone shows is close enough to matter, and during a tail when the gap to the
 * target closes on the near edge (sneaking shrinks how close the target lets the player
 * come). Sneaking halves the walking speed (a walking tail target is faster than that),
 * so it is held only while it matters.
 *
 * Reads only what a player sees: the abilities, the current stage's fail lines, the
 * stealth view (watchers with their range, the tail's distance and near edge).
 */
import { STORY, type GameSpec, type SimState } from "@gen/spec";

/** Extra tiles beyond a watcher's sight range at which sneaking starts (it is slow to stop and start). */
const MARGIN = 3;

/** Should the player hold Sneak this tick while playing `quest`? */
export function sneakNow(spec: GameSpec, st: SimState, quest: string): boolean {
  if (st.mode !== "playing" || !st.player.abilities.includes("sneak")) return false;
  if (st.open?.vehicle) return false;
  const q = st.quests.find((x) => x.id === quest && x.state === "active");
  const stage = q ? spec.quests.find((x) => x.id === quest)?.stages[q.stage] : undefined;
  if (!stage) return false;
  const sv = st.open?.stealth;
  if (!sv) return false;
  // The near edge on foot, whether or not the player sneaks now (the view's own edge shrinks while sneaking).
  if (stage.objective.type === "tail") return sv.target !== undefined && (sv.dist ?? 99) < STORY.tail.near + 2;
  if (!(stage.fail ?? []).some((f) => f.kind === "spotted")) return false;
  const me = st.entities.find((e) => e.id === st.player.entity);
  if (!me) return false;
  return (sv.watchers ?? []).some((w) => Math.hypot(w.x - me.x, w.y - me.y) < Math.max(w.range, STORY.sight) + MARGIN);
}
