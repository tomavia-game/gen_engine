/**
 * G2: the `how` lines of city depth (guide/how.ts, GuideView.how) for the `job` and `buy`
 * objectives and the "Earn n more" step the buy guide writes. A job starts, and a place is
 * bought, with the prompt's second control ({option}: T on a keyboard, X on a pad, the
 * button on touch); the prompt at the sign shows the same control.
 */
import type { HowCtx } from "../../guide/registry";
import { registerHow } from "../../guide/registry";
import { rideWords } from "../../guide/ride";
import { capitalize } from "../../guide/words";
import { registerTodoSource } from "../tutorial/todo";
import { city, jobDef } from "./data";
import { cityTodo } from "./todo";

function job(h: HowCtx): string {
  const g = h.g;
  const run = city(g).run;
  if (run && (!h.o?.ref || run.job === h.o.ref)) return "Follow each step to its marker. Press {option} on foot to stop the job.";
  const def = h.o?.ref ? jobDef(g, h.o.ref) : undefined;
  if (def && !def.at && def.vehicle) {
    const w = rideWords(g, def.vehicle);
    return `${capitalize(w.getIn)} the ${w.noun} and press {option} to start the job, then follow each step to its marker.`;
  }
  return "Stand at the sign and press {option} to start the job, then follow each step to its marker.";
}

/** The how lines and the free-roam source of city depth (one line in register.ts). */
export function registerCityHow(): void {
  registerTodoSource(cityTodo);
  registerHow("job", job);
  registerHow("buy", () => "Stand at its door and press {option} to buy it.");
  registerHow("step:earn", () => "Side jobs and missions pay. Press {option} at a job's sign to start one.");
}
