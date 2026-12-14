/**
 * G2: life in the free-roam list (OpenView.todo, tutorial/todo.ts):
 *
 *   event      the street event in progress, with its card text ("A thief is robbing
 *              someone. Stop him.") at its place
 *   companion  "Mara Quell can come with you and help. Walk up to them and pick "Ask Mara Quell to come along" ..."  each character
 *              who may join now (Companion.after done, not following yet), where they stand
 *
 * Nothing in a game without the life block. Engine-written from spec names.
 */
import type { TodoView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { todoDist, type TodoSource } from "../tutorial/todo";
import { hasLife, life } from "./data";
import { EVENTS, eventLabel } from "./events";
import { npcName } from "./texts";

/** Characters who may be asked along now, mirrored from nearby.ts `recruitable`. */
function askable(g: Game): string[] {
  const d = life(g);
  if (d.comps.length >= 4) return [];
  return (g.spec.open?.life?.companions ?? [])
    .filter((c) => c.after && !d.comps.some((x) => x.npc === c.npc) && g.d.quests.find((q) => q.id === c.after)?.state === "done")
    .map((c) => c.npc);
}

export const lifeTodo: TodoSource = (g: Game, here) => {
  if (!hasLife(g) || !g.d.ow?.life) return [];
  const d = life(g);
  const out: TodoView[] = [];
  const ev = d.evt;
  if (ev && g.area.open) {
    const impl = EVENTS[ev.kind];
    out.push({
      id: `event:${ev.kind}`, kind: "event", title: eventLabel(ev.kind),
      text: impl ? impl.text(g, ev) : "Something is happening nearby.",
      area: g.area.id, x: ev.x, y: ev.y, dist: todoDist(here, g.area.id, ev.x, ev.y),
    });
  }
  for (const npc of askable(g)) {
    const e = (g.d.state.entities as Entity[]).find((x) => x.kind === "npc" && x.ref === npc && x.alive && !x.gone);
    let pt: { area: string; x: number; y: number } | null = e ? { area: g.area.id, x: e.x, y: e.y } : null;
    if (!pt) {
      for (const aid in g.world.areas) {
        const sp = g.world.areas[aid]!.spawns.find((s) => s.kind === "npc" && s.ref === npc);
        if (sp) (pt = { area: aid, x: sp.x, y: sp.y });
        if (pt) break;
      }
    }
    if (!pt) continue;
    const name = npcName(g, npc);
    // Someone with words or a shop is talked to with Interact; asking along is then the second act.
    const def = g.spec.npcs.find((n) => n.id === npc);
    // With words or a shop the asking is one of the choices beside them, and which key it gets depends on what else
    // is in reach (a property or a job sign takes the first keys): the line names the choice, which shows its key.
    const how = def && (def.dialogue || def.shop.length) ? `pick "Ask ${name} to come along" from the choices shown beside them` : "press {interact} to ask";
    out.push({
      id: `companion:${npc}`, kind: "companion", title: `Ask ${name} along`,
      text: `${name} can come with you and help. Walk up to them and ${how}.`,
      area: pt.area, x: pt.x, y: pt.y, dist: todoDist(here, pt.area, pt.x, pt.y),
    });
  }
  return out;
};
