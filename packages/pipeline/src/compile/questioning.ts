/**
 * A mystery you cannot end by guessing (the evidence run's detective, stream L Milestone 2). The
 * winning quest ended "talk > reach > collect x3 > reach > choice", and the accusation was offered as
 * soon as the quest ran: a player could name the culprit in the first minute without questioning
 * anyone. Before the accusation choice of a regional game's winning quest, this adds, as stages the
 * engine writes instructions for:
 *   - a `collect` stage for each clue an accusation option or a suspect's conversation start needs
 *     (`has_item`, at least one) that the quest does not already ask for and the game gives somewhere;
 *   - a `talk` stage for each suspect the accusation names who is not already the target of an earlier
 *     `talk` or `deliver` stage of the quest;
 * in the order of the regions the quest already visits (clues of a region before its people), at most
 * `QUESTION_CAP` talks and `CLUE_CAP` clues. The accusation's start is then offered only once the stage
 * before the choice has passed (a flag set in that stage's `then`, like the story doors' and #138's), and
 * rules on later stage numbers follow the shift. The creator reads one line (`QUESTION_LINE`).
 */
import { isAccusePage } from "./accusation";
import { otherPages } from "./adopt";
import { QUEST_STAGES_MAX, type GameSpec } from "@gen/spec";
import { staticSupply } from "@gen/verify";
import { stepPhrase } from "../text/templates";

export const QUESTION_CAP = 6;
export const CLUE_CAP = 6;
/** How the creator's line about this repair opens (stages/repair.ts finds it by these words). */
export const QUESTION_LINE = "The accusation now comes after you have questioned every guest and found every clue.";

type Stage = GameSpec["quests"][number]["stages"][number];
type Objective = Stage["objective"];
type Action = Stage["then"][number];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

export function questionBeforeAccusing(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const q = (spec.win.kind === "quest" ? spec.quests.find((x) => x.id === spec.win.ref) : undefined) ?? spec.quests.find((x) => x.main);
  const last = q?.stages[q.stages.length - 1];
  if (!q || !last || last.objective.type !== "choice" || !last.objective.ref || q.stages.length < 2) return;
  const flag = last.objective.ref;
  // The accusation: the conversation nodes whose options set the stage's flag.
  // With more than four suspects compile asks in pages (accusation.ts): every page of that conversation counts.
  const setsFlag = (n: Node) => n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === flag));
  const asks = spec.dialogues.flatMap((d) => {
    const paged = d.nodes.some((n) => isAccusePage(n.id) && setsFlag(n));
    // Pages compile made of a question written with more than four choices count like the builder's own pages.
    const pageOf = new Set(d.nodes.filter(setsFlag).flatMap((n) => otherPages(d, n)));
    return d.nodes.filter((n) => setsFlag(n) || (paged && isAccusePage(n.id)) || pageOf.has(n)).map((n) => ({ d, n }));
  });
  if (!asks.length) return;
  const asker = spec.npcs.find((p) => asks.some((a) => a.d.id === p.dialogue))?.id ?? "";
  const options = asks.flatMap((a) => a.n.choices);
  const named = (n: GameSpec["npcs"][number]) => options.some((c) => norm(c.text).includes(norm(n.name)) || c.do.some((a) => a.ref === `chose_${n.id}`));
  const suspects = spec.npcs.filter((n) => n.id !== asker && n.dialogue && named(n));
  if (suspects.length < 2) return;

  const earlier = q.stages.slice(0, -1).map((s) => s.objective);
  const asked = (o: (x: Objective) => boolean) => earlier.some(o);
  // Clues: has_item conditions of the options and of the suspects' conversation starts.
  const clueIds = new Set<string>();
  const want = (c: { test: string; ref: string; op: string; n: number }) => c.test === "has_item" && c.ref && ((c.op === "ge" && c.n >= 1) || (c.op === "gt" && c.n >= 0) || (c.op === "is" && c.n >= 1));
  for (const c of options) for (const cond of c.if) if (want(cond)) clueIds.add(cond.ref);
  for (const n of suspects) for (const st of spec.dialogues.find((d) => d.id === n.dialogue)?.starts ?? []) for (const cond of st.if) if (want(cond)) clueIds.add(cond.ref);
  const newClue = (id: string) => spec.items.some((i) => i.id === id) && staticSupply(spec, id).sources > 0
    && !asked((o) => (o.type === "collect" || o.type === "deliver") && o.ref === id);
  const ownClues = (n: GameSpec["npcs"][number]) => (spec.dialogues.find((d) => d.id === n.dialogue)?.starts ?? []).flatMap((st) => st.if.filter(want).map((c) => c.ref));
  const unasked = suspects.filter((n) => !asked((o) => (o.type === "talk" || o.type === "deliver") && (o.type === "talk" ? o.ref : o.to) === n.id));
  // Room in the quest (QUEST_STAGES_MAX). The clues the accusation's own options need come first. Then people,
  // each with the clue their conversation waits for: whoever the right name is first (the order of the stages is
  // by place, so this gives nothing away), then those with a clue to be shown, then the rest. With more suspects
  // than room (the accusation names everyone since #36) the last ones can be accused without a stage of their own.
  const isRight = (n: GameSpec["npcs"][number]) => options.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === flag) && (norm(c.text).includes(norm(n.name)) || c.do.some((a) => a.ref === `chose_${n.id}`)));
  const prio = (n: GameSpec["npcs"][number]) => (isRight(n) && options.some((c) => c.do.some((a) => a.do === "lose")) ? 0 : ownClues(n).length ? 1 : 2);
  let room = Math.max(0, QUEST_STAGES_MAX - q.stages.length);
  const clues: string[] = [];
  const talks: typeof suspects = [];
  const takeClue = (id: string) => { if (room > 0 && clues.length < CLUE_CAP && !clues.includes(id) && newClue(id)) { clues.push(id); room--; } };
  for (const c of options) for (const cond of c.if) if (want(cond)) takeClue(cond.ref);
  for (const n of [...unasked].sort((x, y) => prio(x) - prio(y))) {
    if (room <= 0 || talks.length >= QUESTION_CAP) break;
    talks.push(n);
    room--;
    for (const id of ownClues(n)) takeClue(id);
  }
  // Clues of suspects already asked for by an earlier stage are still worth a stage while there is room.
  for (const n of suspects) if (!unasked.includes(n)) for (const id of ownClues(n)) takeClue(id);
  talks.sort((x, y) => suspects.indexOf(x) - suspects.indexOf(y));
  if (!clues.length && !talks.length) return;

  // Regions in the order the quest visits them; a new stage goes with its region.
  const regionOfItem = (id: string) => spec.regions.find((r) => r.beats.some((b) => (b.beat === "treasure" || b.beat === "secret") && b.ref === id))?.id
    ?? spec.objects.find((o) => o.item === id)?.region ?? "";
  const regionOfStage = (o: Objective): string => {
    if (o.type === "talk") return spec.npcs.find((n) => n.id === o.ref)?.region ?? "";
    if (o.type === "deliver") return spec.npcs.find((n) => n.id === o.to)?.region ?? "";
    if (o.type === "collect") return regionOfItem(o.ref);
    if (o.type === "reach") return spec.regions.find((r) => r.id === o.ref || r.landmarks.some((l) => l.id === o.ref))?.id ?? "";
    return "";
  };
  const order: string[] = [];
  for (const o of earlier) { const r = regionOfStage(o); if (r && !order.includes(r)) order.push(r); }
  const rank = (r: string) => { const i = order.indexOf(r); return i < 0 ? order.length + spec.regions.findIndex((x) => x.id === r) : i; };
  const added: { stage: Stage; rank: number; kind: number }[] = [
    ...clues.map((id) => ({ stage: { text: "", objective: { type: "collect", ref: id, to: "", n: 1 } as Objective, then: [] as Action[] } as Stage, rank: rank(regionOfItem(id)), kind: 0 })),
    // A suspect is questioned after the clue their conversation waits for is found, so the clue can be shown.
    ...talks.map((n) => {
      const own = (spec.dialogues.find((d) => d.id === n.dialogue)?.starts ?? []).flatMap((st) => st.if.filter(want).map((c) => c.ref)).filter((id) => clueIds.has(id) && !!regionOfItem(id));
      const r = Math.max(rank(n.region), ...own.map((id) => rank(regionOfItem(id))));
      return { stage: { text: "", objective: { type: "talk", ref: n.id, to: "", n: 1 } as Objective, then: [] as Action[] } as Stage, rank: r, kind: 1 };
    }),
  ];
  added.sort((a, b) => a.rank - b.rank || a.kind - b.kind);
  for (const a of added) a.stage.text = stepPhrase(spec, a.stage.objective);

  // Each new stage goes right after the last earlier stage of its region or of a region visited before it,
  // so the player is not sent back and forth; all of them before the choice. Rules on stage numbers follow.
  const old = q.stages;
  const ranks = old.slice(0, -1).map((st) => rank(regionOfStage(st.objective)));
  const slots: Stage[][] = old.map(() => []);
  for (const a of added) {
    let after = -1;
    ranks.forEach((r, i) => { if (r <= a.rank) after = i; });
    // Never before the quest's first stage (the giver), never after the choice.
    slots[Math.max(0, after)]!.push(a.stage);
  }
  const next: Stage[] = [];
  const index = new Map<number, number>();
  old.forEach((st, i) => {
    index.set(i, next.length);
    next.push(st);
    if (i < old.length - 1) next.push(...slots[i]!);
  });
  q.stages = next;
  for (const r of spec.rules) if (r.on === "quest_stage" && r.ref === q.id && r.n >= 1 && index.has(r.n - 1)) r.n = index.get(r.n - 1)! + 1;
  // The accusation is offered once the stage before the choice has passed.
  const ready = `${q.id}_s${q.stages.length - 1}_done`;
  const before = q.stages[q.stages.length - 2]!;
  if (!before.then.some((a) => a.do === "set_flag" && a.ref === ready)) before.then = [...before.then, { do: "set_flag", ref: ready, n: 0, at: "", text: "" } as Action];
  gateAccusation(spec, asks, ready);
  fix(`quest ${q.id}: before the accusation, ${clues.length} clue(s) to find and ${talks.length} suspect(s) to question were added as stages (${added.map((a) => `${a.stage.objective.type} ${a.stage.objective.ref}`).join(", ")}); the accusation is offered once they are done`);
  fix(QUESTION_LINE);
}

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];
type Cond = Dialogue["starts"][number]["if"][number];

/** The line a conversation falls back to while the accusation still waits (the engine's guide says where to go). */
/** Most choices one conversation node may hold (@gen/spec). */
const MAX_CHOICES = 4;

export const NOT_YET_LINE = "Question everyone and find every clue first. Then come back to me.";

/**
 * The accusation can be reached only once `ready` is set, however the conversation leads to it (review of
 * c453617a, finding 4). The sim takes the first start whose conditions hold, else the LAST start
 * (logic/dialogue.ts), and a node can lead to another by `next` or by a choice. So:
 *   - every start that points at the accusation node waits for `ready`;
 *   - when such a start is the conversation's last start, an unconditional start after it leads to a plain
 *     "not yet" line, so the fallback never lands on the accusation;
 *   - a choice that leads to the accusation waits for `ready` too;
 *   - a node that runs straight into the accusation (`next`) ends there instead; the gated start (added
 *     first if the conversation had none) is then the only way in.
 */
export function gateAccusation(spec: GameSpec, asks: { d: Dialogue; n: Node }[], ready: string): void {
  const flag = (): Cond => ({ test: "flag", ref: ready, op: "is", n: 0 }) as Cond;
  const waits = (c: Cond[]) => c.some((x) => x.test === "flag" && x.ref === ready && x.op === "is");
  for (const d of new Set(asks.map((a) => a.d))) {
    const targets = new Set(asks.filter((a) => a.d === d).map((a) => a.n.id));
    // The plain "not yet" line, made once per conversation when something needs it.
    const notYet = (): string => {
      const who = spec.npcs.find((p) => p.dialogue === d.id)?.id ?? d.nodes[0]?.who ?? "narrator";
      if (!d.nodes.some((x) => x.id === "not_yet")) d.nodes.push({ id: "not_yet", who, text: NOT_YET_LINE, emote: "neutral", next: "end", choices: [], do: [] } as unknown as Node);
      return "not_yet";
    };
    for (const st of d.starts) if (targets.has(st.node) && !waits(st.if)) st.if = [...st.if, flag()];
    for (const node of d.nodes) {
      if (targets.has(node.id)) continue;
      for (const c of node.choices) if (targets.has(c.next) && !waits(c.if)) c.if = [...c.if, flag()];
      // A node whose every choice now waits would hold the player: nothing leaves a node with choices but a
      // choice (logic/dialogue.ts). One open choice leads to the plain "not yet" line. A node already at the
      // four-choice limit gives up its last waiting choice for it (the accusation stays reachable by the rest).
      if (node.choices.length && node.choices.every((c) => waits(c.if))) {
        if (node.choices.length >= MAX_CHOICES) node.choices.pop();
        node.choices.push({ text: "Not yet.", next: notYet(), if: [], do: [] } as Node["choices"][number]);
      }
      if (targets.has(node.next) && !node.choices.length) {
        const to = node.next;
        node.next = "end";
        if (!d.starts.some((st) => st.node === to)) d.starts.unshift({ node: to, if: [flag()] } as Dialogue["starts"][number]);
      }
    }
    const last = d.starts[d.starts.length - 1];
    if (last && targets.has(last.node)) {
      d.starts.push({ node: notYet(), if: [] } as unknown as Dialogue["starts"][number]);
    }
  }
}
