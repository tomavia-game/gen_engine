/**
 * The final choice nobody offers (round B's detective hotel, job 8spgc25rcdqj69pp). The skeleton ends the
 * main quest with "Accuse the thief in the Dining Room" (a `choice` objective on a flag) and writes the
 * rules for its outcomes (`chose_vera_lind`, `chose_wrong_guest`), but the narrative wrote no conversation
 * that offers it. The static phase then turned the deciding choice into a talk with the giver, and the
 * story core counted the final choice lost on every rung. Here the conversation is built from what the
 * game already says: a person in the region of the `choice` beat (else the quest's giver) asks who it was,
 * one option per suspect; the option the outcome rules name as right sets the stage's flag, and, when the
 * rules name a wrong outcome, the others set it and lose with the rule's own line. Regional games only.
 */
import type { GameSpec } from "@gen/spec";
import { flagSettable, reachableDialogues } from "./orphans";

/** Prefix for a taken-over node whose id the host's conversation already uses. */
const ACCUSE_PREFIX = "acc_";

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];
type Action = Node["do"][number];

const act = (a: Partial<Action> & { do: string }): Action => ({ ref: "", n: 0, at: "", text: "", ...a }) as Action;
const sets = (list: Action[] | undefined, flag: string) => (list ?? []).some((a) => a.do === "set_flag" && a.ref === flag);

/** How the creator's line about this repair opens (stages/repair.ts finds it by these words, like compile/deciding.ts). */
export const ACCUSATION_LINE = "The final accusation is asked by";

/** Names on one page of the accusation when it needs pages (the fourth choice is "Someone else"). */
const MAX_NAMES = 3;
/** The accusation's nodes: "accuse", then "accuse_2", "accuse_3" for further pages. */
export const accusePage = (i: number): string => (i === 0 ? "accuse" : `accuse_${i + 1}`);
export const isAccusePage = (id: string): boolean => /^accuse(_\d+)?$/.test(id);

export function buildAccusation(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const q = (spec.win.kind === "quest" ? spec.quests.find((x) => x.id === spec.win.ref) : undefined) ?? spec.quests.find((x) => x.main);
  const last = q?.stages[q.stages.length - 1];
  if (!q || !last || last.objective.type !== "choice" || !last.objective.ref) return;
  const flag = last.objective.ref;
  // Offered means a player can get to it: a conversation nobody owns and nothing starts offers nothing (#170).
  const open = reachableDialogues(spec);
  const setsIt = (x: Dialogue) => (x.nodes ?? []).some((n) => sets(n.do, flag) || (n.choices ?? []).some((c) => sets(c.do, flag)));
  const offered = spec.dialogues.some((x) => open.has(x.id) && setsIt(x));
  if (offered || flagSettable(spec, flag)) return;
  const giver = q.stages.find((s) => s.objective.type === "talk")?.objective.ref ?? "";
  const choiceRegion = spec.regions.find((r) => r.beats.some((b) => b.beat === "choice"))?.id;
  const written = spec.dialogues.find((x) => !open.has(x.id) && setsIt(x));
  // Who asks: someone where the choice happens, else the giver; else (a cast written with no giver and nobody in
  // that place) the last person of the cast the written accusation does not name, else the last person.
  const namedIn = (n: GameSpec["npcs"][number]) => !!written && written.nodes.some((x) => (x.choices ?? []).some((c) => c.text.toLowerCase().includes(n.name.toLowerCase())));
  const talkers = spec.npcs.filter((n) => n.dialogue);
  const host = spec.npcs.find((n) => n.region === choiceRegion && n.dialogue && n.id !== giver) ?? spec.npcs.find((n) => n.id === giver && n.dialogue)
    ?? [...talkers].reverse().find((n) => !namedIn(n)) ?? talkers[talkers.length - 1];
  const d = host ? spec.dialogues.find((x) => x.id === host.dialogue) : undefined;
  // The accusation was written, in a conversation nobody could open: the person who asks takes it over as written.
  if (written && host && d) {
    // Where the accusation begins: the written start (else the node nothing leads to) from which a choice that
    // sets the flag can be reached. Its other starts (a note to read first) would hide the host's own lines.
    const byId = new Map(written.nodes.map((n) => [n.id, n] as const));
    const leads = (id: string, seen = new Set<string>()): boolean => {
      const n = byId.get(id);
      if (!n || seen.has(id)) return false;
      seen.add(id);
      return sets(n.do, flag) || (n.choices ?? []).some((c) => sets(c.do, flag) || leads(c.next, seen)) || leads(n.next, seen);
    };
    const pointed = new Set(written.nodes.flatMap((n) => [n.next, ...(n.choices ?? []).map((c) => c.next)]));
    // Every written start that leads there is kept, with its own conditions, in the written order; a node nothing
    // points to stands in when no start does.
    const entries = written.starts.filter((st) => leads(st.node));
    if (!entries.length) {
      const root = written.nodes.find((n) => !pointed.has(n.id) && leads(n.id))?.id ?? written.nodes.find((n) => leads(n.id))?.id;
      if (root) entries.push({ node: root, if: [] } as Dialogue["starts"][number]);
    }
    const taken = new Set(d.nodes.map((n) => n.id));
    const rename = new Map(written.nodes.map((n) => [n.id, taken.has(n.id) ? `${ACCUSE_PREFIX}${n.id}`.slice(0, 40) : n.id] as const));
    const to = (id: string) => rename.get(id) ?? id;
    for (const n of written.nodes) {
      d.nodes.push({ ...n, id: to(n.id), who: n.who && spec.npcs.some((p) => p.id === n.who) ? n.who : host.id, next: to(n.next), choices: (n.choices ?? []).map((c) => ({ ...c, next: to(c.next) })) } as Node);
    }
    spec.dialogues = spec.dialogues.filter((x) => x !== written);
    const prev = q.stages[q.stages.length - 2];
    const prevFlag = prev?.then.find((a) => a.do === "set_flag")?.ref;
    const cond = prevFlag ? { test: "flag", ref: prevFlag, op: "is", n: 0 } : { test: "quest", ref: q.id, op: "active", n: 0 };
    const done = d.starts.findIndex((st) => st.if.some((c) => c.test === "quest" && c.op === "done"));
    d.starts.splice(done + 1, 0, ...entries.map((st) => ({ node: to(st.node), if: [...st.if, cond, { test: "flag", ref: flag, op: "not", n: 0 }] }) as Dialogue["starts"][number]));
    fix(`quest ${q.id}: the final choice (${flag}) was written in a conversation nobody could open (${written.id}); ${host.id} now asks it`);
    fix(`${ACCUSATION_LINE} ${host.name}: name the culprit to them once ${prevFlag ? "the last clue is found" : "you are ready"}.`);
    return;
  }
  const suspects = spec.npcs.filter((n) => n.id !== host?.id && n.id !== giver && n.dialogue);
  if (!host || !d || suspects.length < 2) {
    // Loud, not quiet: the stage keeps its choice and its static error (quest.choice_flag_unset) blocks the build.
    fix(`quest ${q.id}: the final choice (${flag}) is offered by no conversation and could not be attached: ${!host || !d ? `nobody with a conversation in ${choiceRegion ?? "the choice's region"} or as the giver` : `only ${suspects.map((n) => n.id).join(", ") || "no one"} to name`}`);
    return;
  }
  // Outcomes the rules already react to: chose_<person> for the right name, a "wrong" flag for the others.
  const read = new Set(spec.rules.flatMap((r) => [r.on === "flag_set" ? r.ref : "", ...r.if.filter((c) => c.test === "flag").map((c) => c.ref)]).filter(Boolean));
  const right = suspects.filter((n) => read.has(`chose_${n.id}`));
  const wrongFlag = [...read].find((f) => /wrong|innocent/.test(f)) ?? "";
  const wrongLine = spec.rules.find((r) => (r.on === "flag_set" && r.ref === wrongFlag) || r.if.some((c) => c.ref === wrongFlag))?.do.find((a) => a.text)?.text ?? "";
  const decided = right.length === 1;
  // Every suspect can be named (#36: three of six could). A node holds at most four choices, so more than four
  // suspects are asked in pages of three names and "Someone else", which leads to the next page and from the
  // last page back to the first. The cast's order is kept: where the right name stands says nothing.
  const pages: (typeof suspects)[] = [];
  if (suspects.length <= MAX_NAMES + 1) pages.push(suspects);
  else for (let i = 0; i < suspects.length; i += MAX_NAMES) pages.push(suspects.slice(i, i + MAX_NAMES));
  const named = suspects;
  const id = "accuse";
  if (d.nodes.some((n) => isAccusePage(n.id))) return;
  pages.forEach((page, pi) => {
    const choices = page.map((n) => {
      const isRight = !decided || n.id === right[0]!.id;
      const doList: Action[] = isRight
        ? [act({ do: "set_flag", ref: flag }), ...(read.has(`chose_${n.id}`) ? [act({ do: "set_flag", ref: `chose_${n.id}` })] : [])]
        : [...(wrongFlag ? [act({ do: "set_flag", ref: wrongFlag })] : []), act({ do: "lose", text: (wrongLine || `${n.name} was not the thief. Look again at your clues, and try again.`).slice(0, 120) })];
      return { text: `Name ${n.name}`, next: "end", if: [], do: doList } as Node["choices"][number];
    });
    if (pages.length > 1) choices.push({ text: "Someone else", next: accusePage((pi + 1) % pages.length), if: [], do: [] } as Node["choices"][number]);
    d.nodes.push({
      id: accusePage(pi), who: host.id, emote: "neutral", next: "end", do: [],
      text: pi === 0 ? "Everyone is here. Who is the thief? Name them." : "Then who is the thief? Name them.",
      choices,
    } as unknown as Node);
  });
  // Offered once the stage before is done: the flag that stage sets, else while the quest runs.
  const prev = q.stages[q.stages.length - 2];
  const prevFlag = prev?.then.find((a) => a.do === "set_flag")?.ref;
  const cond = prevFlag ? { test: "flag", ref: prevFlag, op: "is", n: 0 } : { test: "quest", ref: q.id, op: "active", n: 0 };
  const done = d.starts.findIndex((s) => s.if.some((c) => c.test === "quest" && c.op === "done"));
  d.starts.splice(done + 1, 0, { node: id, if: [cond, { test: "flag", ref: flag, op: "not", n: 0 }] } as Dialogue["starts"][number]);
  fix(`quest ${q.id}: the final choice (${flag}) was offered by no conversation; ${host.id} now asks who it was, ${named.length} names${decided ? `, ${right[0]!.id} right` : ""}`);
  fix(`${ACCUSATION_LINE} ${host.name}: name the culprit to them once ${prevFlag ? "the last clue is found" : "you are ready"}${decided ? "; a wrong name loses" : ""}.`);
}
