import type { Action, GameSpec, Issue, Objective } from "@gen/spec";
import { evaluateChecklist, namesPhrase } from "@gen/verify";
import { objectiveTargets } from "@gen/verify/solver/search";
import { GIVING_OBJECTS } from "@gen/verify/supply";
import { storyNeeds } from "../compile/cut-guards";
import { pruneDangling } from "../compile/prune";

type Quest = GameSpec["quests"][number];
type SpecObject = GameSpec["objects"][number];

const FAMILY = new Set(["activate", "destroy", "defend"]);
const NAME_MIN = 4;

const engineGoal = (id: string) => id.startsWith("c_engaging_");
const give = (ref: string): Action => ({ do: "give_item", ref, n: 1, at: "", text: "" }) as Action;
const flag = (ref: string): Action => ({ do: "set_flag", ref, n: 1, at: "", text: "" }) as Action;

export function stageNames(o: Objective, ob: Pick<SpecObject, "id" | "type">): boolean {
  if (o.ref === ob.id || o.to === ob.id || objectiveTargets(o, ob.id)) return true;
  return FAMILY.has(o.type) && !!o.ref && (ob.id.startsWith(`${o.ref}_`) || ob.type === o.ref);
}

export const isStoryQuest = (spec: GameSpec, q: Quest): boolean =>
  q.main || (spec.win.kind === "quest" && spec.win.ref === q.id) || q.mission?.kind === "story" || q.mission?.kind === "finale";

function reachable(spec: GameSpec): Set<string> {
  const seen = new Set([spec.start]);
  for (let size = 0; size !== seen.size; ) {
    size = seen.size;
    for (const r of spec.regions) if (seen.has(r.id)) for (const c of r.connections) seen.add(c.to);
    for (const o of spec.objects) if (o.type === "portal" && seen.has(o.region) && o.text) seen.add(o.text);
  }
  return seen;
}

function promiseLost(spec: GameSpec, rest: GameSpec): string {
  const cut: GameSpec = structuredClone(rest);
  pruneDangling(cut, () => {});
  const after = new Map(evaluateChecklist(cut).map((r) => [r.id, r.pass]));
  const lost = new Set(evaluateChecklist(spec).filter((r) => r.pass && after.get(r.id) === false).map((r) => r.id));
  return spec.brief.checklist.find((c) => !engineGoal(c.id) && lost.has(c.id))?.text ?? "";
}

export function neededFor(spec: GameSpec, id: string): string {
  const ob = spec.objects.find((o) => o.id === id);
  if (!ob) return "";
  const rest: GameSpec = { ...spec, objects: spec.objects.filter((o) => o !== ob) };
  const story = spec.quests.filter((q) => isStoryQuest(spec, q));
  for (const q of story) for (const st of q.stages) {
    if (!stageNames(st.objective, ob)) continue;
    const exact = st.objective.ref === id || st.objective.to === id;
    if (exact || rest.objects.filter((o) => stageNames(st.objective, o)).length < Math.max(1, st.objective.n)) return `quest ${q.id}`;
  }
  const held = { ...rest, quests: story };
  if (ob.item && GIVING_OBJECTS.has(ob.type) && storyNeeds(held, give(ob.item))) return `the story's ${ob.item}`;
  if (ob.flag && storyNeeds(held, flag(ob.flag))) return `the story's ${ob.flag}`;
  if (ob.type === "portal" && reachable(spec).has(ob.text) && !reachable(rest).has(ob.text)) return `the way to ${ob.text}`;
  const named = ob.name.trim().length >= NAME_MIN ? spec.brief.checklist.find((c) => !engineGoal(c.id) && namesPhrase(c.text, ob.name.trim())) : undefined;
  const promise = named?.text ?? promiseLost(spec, rest);
  return promise ? `the promise "${promise.replace(/[.!\s]+$/, "")}"` : "";
}

export function loosenObject(ob: SpecObject, issue: Issue): string {
  if (/^objects\[\d+\]\.item$/.test(issue.path)) {
    if (!ob.item) return "";
    const was = ob.item;
    ob.item = "";
    return `object ${ob.id}: no longer holds or takes ${was}`;
  }
  if (!ob.gate || /^objects\[\d+\]\.(?!gate\b)/.test(issue.path)) return "";
  const was = ob.gate;
  delete ob.gate;
  return `object ${ob.id}: no longer waits for ${was.kind} ${was.ref}`;
}

export function questNeeded(spec: GameSpec, q: Quest): boolean {
  const rest: GameSpec = { ...spec, quests: spec.quests.filter((x) => x !== q) };
  const story: GameSpec = { ...rest, quests: rest.quests.filter((x) => isStoryQuest(spec, x)) };
  if ([...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])].some((a) => storyNeeds(story, a))) return true;
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate), ...story.quests.flatMap((x) => x.mission?.requires ?? [])];
  return gates.some((g) => g?.kind === "quest" && g.ref === q.id) || !!promiseLost(spec, rest);
}

export function ruleNeeded(spec: GameSpec, r: GameSpec["rules"][number]): boolean {
  const story: GameSpec = { ...spec, rules: spec.rules.filter((x) => x.id !== r.id), quests: spec.quests.filter((x) => isStoryQuest(spec, x)) };
  return r.do.some((a) => storyNeeds(story, a));
}
