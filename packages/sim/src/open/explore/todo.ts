/**
 * G2: exploration in the free-roam list (OpenView.todo, tutorial/todo.ts): the hidden
 * things (stashes, notes, the collectible) still to find in the district the player is
 * in, pointing at the nearest. Secrets inside a building count for the district its door
 * stands in. Engine-written from the region's name; nothing in a game without explore.
 */
import { districtAt, placeInSentence, type TodoView } from "@gen/spec";
import type { Game } from "../../game";
import { knowledge } from "../../guide";
import { todoDist, type TodoSource } from "../tutorial/todo";
import { cache, ed, exploring } from "./data";

export const exploreTodo: TodoSource = (g: Game, here) => {
  if (!exploring(g)) return [];
  const c = cache(g);
  const a = c.open;
  if (!a || here.area !== a.id) return [];
  const district = districtAt(a, here.x, here.y);
  if (!district) return [];
  const found = new Set(ed(g).found);
  let left = 0;
  let best: { x: number; y: number; d: number } | null = null;
  for (const [area, list] of c.secrets) {
    // Where the secret is in the open area: itself, or the door of the building it is in.
    let at: { x: number; y: number } | null = null;
    if (area === a.id) at = null;
    else {
      const b = c.buildings[c.interiorOf.get(area) ?? -1];
      if (!b?.door) continue;
      at = b.door;
    }
    for (const s of list) {
      if (found.has(s.id)) continue;
      const p = at ?? s;
      if (districtAt(a, p.x, p.y) !== district) continue;
      left++;
      const d = Math.hypot(p.x - here.x, p.y - here.y);
      if (!best || d < best.d) best = { x: p.x, y: p.y, d };
    }
  }
  if (!left || !best) return [];
  const name = placeInSentence(knowledge(g).regionName(district));
  const things = left === 1 ? "1 hidden thing is" : `${left} hidden things are`;
  return [{
    id: `secret:${district}`, kind: "secret", title: "Hidden things",
    text: `${things} still to find in ${name}. Look for a glint.`,
    area: a.id, x: best.x, y: best.y, dist: todoDist(here, a.id, best.x, best.y),
  } satisfies TodoView];
};
