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
  const offered = spec.dialogues.some((d) => (d.nodes ?? []).some((n) => sets(n.do, flag) || (n.choices ?? []).some((c) => sets(c.do, flag))));
  if (offered || spec.rules.some((r) => sets(r.do, flag)) || spec.objects.some((o) => o.flag === flag)) return;
  const giver = q.stages.find((s) => s.objective.type === "talk")?.objective.ref ?? "";
  const choiceRegion = spec.regions.find((r) => r.beats.some((b) => b.beat === "choice"))?.id;
  const host = spec.npcs.find((n) => n.region === choiceRegion && n.dialogue && n.id !== giver) ?? spec.npcs.find((n) => n.id === giver && n.dialogue);
  const d = host ? spec.dialogues.find((x) => x.id === host.dialogue) : undefined;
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
