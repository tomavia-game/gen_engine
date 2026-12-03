/**
 * Lines said out loud: the `say` event and EntityView.say, shown for LIFE.saySeconds.
 * The timer lives on the entity (ai.sayT) so it saves with it; `tickSay` clears lines
 * whose time is up.
 */
import { LIFE } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export function say(g: Game, e: Entity, who: string, text: string): void {
  if (!text) return;
  e.say = text;
  e.ai.sayT = LIFE.saySeconds;
  g.emit({ t: "say", id: e.id, who, text });
}

/** Turn an entity to face a point (top view: dir and facing). */
export function face(e: Entity, x: number, y: number): void {
  const dx = x - e.x;
  const dy = y - e.y;
  if (dx * dx + dy * dy < 1e-6) return;
  e.dir = Math.atan2(dy, dx);
  if (Math.abs(dx) > 0.05) e.facing = dx > 0 ? 1 : -1;
}

/** Per tick: lines over heads fade after LIFE.saySeconds. */
export function tickSay(g: Game): void {
  for (const e of g.d.state.entities as Entity[]) {
    if (!e.say) continue;
    e.ai.sayT = (e.ai.sayT ?? 0) - g.dt;
    if (e.ai.sayT <= 0) {
      e.say = "";
      delete e.ai.sayT;
    }
  }
}
