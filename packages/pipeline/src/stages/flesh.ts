import { fleshPlan, streetsSchema, wildSchema, writesStreets, writesWild, type FleshPlan, type StreetsOut, type WildOut } from "../authoring/flesh";
import { fleshSystem, fleshUser, type FleshPart } from "../prompts/flesh";
import { budgetOf } from "../util/budget";
import { writeTimeout } from "./design";
import { timed, type Run } from "./context";

export function runFleshPlan(run: Run): FleshPlan | null {
  return run.open ? fleshPlan(run.open, run.axes) : null;
}

async function part<T>(run: Run, name: FleshPart, plan: FleshPlan, briefJson: string, plans: string): Promise<T | null> {
  const schema = name === "streets" ? streetsSchema(plan) : wildSchema(plan);
  try {
    return await timed(run, name, () =>
      run.models.json<T>({
        role: "mid", label: name, system: fleshSystem(name), user: fleshUser(run.prompt, run.axes, briefJson, plans, name, plan), schema: schema.json, schemaName: name,
        effort: "low", maxTokens: 12000, timeoutMs: writeTimeout(run, budgetOf(run).openPartMs),
      }),
    );
  } catch (err) {
    run.log(`[${name}] failed: ${String((err as Error).message).slice(0, 200)}`);
    run.notes.push(`open-world ${name} part failed; code defaults used`);
    return null;
  }
}

export async function stageFlesh(run: Run, briefJson: string, plans: string): Promise<{ streets: StreetsOut | null; wild: WildOut | null }> {
  const plan = runFleshPlan(run);
  if (!plan) return { streets: null, wild: null };
  const [streets, wild] = await Promise.all([
    writesStreets(plan) ? part<StreetsOut>(run, "streets", plan, briefJson, plans) : Promise.resolve(null),
    writesWild(plan) ? part<WildOut>(run, "wild", plan, briefJson, plans) : Promise.resolve(null),
  ]);
  return { streets, wild };
}
