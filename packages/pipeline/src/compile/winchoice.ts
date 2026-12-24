import { QUEST_STAGES_MAX, type GameSpec } from "@gen/spec";
import { afterWin, choiceNodes, finalChoices, flagUses, namesPhrase, startAfterWin } from "@gen/verify";
import { stepPhrase } from "../text/templates";
import { endEveryOption } from "./fates";

type Dialogue = GameSpec["dialogues"][number];
type Choice = Dialogue["nodes"][number]["choices"][number];
type Action = Choice["do"][number];
type Quest = GameSpec["quests"][number];

const ID_MAX = 40;
const act = (ref: string): Action => ({ do: "set_flag", ref, n: 0, at: "", text: "" }) as Action;
const setsFlag = (c: Choice) => c.do.some((a) => a.do === "set_flag" && a.ref);
const wins = (acts: readonly Action[]) => acts.some((a) => a.do === "win");

function pathToChoice(d: Dialogue, from: string): Dialogue["nodes"] {
  const out: Dialogue["nodes"] = [];
  for (let id = from; ;) {
    const n = d.nodes.find((x) => x.id === id);
    if (!n || out.includes(n)) return [];
    out.push(n);
    if (n.choices.length) return n.choices.length >= 2 ? out : [];
    id = n.next;
  }
}

function placeOf(spec: GameSpec, o: Quest["stages"][number]["objective"]): string {
  if (o.type === "talk") return spec.npcs.find((n) => n.id === o.ref)?.region ?? "";
  if (o.type !== "reach") return "";
  return spec.regions.find((r) => r.id === o.ref || r.landmarks.some((l) => l.id === o.ref))?.id ?? "";
}

function placeForChoice(spec: GameSpec, q: Quest, host: GameSpec["npcs"][number], said: string): number {
  const end = q.stages.length;
  const last = q.stages[end - 1]!.objective;
  const met = last.type === "talk" ? last.ref : last.type === "deliver" ? last.to : "";
  const target = spec.npcs.find((n) => n.id === met);
  if (!target || target === host || target.region === host.region || !namesPhrase(said, target.name)) return end;
  let at = end - 1;
  while (at > 0 && q.stages[at - 1]!.objective.type === "reach" && placeOf(spec, q.stages[at - 1]!.objective) === target.region) at--;
  return at;
}

/** Bring a choice written behind the winning quest, where nobody sees it, into that quest, with an ending for each option. */
export function settleChoiceAfterWin(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open || spec.win.kind !== "quest") return;
  const q = spec.quests.find((x) => x.id === spec.win.ref);
  if (!q || !afterWin(spec).length || finalChoices(spec).length) return;
  if (wins(q.stages[q.stages.length - 1]!.then) || spec.rules.some((r) => r.on === "quest_stage" && r.ref === q.id && wins(r.do))) return;
  const unopened = new Set(choiceNodes(spec).unopened);
  const found = spec.dialogues.flatMap((d, di) => {
    const host = spec.npcs.find((n) => n.dialogue === d.id);
    const starts = d.starts.map((s, si) => ({ s, path: startAfterWin(spec, di, si) === q.id ? pathToChoice(d, s.node) : [] }))
      .filter((x) => x.path.length && unopened.has(`${d.id}.${x.path[x.path.length - 1]!.id}`));
    return host && starts.length ? [{ di, host, start: starts[0]!.s, path: starts[0]!.path, starts: starts.length }] : [];
  });
  if (!found.length) return;
  const { di, host, start, path } = found[0]!;
  const id = spec.dialogues[di]!.id;
  const ask = path[path.length - 1]!;
  const deciding = ask.choices.filter(setsFlag);
  if (found.length > 1 || found[0]!.starts > 1 || deciding.length < 2 || !deciding.some((c) => !c.if.length)) {
    fix(`dialogue ${id}: a choice waits for ${q.id} to be done, which wins the game; left as it is`);
    return;
  }

  const s: GameSpec = structuredClone(spec);
  const quest = s.quests.find((x) => x.id === q.id)!;
  const uses = flagUses(s);
  const taken = new Set([...uses.sets, ...uses.reads].map((u) => u.flag));
  const freeFlag = (end: string) => { const base = `${q.id.slice(0, ID_MAX - end.length)}${end}`; let f = base; for (let k = 2; taken.has(f); k++) f = `${base.slice(0, ID_MAX - 3)}_${k}`; taken.add(f); return f; };
  const decided = freeFlag("_choice_made");
  const ready = freeFlag("_choice_open");
  const last = quest.stages[quest.stages.length - 1]!;
  const same = last.objective.type === "talk" && last.objective.ref === host.id;
  const at = placeForChoice(s, quest, host, path.map((n) => n.text).join(" "));
  const before = same ? at - 2 : at - 1;
  if (before < 0 || (!same && quest.stages.length >= QUEST_STAGES_MAX)) return;

  for (const c of s.dialogues[di]!.nodes.find((n) => n.id === ask.id)!.choices) if (setsFlag(c)) c.do.push(act(decided));
  const d = s.dialogues[di]!;
  const flag = (ref: string, op: "is" | "not") => ({ test: "flag", ref, op, n: 0 }) as (typeof start)["if"][number];
  const index = spec.dialogues[di]!.starts.indexOf(start);
  d.starts = [{ ...start, if: [flag(ready, "is"), flag(decided, "not")] }, ...d.starts.filter((_, i) => i !== index)];
  quest.stages[before]!.then.push(act(ready));
  const stage = { ...last, text: "", then: same ? last.then : [], objective: { type: "choice", ref: decided, to: "", n: 1 } } as typeof last;
  stage.text = stepPhrase(s, stage.objective);
  if (same) quest.stages[quest.stages.length - 1] = stage;
  else quest.stages.push(stage);

  endEveryOption(s, () => {});
  const ends = finalChoices(s);
  const answers = ends[0]?.options.filter((o) => o.setsStageFlag) ?? [];
  if (ends.length !== 1 || !ends[0]!.endsApart || answers.length < 2 || answers.some((o) => !o.ends)) {
    fix(`dialogue ${id}: a choice waits for ${q.id} to be done, which wins the game; left as it is`);
    return;
  }
  const stages = s.quests.find((x) => x.id === q.id)!.stages;
  if (!same && at < stages.length - 1) {
    stages.splice(at, 0, stages.pop()!);
    for (const r of s.rules) if (r.on === "quest_stage" && r.ref === q.id && r.n > at) r.n += 1;
  }
  spec.quests = s.quests;
  spec.dialogues = s.dialogues;
  spec.rules = s.rules;
  fix(`dialogue ${id}: the choice waited for ${q.id} to be done, which wins the game; it is now step ${same ? at : at + 1} of that quest, with an ending for each option`);
}
