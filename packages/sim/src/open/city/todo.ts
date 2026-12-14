/**
 * G2: city depth in the free-roam list (OpenView.todo, tutorial/todo.ts):
 *
 *   job       "Start Cab Fares at Gull Cabs in Harbor Row. Pays 120 for the first fare."
 *             side jobs with a place that could start now (no run, no mission in the way),
 *             the nearest two
 *   property  "Buy Harbor Loft in Harbor Row for 900 cash. It becomes a safehouse."
 *             places for sale the player can afford now, the nearest
 *
 * Nothing in a game without jobs or properties. Engine-written from spec names.
 */
import type { TodoView } from "@gen/spec";
import type { Game } from "../../game";
import { knowledge } from "../../guide";
import { Ctx } from "../../guide/places";
import { openArea } from "../core";
import { currency, money } from "../crime";
import { todoDist, type TodoSource } from "../tutorial/todo";
import { city, jobsOf, propertiesOf, usesCity } from "./data";
import { jobPlace, kindOf, missionBlocks, payFor } from "./jobs";
import { owns, priceOf, propertyDoor } from "./property";

export const cityTodo: TodoSource = (g: Game, here) => {
  if (!usesCity(g)) return [];
  const a = openArea(g);
  if (!a) return [];
  const d = city(g);
  const c = new Ctx(g, knowledge(g));
  const out: TodoView[] = [];
  const cur = g.spec.items.find((i) => i.id === currency(g))?.name.toLowerCase() ?? "money";
  if (!d.run) {
    const jobs: TodoView[] = [];
    for (const job of jobsOf(g)) {
      if (!kindOf(job) || missionBlocks(g, job.id)) continue;
      const at = jobPlace(g, job);
      if (!at) continue;
      const pay = payFor(job, 0);
      jobs.push({
        id: `job:${job.id}`, kind: "job", title: job.name,
        text: `Start ${job.name}${at.name.toLowerCase() === job.name.toLowerCase() ? "" : ` at ${at.name}`} ${c.where(a.id, at)}. The first one pays ${pay} ${cur}.`,
        area: a.id, x: at.x, y: at.y, dist: todoDist(here, a.id, at.x, at.y),
      });
    }
    out.push(...jobs.sort((x, y) => x.dist - y.dist).slice(0, 2));
  }
  const have = money(g);
  let best: TodoView | null = null;
  for (const p of propertiesOf(g)) {
    if (owns(g, p.id)) continue;
    const price = priceOf(p);
    if (price > have) continue;
    const door = propertyDoor(g, p);
    if (!door) continue;
    const at = door.name.toLowerCase() === p.name.toLowerCase() ? c.where(a.id, door) : `at ${door.name} ${c.where(a.id, door)}`;
    const v: TodoView = {
      id: `property:${p.id}`, kind: "property", title: `Buy ${p.name}`,
      text: `Buy ${p.name} ${at} for ${price} ${cur}.${p.safehouse ? " It becomes a safehouse where you heal and save." : ""}`,
      area: a.id, x: door.x, y: door.y, dist: todoDist(here, a.id, door.x, door.y),
    };
    if (!best || v.dist < best.dist) best = v;
  }
  if (best) out.push(best);
  return out;
};
