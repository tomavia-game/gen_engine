import { QUEST_STAGES_MAX, type GameSpec } from "@gen/spec";
import { stepPhrase } from "../text/templates";

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];
type Choice = Node["choices"][number];
type Action = Node["do"][number];
type Npc = GameSpec["npcs"][number];

const ACCUSING = /\b(accus\w*|thief|culprit|killer|murderer|guilty|suspect|who did it|who took|who stole|who killed|did this|name the|name them)\b/i;
export const ADOPT_LINE = "The accusation is now the last step of the quest";
const MAX_NAMES = 3;
const ACTION_TEXT_MAX = 120;

const act = (a: Partial<Action> & { do: string }): Action => ({ ref: "", n: 0, at: "", text: "", ...a }) as Action;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const names = (text: string, n: Npc) => !!norm(n.name) && ` ${norm(text)} `.includes(` ${norm(n.name)} `);

export function otherPages(d: Dialogue, node: Node): Node[] {
  for (const root of d.nodes) {
    const pages = pagesOf(d, root);
    if (pages.length > 1 && pages.includes(node)) return pages.filter((p) => p !== node);
  }
  return [];
}

export interface Naming {
  d: Dialogue;
  pages: Node[];
  options: { c: Choice; npc: Npc }[];
}

export function pagesOf(d: Dialogue, root: Node): Node[] {
  const pages = [root];
  for (;;) {
    const link = pages[pages.length - 1]!.choices.find((c) => !c.do.length && c.next.startsWith(`${root.id.slice(0, 36)}_`) && !pages.some((p) => p.id === c.next));
    const next = link && d.nodes.find((n) => n.id === link.next);
    if (!next) return pages;
    pages.push(next);
  }
}

export function namingQuestions(spec: GameSpec): Naming[] {
  const out: Naming[] = [];
  for (const d of spec.dialogues) {
    if (!spec.npcs.some((n) => n.dialogue === d.id)) continue;
    const paged = new Set<string>();
    for (const root of d.nodes) {
      if (paged.has(root.id) || root.choices.length < 2) continue;
      const pages = pagesOf(d, root);
      const isLink = (c: Choice) => !c.do.length && pages.some((p) => p.id === c.next);
      const all = pages.flatMap((p) => p.choices.filter((c) => !isLink(c)));
      const options = all.map((c) => ({ c, npc: spec.npcs.find((n) => names(c.text, n)) })).filter((o): o is { c: Choice; npc: Npc } => !!o.npc);
      if (options.length < 3 || options.length !== all.length || new Set(options.map((o) => o.npc.id)).size !== options.length) continue;
      if (!ACCUSING.test(root.id.replace(/_/g, " ")) && !ACCUSING.test(root.text) && !all.some((c) => ACCUSING.test(c.text))) continue;
      pages.slice(1).forEach((p) => paged.add(p.id));
      out.push({ d, pages, options });
    }
  }
  return out;
}

export function adoptAccusation(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const q = (spec.win.kind === "quest" ? spec.quests.find((x) => x.id === spec.win.ref) : undefined) ?? spec.quests.find((x) => x.main);
  if (!q || !q.stages.length || q.stages.length >= QUEST_STAGES_MAX || q.stages.some((s) => s.objective.type === "choice")) return;
  const asked = namingQuestions(spec);
  if (asked.length !== 1) return;
  const { d, pages, options } = asked[0]!;
  const root = pages[0]!;
  const host = spec.npcs.find((n) => n.dialogue === d.id)!;

  const byNext = new Map<string, number>();
  for (const o of options) byNext.set(o.c.next, (byNext.get(o.c.next) ?? 0) + 1);
  const odd = byNext.size === 2 ? options.filter((o) => byNext.get(o.c.next) === 1) : [];
  let right = odd.length === 1 ? odd[0] : undefined;
  let added = false;
  if (!right) {
    const cast = spec.npcs.filter((n) => n.id !== host.id && n.dialogue);
    const inWin = cast.filter((n) => names(spec.win.text ?? "", n));
    const culprit = inWin.length === 1 ? inWin[0] : undefined;
    right = culprit && options.find((o) => o.npc.id === culprit.id);
    if (!right && culprit && options.every((o) => byNext.size === 1 && o.npc.id !== culprit.id)) {
      const model = options[0]!;
      const at = model.c.text.toLowerCase().indexOf(model.npc.name.toLowerCase());
      const text = at >= 0 ? `${model.c.text.slice(0, at)}${culprit.name}${model.c.text.slice(at + model.npc.name.length)}` : `Name ${culprit.name}`;
      const pointed = new Set(d.nodes.flatMap((n) => [n.next, ...n.choices.map((c) => c.next)]).concat(d.starts.map((s) => s.node)));
      const line = d.nodes.find((n) => !pointed.has(n.id) && !n.choices.length && names(n.text, culprit));
      right = { c: { text: text.slice(0, 80), next: line?.id ?? "end", if: [], do: [] } as Choice, npc: culprit };
      options.push(right);
      added = true;
    }
  }

  const before = q.stages[q.stages.length - 1]!;
  const flag = right ? `accused_${right.npc.id}`.slice(0, 40) : "accused_right";
  if (right) {
    if (!right.c.do.some((a) => a.do === "set_flag" && a.ref === flag)) right.c.do = [...right.c.do, act({ do: "set_flag", ref: flag })].slice(-6);
    for (const o of options) {
      if (o === right) continue;
      o.c.do = [...o.c.do.filter((a) => a.do !== "lose" && a.do !== "win").slice(0, 5), act({ do: "lose", text: `${o.npc.name} is not the one. Look again at your clues, and try again.`.slice(0, ACTION_TEXT_MAX) })];
      o.c.next = "end";
    }
    const list = options.map((o) => o.c);
    const chunks: Choice[][] = list.length <= MAX_NAMES + 1 ? [list] : Array.from({ length: Math.ceil(list.length / MAX_NAMES) }, (_, k) => list.slice(k * MAX_NAMES, (k + 1) * MAX_NAMES));
    const pageId = (k: number) => (k === 0 ? root.id : `${root.id.slice(0, 36)}_${k + 1}`);
    d.nodes = d.nodes.filter((n) => !pages.slice(1).includes(n));
    chunks.forEach((chunk, k) => {
      const choices = chunks.length > 1 ? [...chunk, { text: "Someone else", next: pageId((k + 1) % chunks.length), if: [], do: [] } as Choice] : chunk;
      if (k === 0) root.choices = choices;
      else d.nodes.push({ ...root, id: pageId(k), do: [], choices } as Node);
    });
  }

  const ready = `${q.id}_accuse_ready`.slice(0, 40);
  if (!before.then.some((a) => a.do === "set_flag" && a.ref === ready)) before.then = [...before.then, act({ do: "set_flag", ref: ready })];
  const cond = [{ test: "flag", ref: ready, op: "is", n: 0 }, { test: "flag", ref: flag, op: "not", n: 0 }] as Dialogue["starts"][number]["if"];
  const starts = d.starts.filter((s) => s.node === root.id);
  if (starts.length) { starts[0]!.if = cond; d.starts = d.starts.filter((s) => s === starts[0] || s.node !== root.id); }
  else d.starts.unshift({ node: root.id, if: cond } as Dialogue["starts"][number]);
  if (d.starts[d.starts.length - 1]!.node === root.id) {
    const s = d.starts.pop()!;
    d.starts.unshift(s);
    if (!d.starts.some((x) => !x.if.length)) d.starts.push({ node: d.nodes.find((n) => !pages.includes(n))?.id ?? root.id, if: [] } as Dialogue["starts"][number]);
  }

  const objective = { type: "choice", ref: flag, to: "", n: 1 } as GameSpec["quests"][number]["stages"][number]["objective"];
  q.stages.push({ text: "", objective, then: [] } as unknown as GameSpec["quests"][number]["stages"][number]);
  q.stages[q.stages.length - 1]!.text = right ? stepPhrase(spec as never, objective as never) : `Talk to ${host.name} and name the one who did it`;
  if (!right) {
    fix(`quest ${q.id}: ${host.id} asks the accusation (${d.id}.${root.id}) but no option is the right one and the win text names no one of the cast; the accusation is the quest's last stage and waits for a right option (${flag})`);
    return;
  }
  fix(`quest ${q.id}: the accusation ${host.id} asks (${d.id}.${root.id}, ${options.length} names${added ? `, ${right.npc.id} added` : ""}) was in no stage; it is now the last stage (${flag}), ${right.npc.id} right, the others lose`);
  fix(`${ADOPT_LINE}: name the culprit to ${host.name}. The right name wins and a wrong name loses.`);
}
