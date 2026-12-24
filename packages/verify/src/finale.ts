import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { objectiveTargets } from "./solver/search";

type Spec = GameSpec;
type SpecObject = Spec["objects"][number];

export const GATED_USE: ReadonlySet<string> = new Set(["altar", "chest", "portal", "door"]);

export interface FinaleUse {
  quest: number;
  after: number;
  objects: SpecObject[];
}

export function finaleUse(spec: Spec): FinaleUse | null {
  if (spec.open || spec.win.kind !== "quest") return null;
  const quest = spec.quests.findIndex((q) => q.id === spec.win.ref);
  const stages = spec.quests[quest]?.stages ?? [];
  const last = stages[stages.length - 1]?.objective;
  if (!last || last.type !== "activate") return null;
  if (stages.slice(0, -1).some((st) => st.objective.type === "activate" && st.objective.ref === last.ref)) return null;
  const objects = spec.objects.filter((o) => objectiveTargets(last, o.id) || o.type === last.ref);
  if (!objects.length) return null;
  const beside = new Set(objects.flatMap((o) => [o.at, o.region]).filter(Boolean));
  for (let after = stages.length - 2; after >= 0; after--) {
    const o = stages[after]!.objective;
    if (o.type !== "reach" || !beside.has(o.ref)) return { quest, after, objects };
  }
  return null;
}

function openRegions(spec: Spec): Set<string> {
  const seen = new Set([spec.start]);
  for (let size = 0; size !== seen.size; ) {
    size = seen.size;
    for (const r of spec.regions) for (const c of r.connections) {
      if (c.gate) continue;
      if (seen.has(r.id)) seen.add(c.to);
      else if (seen.has(c.to)) seen.add(r.id);
    }
  }
  return seen;
}

export function finaleEarly(spec: Spec): { use: FinaleUse; objects: SpecObject[] } | null {
  const use = finaleUse(spec);
  if (!use) return null;
  const open = openRegions(spec);
  const objects = use.objects.filter((o) => open.has(o.region) && !o.hidden && !(o.type === "altar" && o.item) && !(o.gate && GATED_USE.has(o.type)));
  const stages = spec.quests[use.quest]!.stages;
  return objects.length && objects.length >= Math.min(use.objects.length, stages[stages.length - 1]!.objective.n) ? { use, objects } : null;
}

export function checkFinale(ctx: Ctx): void {
  const early = finaleEarly(ctx.spec);
  if (!early) return;
  const { use } = early;
  const stages = ctx.spec.quests[use.quest]!.stages;
  const names = early.objects.map((o) => o.name || o.id).join(", ");
  ctx.add("finale.early", `quests[${use.quest}].stages[${stages.length - 1}].objective`,
    `${names} can be used before "${stages[use.after]!.text}" is done. The last step counts that use, so the game then ends the moment the step before it passes, wherever the player is.`,
    "Give the object a flag gate that the step before sets (an altar and a chest respect a gate; a switch and a torch do not).");
}
