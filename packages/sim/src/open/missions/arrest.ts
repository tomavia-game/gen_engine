/**
 * Being arrested during a mission (issue #147). An arrest clears the wanted level and wakes the
 * player at a station, so an escape stage, whose goal is that the stars are gone, passed in the
 * same tick (clearing the stars signals the quest engine, which re-reads progress at once) and the
 * mission went on as if the player had got away. A mission about the law (one of its stages is an
 * escape, has a wanted-level fail or raises the wanted level) fails its current stage instead,
 * with the normal retry. Two steps, because the respawn between them puts the mode back to playing:
 * `holdOnArrest` before the stars clear (the stage cannot pass), `failOnArrest` after the respawn.
 */
import type { Quest } from "@gen/spec";
import type { Game } from "../../game";
import { questDef, stageOf, type StageData } from "./data";
import { failStage } from "./stages";

export const ARRESTED = "You were arrested.";

/** Does this mission involve the wanted level? */
export function aboutTheLaw(q: Quest): boolean {
  return q.stages.some(
    (st) => st.objective.type === "escape" || (st.fail ?? []).some((f) => f.kind === "wanted") || (st.begin ?? []).some((a) => a.do === "add_wanted"),
  );
}

/** Stage records of running missions about the law. */
function lawStages(g: Game): StageData[] {
  const out: StageData[] = [];
  if (!g.spec.open) return out;
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const qd = questDef(g, q.id);
    const s = stageOf(g, q.id);
    if (qd?.mission && s && !s.pending && aboutTheLaw(qd)) out.push(s);
  }
  return out;
}

/** Before the arrest clears the stars: the current stage of a mission about the law is marked, so it cannot pass. */
export function holdOnArrest(g: Game): void {
  for (const s of lawStages(g)) s.c.arrested = 1;
}

/** After the respawn that wakes the player: a marked stage fails. Returns whether one did. */
export function failOnArrest(g: Game): boolean {
  if (g.d.state.mode !== "playing") return false;
  for (const s of lawStages(g)) {
    if (!s.c.arrested) continue;
    failStage(g, s.quest, ARRESTED);
    return true;
  }
  return false;
}
