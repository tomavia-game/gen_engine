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
