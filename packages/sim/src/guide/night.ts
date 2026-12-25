import type { GuideView, ObjectiveTarget } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { core } from "../open/core/data";
import { dayLength, sleepBlocker } from "../open/core/clock";
import { atShelter, carriedLight, nearestShelter, nightPressing, secondsToNight, sheltered, shelteredTonight } from "../open/core/night";

const BED_NEAR = 16;

const indefinite = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;

export function nightGuide(g: Game, step: GuideView | null): GuideView | null {
  if (!nightPressing(g)) return null;
  const p = g.player;
  const t = step?.target;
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
        reason: night ? "It is night, and enemies are coming out." : "Night is coming, and enemies come out then.",
        target: null, after,
      };
    }
    const target: ObjectiveTarget = { area: g.area.id, x: s.x, y: s.y, label: s.label };
    if (s.bed !== undefined) target.entity = s.bed;
    const view: GuideView = {
      instruction: night ? `It is night. Go back to ${s.label}.` : `Go back to ${s.label} before dark.`,
      reason: night ? "Enemies come out at night. Shelter or light protects you." : `Night falls in about ${untilNight(g)}, and enemies come out then.`,
      target, after,
    };
    if (light) view.how = `Or place ${indefinite(light.name)} where you stand and stay in its light.`;
    return view;
  }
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

function nearBed(g: Game): Entity | null {
  const p = g.player;
  let best: Entity | null = null;
  let bd = BED_NEAR * BED_NEAR;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "object" || !e.alive || e.gone || e.obj?.hidden || (e.variant !== "bed" && e.variant !== "safehouse")) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bd) (bd = d), (best = e);
  }
  return best;
}

function untilNight(g: Game): string {
  const left = secondsToNight(g, 24 / dayLength(g));
  return `${Math.max(10, Math.round(left / 10) * 10)} seconds`;
}
