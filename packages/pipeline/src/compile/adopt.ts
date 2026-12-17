/**
 * The accusation the quest walks around (#272, "Pearls in the Snow", job fx7w5pie23aahq3h). The skeleton ended
 * the winning quest with "Reach the Long Table", and the narrative wrote the accusation in the owner's
 * conversation: six names, one right. No step asked for that talk, so reaching the table won, in under three
 * minutes, with a win text that says "You accused Nell Ashby". compile/accusation.ts and compile/questioning.ts
 * act only on a quest whose last stage is a `choice`; this pass makes it one.
 *
 * In a regional game whose winning quest holds no `choice` stage, a conversation node that asks the player to
 * name one of the cast (at least three options that each name a different person, with a word of accusing in the
 * question) becomes the quest's last stage:
 *   - the right option is the one that leads somewhere else than all the others; else the option naming the one
 *     person the win text names; when the options leave that person out, an option for them is added;
 *   - the right option sets the stage's flag, every other option loses with a plain line;
 *   - the question is offered once the stage before it has passed.
 * When code cannot tell who is right, the stage is still added, on a flag nothing sets: the build is blocked by
 * `quest.choice_flag_unset` rather than published without its accusation.
 */
import { QUEST_STAGES_MAX, type GameSpec } from "@gen/spec";
import { stepPhrase } from "../text/templates";

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];
type Choice = Node["choices"][number];
type Action = Node["do"][number];
type Npc = GameSpec["npcs"][number];

/** A word of accusing in the question, its options or the node's id. */
const ACCUSING = /\b(accus\w*|thief|culprit|killer|murderer|guilty|suspect|who did it|who took|who stole|who killed|did this|name the|name them)\b/i;
/** How the creator's line about this repair opens (stages/repair.ts finds it by these words). */
export const ADOPT_LINE = "The accusation is now the last step of the quest";
const MAX_NAMES = 3;
const ACTION_TEXT_MAX = 120;

const act = (a: Partial<Action> & { do: string }): Action => ({ ref: "", n: 0, at: "", text: "", ...a }) as Action;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const names = (text: string, n: Npc) => !!norm(n.name) && ` ${norm(text)} `.includes(` ${norm(n.name)} `);

/** The other pages of the question `node` is a page of (empty for a question on one node). */
export function otherPages(d: Dialogue, node: Node): Node[] {
  for (const root of d.nodes) {
    const pages = pagesOf(d, root);
    if (pages.length > 1 && pages.includes(node)) return pages.filter((p) => p !== node);
  }
  return [];
}

export interface Naming {
  d: Dialogue;
  /** The first page of the question, then its further pages. */
  pages: Node[];
  /** Every option that names someone, in page order. */
  options: { c: Choice; npc: Npc }[];
}

/** The pages of a question: the node, and the nodes "<id>_2", "<id>_3" its bare last choices lead on to. */
export function pagesOf(d: Dialogue, root: Node): Node[] {
  const pages = [root];
  for (;;) {
    const link = pages[pages.length - 1]!.choices.find((c) => !c.do.length && c.next.startsWith(`${root.id.slice(0, 36)}_`) && !pages.some((p) => p.id === c.next));
    const next = link && d.nodes.find((n) => n.id === link.next);
    if (!next) return pages;
    pages.push(next);
  }
}

/** The questions of a game that ask the player to name one of the cast. */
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

  // Who is right: the option that leads somewhere else than all the others, else whom the win text names.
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
      // The options leave the culprit out: an option in the others' own words, leading to the line that names
      // them and nothing reaches (else ending the talk).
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
    // Lay the options out again: up to four on one page, else pages of three names and "Someone else".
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

  // Offered once the stage before has passed, and not before: the conditions the model wrote on the way in (a
  // flag only one suspect's confession sets) could hold the question back for good.
  const ready = `${q.id}_accuse_ready`.slice(0, 40);
  if (!before.then.some((a) => a.do === "set_flag" && a.ref === ready)) before.then = [...before.then, act({ do: "set_flag", ref: ready })];
  const cond = [{ test: "flag", ref: ready, op: "is", n: 0 }, { test: "flag", ref: flag, op: "not", n: 0 }] as Dialogue["starts"][number]["if"];
  const starts = d.starts.filter((s) => s.node === root.id);
  if (starts.length) { starts[0]!.if = cond; d.starts = d.starts.filter((s) => s === starts[0] || s.node !== root.id); }
  else d.starts.unshift({ node: root.id, if: cond } as Dialogue["starts"][number]);
  // A conversation's last start is its fallback: it must not be the question.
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
