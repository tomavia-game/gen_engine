/**
 * Instructions and targets for the city objectives, registered into the guide's
 * objective registry (guide/registry.ts):
 *
 *   job  not running  "Go to Gull Cabs in Harbor Row to start Cab Fares (0 of 3)."  (the job's place)
 *                     "Get in a Cab to start Cab Fares."  (the nearest one, when the job starts from its vehicle)
 *        running      the run's own step: "Drive the fare to Glass Plaza in the Glass Mile before 48 seconds run out (1 of 3)."
 *   buy  affordable   "Buy Harbor Loft at Harbor Loft in Harbor Row for 900 cash."  (its door)
 *        short        "Earn 340 more cash with Cab Fares at Gull Cabs in Harbor Row." with the reason
 *                     "Harbor Loft costs 900 cash; you have 560."
 */
import type { Objective } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Entity } from "../../entity";
import type { Plan, Planner, Spot } from "../../guide/plan";
import { OBJECTIVE_GUIDES } from "../../guide/registry";
import { rideWords } from "../../guide/ride";
import { capitalize, progressOf, sentence } from "../../guide/words";
import { openArea } from "../core";
import { currency, money } from "../crime";
import { city, jobDef, jobsOf } from "./data";
import { article, jobInstruction, jobOffer, jobPlace, jobTarget, kindOf, vehicleName } from "./jobs";
import { owns, priceOf, propertyDoor } from "./property";
import type { SideJob } from "@gen/spec";

const stripStop = (s: string) => s.trim().replace(/[.!]$/, "");

function curName(p: Planner): string {
  const id = currency(p.g);
  return p.g.spec.items.find((i) => i.id === id)?.name.toLowerCase() ?? "money";
}

/** The spot of a job's place, or of the nearest vehicle it starts from. */
function jobStartSpot(p: Planner, job: SideJob): { spot: Spot | null; text: string } {
  const g = p.g;
  const a = openArea(g);
  const at = jobPlace(g, job);
  if (at && a) {
    const spot = { area: a.id, x: at.x, y: at.y, label: at.name };
    if (jobOffer(g)?.id === job.id) return { spot, text: `Start ${job.name} here` };
    return { spot, text: `Go to ${at.name} ${p.c.where(a.id, at)} to start ${job.name}` };
  }
  if (job.vehicle && a) {
    let best: Entity | undefined;
    let bd = Infinity;
    for (const e of g.d.state.entities as Entity[]) {
      if (e.kind !== "vehicle" || e.ref !== job.vehicle || !e.alive || e.gone) continue;
      const d = (e.x - p.c.px) ** 2 + (e.y - p.c.py) ** 2;
      if (d < bd) (bd = d), (best = e);
    }
    const name = vehicleName(g, job.vehicle);
    if (jobOffer(g)?.id === job.id) return { spot: null, text: `Start ${job.name}` };
    const spot = best ? { area: g.area.id, x: best.x, y: best.y, entity: best.id, label: `the ${name}` } : null;
    return { spot, text: `${capitalize(rideWords(g, job.vehicle).getIn)} ${article(name)} to start ${job.name}` };
  }
  return { spot: null, text: `Start ${job.name}` };
}

function describeJob(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const g = p.g;
  if (!g.spec.open) return null;
  const run = city(g).run;
  const goal = Math.max(1, o.n);
  const have = q ? q.progress : 0;
  if (run && (!o.ref || run.job === o.ref)) {
    const t = jobTarget(g);
    const spot = t ? { area: t.area, x: t.x, y: t.y, entity: t.entity, label: t.label } : null;
    return { text: sentence(`${stripStop(jobInstruction(g))}${progressOf(have, goal)}`), reason: "", spot };
  }
  const job = (o.ref ? jobDef(g, o.ref) : jobsOf(g).find((j) => kindOf(j))) ?? null;
  if (!job) return null;
  const s = jobStartSpot(p, job);
  const plan = { text: sentence(`${s.text}${progressOf(have, goal)}`), reason: "", spot: s.spot };
  return s.spot ? p.go(plan) : plan;
}

function describeBuy(p: Planner, o: Objective): Plan | null {
  const g = p.g;
  const prop = g.spec.properties?.find((x) => x.id === o.ref);
  const a = openArea(g);
  if (!g.spec.open || !prop || !a) return null;
  const door = propertyDoor(g, prop);
  if (!door) return null;
  const spot: Spot = { area: a.id, x: door.x, y: door.y, label: door.name };
  const where = p.c.where(a.id, door);
  if (owns(g, prop.id)) return { text: sentence(`${prop.name} is yours`), reason: "", spot: null };
  const price = priceOf(prop);
  const have = money(g);
  const cur = curName(p);
  const at = door.name.toLowerCase() === prop.name.toLowerCase() ? where : `at ${door.name} ${where}`;
  if (have >= price) return p.go({ text: sentence(`Buy ${prop.name} ${at} for ${price} ${cur}`), reason: "", spot });
  const short = price - have;
  const reason = sentence(`${prop.name} costs ${price} ${cur}; you have ${have}`);
  // A job already running earns it: its own step is the way.
  if (city(g).run) {
    const t = jobTarget(g);
    const jspot = t ? { area: t.area, x: t.x, y: t.y, entity: t.entity, label: t.label } : null;
    return { text: sentence(`Earn ${short} more ${cur}. ${jobInstruction(g)}`), reason, spot: jspot };
  }
  const job =jobsOf(g).find((j) => kindOf(j) && jobPlace(g, j)) ?? jobsOf(g).find((j) => kindOf(j));
  if (job) {
    const jp = jobPlace(g, job);
    if (jp) {
      const jspot = { area: a.id, x: jp.x, y: jp.y, label: jp.name };
      // A job named for its place says the name once ("with Night Fares in Fishtown", issue #76).
      const jat = jp.name.toLowerCase() === job.name.toLowerCase() ? "" : ` at ${jp.name}`;
      return p.go({ text: sentence(`Earn ${short} more ${cur} with ${job.name}${jat} ${p.c.where(a.id, jp)}`), reason, spot: jspot });
    }
    return { text: sentence(`Earn ${short} more ${cur}: ${rideWords(g, job.vehicle).getIn} ${article(vehicleName(g, job.vehicle))} and start ${job.name}`), reason, spot: null };
  }
  return { text: sentence(`Earn ${short} more ${cur} from missions, then buy ${prop.name} ${at}`), reason, spot: null };
}

export function registerCityGuides(): void {
  OBJECTIVE_GUIDES.job = { describe: describeJob };
  OBJECTIVE_GUIDES.buy = { describe: describeBuy };
}
