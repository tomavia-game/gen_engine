/**
 * The guide when night is pressing (open worlds with dangerous nights; open/core/night.ts).
 * From the dusk warning until the player has got to shelter, a step that leads away from
 * shelter waits behind one that keeps the player alive:
 *
 * - not yet at shelter: "Go back to Fennick's Clearing before dark." (or "It is night. Go
 *   back to ...") to the nearest shelter, home when it is about as near, with a carried
 *   light offered as the other way ("Or place a Torch where you stand and stay in its
 *   light."); with no shelter at all but a light in the pack, "Place a Torch here ...";
 * - at shelter with a bed near and sleeping allowed now: "Sleep in the bed until morning."
 *   (sleeping skips the night);
 * - otherwise, and once the player has been at shelter this evening (`shelteredTonight`),
 *   the step stands: a player who goes out into the dark after all is told the way, not
 *   sent back again and again, and a night (minutes long) never holds the story up.
 *
 * The mission step is kept as the first `after` line, so the player sees what waits. A step
 * whose target is itself sheltered (build the bed at home) is left alone, and so is
 * everything inside a building and in games without dangerous nights.
 */
import type { GuideView, ObjectiveTarget } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { core } from "../open/core/data";
import { dayLength, sleepBlocker } from "../open/core/clock";
import { atShelter, carriedLight, nearestShelter, nightPressing, secondsToNight, sheltered, shelteredTonight } from "../open/core/night";

/** A bed or safehouse this close to a sheltered player is offered for the night. */
const BED_NEAR = 16;

const indefinite = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;

/** The guide line before the step, or null when the step can stand. */
export function nightGuide(g: Game, step: GuideView | null): GuideView | null {
  if (!nightPressing(g)) return null;
  const p = g.player;
  const t = step?.target;
  // The step keeps the player at shelter (or is about this building): nothing to add.
  if (t && t.area === g.area.id && sheltered(g, t.x, t.y)) return null;
  const night = core(g).phase === "night";
  const after = step?.instruction ? [step.instruction] : [];
  const light = carriedLight(g);
  if (!shelteredTonight(g) && !atShelter(g, p.x, p.y)) {
    const s = nearestShelter(g, p.x, p.y);
    if (!s) {
      if (!light) return null;
      return {
        instruction: `Place ${indefinite(light.name)} here and stay in its light until morning.`,
        reason: night ? "It is night, and the dark is dangerous." : "Night is coming, and the dark is dangerous.",
        target: null, after,
      };
    }
    const target: ObjectiveTarget = { area: g.area.id, x: s.x, y: s.y, label: s.label };
    if (s.bed !== undefined) target.entity = s.bed;
    const view: GuideView = {
      instruction: night ? `It is night. Go back to ${s.label}.` : `Go back to ${s.label} before dark.`,
      reason: night ? "The dark is dangerous: shelter and light keep you safe." : `Night falls in about ${untilNight(g)}, and the dark is dangerous.`,
      target, after,
    };
    if (light) view.how = `Or place ${indefinite(light.name)} where you stand and stay in its light.`;
    return view;
  }
  // At shelter: a bed near it skips the night. Otherwise the step stands.
  if (!sheltered(g, p.x, p.y)) return null;
  const bed = (g.spec.open?.clock.sleep ?? true) && !sleepBlocker(g) ? nearBed(g) : null;
  if (!bed) return null;
  return {
    instruction: "Sleep in the bed until morning.",
    reason: "Sleeping skips the night and saves your game.",
    target: { area: g.area.id, x: bed.x, y: bed.y, label: "the bed", entity: bed.id },
    how: "Walk up to the bed and press {interact}.",
    after,
  };
}

/** The nearest live bed or safehouse within BED_NEAR. */
function nearBed(g: Game): Entity | null {
  const p = g.player;
  let best: Entity | null = null;
  let bd = BED_NEAR * BED_NEAR;
  for (const e of g.d.state.entities as Entity[]) {
    // A hidden bed (a secret not yet revealed) takes no press: offering it held a night-time player at it for good
    // (ice-shelf, study round A: a bunk written hidden beside the bed the player built).
    if (e.kind !== "object" || !e.alive || e.gone || e.obj?.hidden || (e.variant !== "bed" && e.variant !== "safehouse")) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bd) (bd = d), (best = e);
  }
  return best;
}

/** "40 seconds" until night, rounded to ten. */
function untilNight(g: Game): string {
  const left = secondsToNight(g, 24 / dayLength(g));
  return `${Math.max(10, Math.round(left / 10) * 10)} seconds`;
}
