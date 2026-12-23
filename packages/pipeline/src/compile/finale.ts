import { plural, type GameSpec } from "@gen/spec";
import { finaleUse, type FinaleUse } from "@gen/verify/finale";

type Spec = GameSpec;
type Action = Spec["rules"][number]["do"][number];

const SHOWN = new Set(["toast", "banner", "hint", "shake", "sound", "set_music", "set_weather", "set_lighting", "win"]);
const flagOf = (object: string) => `finale_${object}`;
const ruleOf = (object: string) => `finale_${object}_waits`;
const action = (a: Partial<Action> & { do: Action["do"] }): Action => ({ ref: "", n: 0, at: "", text: "", ...a }) as Action;

export const isFinaleGate = (o: Spec["objects"][number]): boolean => o.gate?.kind === "flag" && o.gate.ref === flagOf(o.id);

function sets(spec: Spec, object: string): boolean {
  return spec.quests.some((q) => q.stages.some((st) => st.then.some((a) => a.do === "set_flag" && a.ref === flagOf(object))));
}

function neededBefore(spec: Spec, use: FinaleUse, o: Spec["objects"][number]): boolean {
  const last = spec.quests[use.quest]!.stages.length - 1;
  const others = spec.quests.flatMap((q, qi) => q.stages.filter((_, si) => qi !== use.quest || si !== last).map((st) => st.objective));
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((x) => x.gate)];
  return others.some((x) => x.ref === o.id || x.to === o.id || (x.type === "activate" && !!x.ref && (o.id.startsWith(x.ref) || x.ref === o.type)))
    || (!!o.flag && gates.some((g) => g?.kind === "flag" && g.ref === o.flag))
    || (!!o.item && o.type === "chest" && (others.some((x) => x.ref === o.item) || gates.some((g) => g?.ref === o.item)))
    || spec.rules.some((r) => ((r.on === "interact" && r.ref === o.id) || (r.on === "flag_set" && !!o.flag && r.ref === o.flag)) && r.do.some((a) => !SHOWN.has(a.do)));
}

function waitText(spec: Spec, use: FinaleUse, name: string): string {
  const { type, ref, n } = spec.quests[use.quest]!.stages[use.after]!.objective;
  const item = type === "collect" ? spec.items.find((i) => i.id === ref)?.name : undefined;
  const boss = type === "defeat" ? spec.bosses.find((b) => b.id === ref)?.name : undefined;
  const bare = (s: string) => s.replace(/^the\s+/i, "");
  const first = item ? `Find the ${n > 1 ? plural(bare(item)) : bare(item)} first.` : boss ? `Defeat ${boss} first.` : "Finish your current step first.";
  return `The ${bare(name)} does not work yet. ${first}`;
}

function clear(spec: Spec): void {
  for (const o of spec.objects) {
    if (!isFinaleGate(o) && !sets(spec, o.id)) continue;
    if (isFinaleGate(o)) delete o.gate;
    for (const q of spec.quests) for (const st of q.stages) st.then = st.then.filter((a) => !(a.do === "set_flag" && a.ref === flagOf(o.id)));
    spec.rules = spec.rules.filter((r) => r.id !== ruleOf(o.id));
  }
}

export function gateFinale(spec: Spec, fix: (msg: string) => void): void {
  clear(spec);
  const use = finaleUse(spec);
  if (!use) return;
  const stage = spec.quests[use.quest]!.stages[use.after]!;
  for (const o of use.objects) {
    if (o.gate || o.hidden || !(o.type === "chest" || (o.type === "altar" && !o.item)) || neededBefore(spec, use, o)) continue;
    const flag = flagOf(o.id);
    stage.then.push(action({ do: "set_flag", ref: flag }));
    o.gate = { kind: "flag", ref: flag, n: 1 } as NonNullable<typeof o.gate>;
    if (o.type === "altar" && o.at && o.name) {
      spec.rules.push({
        id: ruleOf(o.id), on: "enter_landmark", ref: o.at, n: 0, if: [{ test: "flag", ref: flag, op: "not", n: 0 }],
        do: [action({ do: "toast", text: waitText(spec, use, o.name) })], once: true,
      } as Spec["rules"][number]);
    }
    fix(`object ${o.id}: the last step uses it, so it stays shut until "${stage.text}" is done`);
  }
}

export function keepFinaleGate(spec: Spec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const marked = spec.objects.filter((o) => isFinaleGate(o) || sets(spec, o.id));
  if (!marked.length || marked.every((o) => isFinaleGate(o) && settled(spec, o.id))) return;
  gateFinale(spec, fix);
}

function settled(spec: Spec, object: string): boolean {
  const use = finaleUse(spec);
  return !!use && use.objects.some((o) => o.id === object)
    && spec.quests[use.quest]!.stages[use.after]!.then.some((a) => a.do === "set_flag" && a.ref === flagOf(object));
}
