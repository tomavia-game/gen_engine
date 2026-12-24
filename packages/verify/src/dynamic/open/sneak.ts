import { STORY, type GameSpec, type SimState } from "@gen/spec";

const MARGIN = 3;

export function sneakNow(spec: GameSpec, st: SimState, quest: string): boolean {
  if (st.mode !== "playing" || !st.player.abilities.includes("sneak")) return false;
  if (st.open?.vehicle) return false;
  const q = st.quests.find((x) => x.id === quest && x.state === "active");
  const stage = q ? spec.quests.find((x) => x.id === quest)?.stages[q.stage] : undefined;
  if (!stage) return false;
  const sv = st.open?.stealth;
  if (!sv) return false;
  if (stage.objective.type === "tail") return sv.target !== undefined && (sv.dist ?? 99) < STORY.tail.near + 2;
  if (!(stage.fail ?? []).some((f) => f.kind === "spotted")) return false;
  const me = st.entities.find((e) => e.id === st.player.entity);
  if (!me) return false;
  return (sv.watchers ?? []).some((w) => Math.hypot(w.x - me.x, w.y - me.y) < Math.max(w.range, STORY.sight) + MARGIN);
}
