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
  if (run && (!h.o?.ref || run.job === h.o.ref)) return "Press {option} on foot to stop the job.";
  const def = h.o?.ref ? jobDef(g, h.o.ref) : undefined;
  if (def && !def.at && def.vehicle) {
    const w = rideWords(g, def.vehicle);
    return `${capitalize(w.getIn)} the ${w.noun} and press {option}.`;
  }
  return "Press {option} at the sign.";
}

export function registerCityHow(): void {
  registerTodoSource(cityTodo);
  registerHow("job", job);
  registerHow("buy", () => "Press {option} at its door.");
  registerHow("step:earn", () => "Side jobs pay: {option} at a job's sign.");
}
