/**
 * Object types of the open core: `safehouse` and `bed` (OBJECT_TYPES). Both heal, set
 * the respawn point and save; in the evening or at night (CLOCK.sleepFrom..sleepUntil)
 * with no enemy within CLOCK.sleepClear they put the player to sleep until CLOCK.wake.
 * S4 places beds as blocks whose `object` is "bed": the same implementation runs.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import { setCheckpoint } from "../../modes";
import type { ObjectImpl } from "../../objects";
import { rememberRest, sleepBlocker, startSleep } from "./clock";
import { emitSave } from "./save";

function rest(g: Game, e: Entity, sleepFirst: boolean): void {
  g.emit({ t: "object", id: e.id, ref: e.ref, type: e.variant, state: "use", x: e.x, y: e.y });
  g.signal("interact", e.ref, 0);
  if (!g.spec.open) {
    // Outside open worlds a safehouse is a campfire-like checkpoint.
    setCheckpoint(g, e.x, e.y, true);
    return;
  }
  const why = sleepFirst ? sleepBlocker(g) : "x";
  if (!why) {
    startSleep(g);
    return;
  }
  setCheckpoint(g, e.x, e.y, true);
  rememberRest(g, e.x, e.y);
  emitSave(g);
  // A bed that cannot be slept in now says why; a safehouse just saves.
  if (sleepFirst && e.variant === "bed") g.emit({ t: "hint", about: "sleep", text: why });
  else g.emit({ t: "toast", text: "Game saved" });
}

export const CORE_OBJECTS: Record<string, ObjectImpl> = {
  safehouse: {
    init(_g, e) {
      setAnim(e, "idle");
    },
    canUse: () => true,
    use: (g, e) => rest(g, e, true),
  },
  bed: {
    init(_g, e) {
      setAnim(e, "idle");
    },
    canUse: () => true,
    use: (g, e) => rest(g, e, true),
  },
};
