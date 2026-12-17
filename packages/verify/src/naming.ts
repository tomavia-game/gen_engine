/**
 * Questions that ask the player to name one of the cast (an accusation), and what must hold for one that a
 * quest waits on (#272, #288).
 *
 * "Pearls in the Snow" version 2 was published with a `choice` stage on a flag that a switch at the Long Table
 * set: the stand passed the stage without naming anyone, the owner's question offered four wrong names for ever,
 * and its second page (with the right name) could not be reached. Two errors, regional games only:
 *   - `accusation.bypass`: the flag of the winning quest's choice stage, in a game that holds a naming question,
 *     is set by something other than one option of that question (an object, a rule, a stage, a node, a choice
 *     elsewhere), or by no option of it, or by more than one;
 *   - `accusation.pages`: a page of the question cannot be reached from its first page, or the first page cannot
 *     be reached at all, or a person is offered twice.
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { winningQuests } from "./choices";

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];
type Choice = Node["choices"][number];
type Npc = GameSpec["npcs"][number];

/** A word of accusing in the question, its options or the node's id. */
const ACCUSING = /\b(accus\w*|thief|culprit|killer|murderer|guilty|suspect|who did it|who took|who stole|who killed|did this|name the|name them)\b/i;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/** `text` holds the person's whole name. */
export const namesPerson = (text: string, n: Npc): boolean => !!norm(n.name) && ` ${norm(text)} `.includes(` ${norm(n.name)} `);

/** The id of page `k` (from 0) of the question at `root`: "<root>", "<root>_2", "<root>_3". */
export const pageId = (root: string, k: number): string => (k === 0 ? root : `${root.slice(0, 36)}_${k + 1}`);
const isPageOf = (root: string, id: string) => id !== root && id.startsWith(`${root.slice(0, 36)}_`) && /^\d+$/.test(id.slice(root.slice(0, 36).length + 1));

export interface Naming {
  d: Dialogue;
  dialogueIndex: number;
  /** The first page, then every other page: those the pages lead on to, then pages by id nothing leads to. */
  pages: Node[];
  /** Pages (after the first) no chain of "Someone else" reaches from the first. */
  orphans: Node[];
  /** Every option that names someone, in page order. */
  options: { c: Choice; npc: Npc; page: Node }[];
}

/** The pages a question's bare last choices lead on to, from `root`. */
export function pagesOf(d: Dialogue, root: Node): Node[] {
  const pages = [root];
  for (;;) {
    const link = pages[pages.length - 1]!.choices.find((c) => !c.do.length && isPageOf(root.id, c.next) && !pages.some((p) => p.id === c.next));
    const next = link && d.nodes.find((n) => n.id === link.next);
    if (!next) return pages;
    pages.push(next);
  }
}

/** The other pages of the question `node` is a page of (empty for a question on one node). */
export function otherPages(d: Dialogue, node: Node): Node[] {
  for (const root of d.nodes) {
    const pages = pagesOf(d, root);
    if (pages.length > 1 && pages.includes(node)) return pages.filter((p) => p !== node);
  }
  return [];
}

/** The questions of a game that ask the player to name one of the cast. */
export function namingQuestions(spec: GameSpec): Naming[] {
  const out: Naming[] = [];
  spec.dialogues.forEach((d, dialogueIndex) => {
    if (!spec.npcs.some((n) => n.dialogue === d.id)) return;
    const taken = new Set<string>();
    for (const root of d.nodes) {
      if (taken.has(root.id) || root.choices.length < 2 || d.nodes.some((n) => n !== root && isPageOf(n.id, root.id) && n.choices.length >= 2)) continue;
      const linked = pagesOf(d, root);
      // A page by its id that nothing leads to is still part of the question (#288): its names are meant to be offered.
      const orphans = d.nodes.filter((n) => isPageOf(root.id, n.id) && !linked.includes(n) && n.choices.length >= 1);
      const pages = [...linked, ...orphans];
      const isLink = (c: Choice) => !c.do.length && pages.some((p) => p.id === c.next) && !spec.npcs.some((n) => namesPerson(c.text, n));
      const all = pages.flatMap((page) => page.choices.filter((c) => !isLink(c)).map((c) => ({ c, page })));
      const options = all.map((o) => ({ ...o, npc: spec.npcs.find((n) => namesPerson(o.c.text, n)) })).filter((o): o is { c: Choice; npc: Npc; page: Node } => !!o.npc);
      if (options.length !== all.length || new Set(options.map((o) => o.npc.id)).size < 3) continue;
      // Every person once, unless pages were mixed (then a person may stand on two pages, which the check reports).
      if (!orphans.length && new Set(options.map((o) => o.npc.id)).size !== options.length) continue;
      if (!ACCUSING.test(root.id.replace(/_/g, " ")) && !ACCUSING.test(root.text) && !all.some((o) => ACCUSING.test(o.c.text))) continue;
      pages.slice(1).forEach((p) => taken.add(p.id));
      out.push({ d, dialogueIndex, pages, orphans, options });
    }
  });
  return out;
}

export interface AccusationFault {
  code: "accusation.bypass" | "accusation.pages";
  path: string;
  message: string;
  hint: string;
}

const setsFlag = (list: readonly { do: string; ref: string }[] | undefined, flag: string) => (list ?? []).some((a) => a.do === "set_flag" && a.ref === flag);

/** Everything that sets `flag` other than the options of `q`, as readable places. */
export function otherSetters(spec: GameSpec, flag: string, q: Naming): { path: string; what: string }[] {
  const out: { path: string; what: string }[] = [];
  const own = new Set(q.options.map((o) => o.c));
  spec.objects.forEach((o, i) => { if (o.flag === flag) out.push({ path: `objects[${i}].flag`, what: `the object ${o.name || o.id}` }); });
  spec.rules.forEach((r, i) => { if (setsFlag(r.do, flag)) out.push({ path: `rules[${i}].do`, what: `the rule ${r.id}` }); });
  spec.quests.forEach((quest, qi) => {
    quest.stages.forEach((st, si) => { if (setsFlag(st.then, flag)) out.push({ path: `quests[${qi}].stages[${si}].then`, what: `stage ${si + 1} of ${quest.id}` }); });
    if (setsFlag(quest.rewards, flag)) out.push({ path: `quests[${qi}].rewards`, what: `the reward of ${quest.id}` });
  });
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    if (setsFlag(n.do, flag)) out.push({ path: `dialogues[${di}].nodes[${ni}].do`, what: `the line ${d.id}.${n.id}` });
    n.choices.forEach((c, ci) => { if (!own.has(c) && setsFlag(c.do, flag)) out.push({ path: `dialogues[${di}].nodes[${ni}].choices[${ci}].do`, what: `the choice "${c.text}" of ${d.id}.${n.id}` }); });
  }));
  return out;
}

/** The winning quest's last `choice` stage, with where it is. */
export function accusationStage(spec: GameSpec): { questIndex: number; stageIndex: number; flag: string } | null {
  const wins = winningQuests(spec);
  for (let qi = 0; qi < spec.quests.length; qi++) {
    const quest = spec.quests[qi]!;
    if (!wins.has(quest.id)) continue;
    for (let si = quest.stages.length - 1; si >= 0; si--) {
      const o = quest.stages[si]!.objective;
      if (o.type === "choice" && o.ref) return { questIndex: qi, stageIndex: si, flag: o.ref };
    }
  }
  return null;
}

/** What is wrong with the accusation of a regional game; empty when it has none or it is sound. */
export function accusationFaults(spec: GameSpec): AccusationFault[] {
  if (spec.open) return [];
  const stage = accusationStage(spec);
  const asked = namingQuestions(spec);
  if (!stage || asked.length !== 1) return [];
  const q = asked[0]!;
  const out: AccusationFault[] = [];
  const stagePath = `quests[${stage.questIndex}].stages[${stage.stageIndex}].objective.ref`;
  const root = q.pages[0]!;
  const nodePath = (n: Node) => `dialogues[${q.dialogueIndex}].nodes[${q.d.nodes.indexOf(n)}]`;
  // A stage that waits on a flag the question has nothing to do with (a mercy choice elsewhere) is not this stage.
  const others = otherSetters(spec, stage.flag, q);
  const right = q.options.filter((o) => setsFlag(o.c.do, stage.flag));
  const elsewhere = others.filter((o) => o.path.includes(".choices["));
  if (!right.length && elsewhere.length) return [];
  for (const o of others) out.push({ code: "accusation.bypass", path: o.path, message: `${o.what} sets ${stage.flag}, the flag of the accusation ${q.d.id}.${root.id}: the step passes without naming anyone.`, hint: `Only the option that names the right person may set ${stage.flag}. Remove this setter.` });
  if (right.length !== 1) out.push({ code: "accusation.bypass", path: stagePath, message: right.length ? `${right.length} names of the accusation ${q.d.id}.${root.id} pass the step (${right.map((o) => o.npc.name).join(", ")}).` : `No name of the accusation ${q.d.id}.${root.id} passes the step that waits on ${stage.flag}.`, hint: `Exactly one option, the right person's, sets ${stage.flag}.` });
  for (const p of q.orphans) out.push({ code: "accusation.pages", path: nodePath(p), message: `Page ${p.id} of the accusation ${q.d.id}.${root.id} cannot be reached: no page before it leads on to it.`, hint: `Give each page a last choice "Someone else" that leads to the next page, and the last page one back to ${root.id}.` });
  const seen = new Map<string, string>();
  for (const o of q.options) {
    if (seen.has(o.npc.id) && seen.get(o.npc.id) !== o.page.id) out.push({ code: "accusation.pages", path: nodePath(o.page), message: `${o.npc.name} is offered on two pages of the accusation ${q.d.id}.${root.id} (${seen.get(o.npc.id)} and ${o.page.id}).`, hint: "Offer each person once." });
    seen.set(o.npc.id, o.page.id);
  }
  const led = new Set([...q.d.starts.map((s) => s.node), ...q.d.nodes.filter((n) => !q.pages.includes(n)).flatMap((n) => [n.next, ...n.choices.map((c) => c.next)])]);
  if (!led.has(root.id)) out.push({ code: "accusation.pages", path: nodePath(root), message: `The accusation ${q.d.id}.${root.id} cannot be reached: no start and no line of the conversation leads to it.`, hint: `Add a start for ${root.id}.` });
  return out;
}

export function checkAccusation(ctx: Ctx): void {
  for (const f of accusationFaults(ctx.spec)) ctx.add(f.code, f.path, f.message, f.hint);
}
