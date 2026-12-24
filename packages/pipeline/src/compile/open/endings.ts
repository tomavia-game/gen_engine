/**
 * The choice that decides the ending is met before the end (issue #40).
 *
 * The story bible's endings read flags a dialogue choice sets. Round A shipped that choice
 * where nobody is made to see it: in the finale's offer conversation, while the mission
 * that promised "Your choice decides" had none (Fog and Rye), or in a conversation that
 * opens only after the finale is won (Woolwind). Verify reports such an ending as
 * `open.ending_unreachable`; this settles it in code:
 *
 * - the mission that holds the choice is the latest story mission that talks to the person
 *   whose dialogue holds it (one whose text speaks of a choice first), else the latest
 *   story mission whose text speaks of one, else the finale (just before its last stage)
 *   when that person stands in the finale's place, else the last story mission;
 * - every option of the choice sets one "decided" flag, and the mission waits on it with a
 *   `choice` stage (it replaces that mission's last talk with the person, or is added);
 * - the person's dialogue opens on the choice while that mission runs, and no other
 *   conversation leads into it any more (the offer or the after-the-end line);
 * - an option label cut inside its bracket ("(his crew fights beside you, he takes half the")
 *   is closed at its last whole clause, so it still says what the option does.
 */
import type { Dialogue, GameSpec, Npc, Quest } from "@gen/spec";
import { finaleRegion, forcedEndings, unreachableEndings } from "@gen/verify";
import { clip, slug } from "../../util/text";
import { stagesSplit } from "./stagedrop";

type Shape = Pick<GameSpec, "quests" | "npcs" | "dialogues" | "rules" | "regions" | "objects" | "enemies" | "bosses"> & { open?: GameSpec["open"] };

const SPEAKS_OF_CHOICE = /\b(choice|choose|chooses|chose|decide|decides|decision|pick a side|side with)\b/i;
const MAX_STAGES = 8;

const textOf = (q: Quest) => [q.title, q.desc, ...q.stages.map((s) => s.text)].join(" ");
const talksTo = (q: Quest, npc: string) => q.stages.some((s) => s.objective.type === "talk" && s.objective.ref === npc);

/** Close a label cut inside its bracket at its last whole clause; drop the bracket when nothing whole is left. */
export function closeLabel(text: string): string {
  const open = text.lastIndexOf("(");
  if (open < 0 || text.indexOf(")", open) >= 0) return text;
  const inner = text.slice(open + 1);
  const comma = inner.lastIndexOf(",");
  const head = text.slice(0, open).trim();
  return comma > 0 ? `${head} (${inner.slice(0, comma).trim()})` : head;
}

function homeMission(s: Shape, owner: Npc): { quest: Quest; finale: boolean } | null {
  const story = s.quests.filter((q) => q.mission?.kind === "story");
  const finale = s.quests.find((q) => q.mission?.kind === "finale");
  const talking = story.filter((q) => talksTo(q, owner.id));
  const pick = (list: Quest[]) => list.filter((q) => SPEAKS_OF_CHOICE.test(textOf(q))).pop() ?? list[list.length - 1];
  const byTalk = pick(talking);
  if (byTalk) return { quest: byTalk, finale: false };
  const byText = story.filter((q) => SPEAKS_OF_CHOICE.test(textOf(q))).pop();
  if (byText) return { quest: byText, finale: false };
  if (finale && finale.stages.length >= 1 && owner.region && owner.region === finaleRegion(s as unknown as GameSpec)) return { quest: finale, finale: true };
  const last = story[story.length - 1];
  return last ? { quest: last, finale: false } : finale ? { quest: finale, finale: true } : null;
}

function usedFlags(s: Shape): Set<string> {
  const out = new Set<string>();
  const scan = (acts: { do: string; ref: string }[]) => acts.forEach((a) => a.do === "set_flag" && out.add(a.ref));
  for (const q of s.quests) (scan(q.rewards), q.stages.forEach((st) => (scan(st.then), scan(st.begin ?? []))));
  for (const d of s.dialogues) for (const n of d.nodes) (scan(n.do), n.choices.forEach((c) => scan(c.do)));
  for (const r of s.rules) scan(r.do);
  return out;
}

/** Put each ending's unmet choice into a story mission. Mutates `s`; returns what changed. */
export function settleEndingChoices(s: Shape, fix: (m: string) => void = () => {}): string[] {
  const changes: string[] = [];
  const say = (m: string) => (changes.push(m), fix(m));
  const done = new Set<string>();
  const flags = usedFlags(s);
  for (const r of unreachableEndings(s as unknown as GameSpec)) {
    for (const site of r.sites) {
      const key = `${site.dialogueIndex}:${site.nodeIndex}`;
      if (done.has(key)) continue;
      done.add(key);
      const d = s.dialogues[site.dialogueIndex] as Dialogue;
      const node = d.nodes[site.nodeIndex]!;
      const owner = s.npcs.find((n) => n.dialogue === d.id);
      if (!owner) continue;
      const home = homeMission(s, owner);
      if (!home) continue;
      const q = home.quest;
      const lastTalk = q.stages.map((st, i) => (st.objective.type === "talk" && st.objective.ref === owner.id ? i : -1)).filter((i) => i >= 0).pop();
      const finaleLast = home.finale ? q.stages.length - 1 : q.stages.length;
      // A full mission with no talk to that person: no stage of the story is overwritten for the choice. The ending
      // stays unreachable and the ladder drops it with a line the creator sees (dropUnreachableEndings).
      if (!(lastTalk !== undefined && lastTalk < finaleLast) && q.stages.length >= MAX_STAGES) continue;
      // One flag every option sets: the mission's stage waits on it whichever the player picks.
      let decided = slug(`${node.id}_decided`, "choice_decided");
      for (let i = 2; flags.has(decided); i++) decided = `${slug(node.id, "choice")}_decided_${i}`;
      flags.add(decided);
      for (const c of node.choices) {
        c.do.push({ do: "set_flag", ref: decided, n: 0, at: "", text: "" });
        const closed = closeLabel(c.text);
        if (closed !== c.text) (say(`dialogue ${d.id}: the option "${c.text}" was cut inside its bracket; it reads "${closed}"`), (c.text = closed));
      }
      const stage = { text: clip(`Tell ${owner.name} your choice`, 80), objective: { type: "choice" as const, ref: decided, to: "", n: 1 }, then: [] };
      if (lastTalk !== undefined && lastTalk < finaleLast) {
        const st = q.stages[lastTalk]!;
        st.objective = stage.objective;
        st.text = stage.text;
      } else {
        // A stage put in before stage `finaleLast`: rules on that stage and later ones move up by one (a rule on the
        // stage before it still fires when that stage completes, which is when the choice stage begins).
        if (finaleLast < q.stages.length) for (const m of stagesSplit(s.rules, q.id, finaleLast, 2)) say(m);
        q.stages.splice(finaleLast, 0, stage);
      }
      // The person opens on the choice while the mission runs; nothing else leads into it.
      for (const n of d.nodes) if (n !== node && !n.choices.length && n.next === node.id) n.next = "end";
      d.starts = d.starts.filter((st) => st.node !== node.id);
      d.starts.unshift({ node: node.id, if: [{ test: "quest", ref: q.id, op: "active", n: 0 }, { test: "flag", ref: decided, op: "not", n: 0 }] });
      say(`ending ${r.ending}: its choice (${d.id}, ${node.id}) was never put to the player before the end; mission ${q.id} now asks for it (${home.finale ? "before the finale's last stage" : "a choice stage"})`);
    }
  }
  return changes;
}

/**
 * The ladder's last resort cuts story missions; one of them may have held the choice an ending reads.
 * Such an ending is dropped (with any set_ending naming it) rather than shipped unreachable: the
 * ending that always applies stays. Mutates `s`; returns what changed.
 */
export function dropUnreachableEndings(s: GameSpec): string[] {
  const story = s.open?.story;
  if (!story?.endings.length) return [];
  const gone = new Set(unreachableEndings(s).map((r) => r.ending).filter((id) => story.endings.find((e) => e.id === id)?.if.length));
  if (!gone.size) return [];
  const titles = new Map(story.endings.map((e) => [e.id, e.title || e.id]));
  story.endings = story.endings.filter((e) => !gone.has(e.id));
  const strip = (acts: { do: string; ref: string }[]) => {
    for (let i = acts.length - 1; i >= 0; i--) if (acts[i]!.do === "set_ending" && gone.has(acts[i]!.ref)) acts.splice(i, 1);
  };
  for (const q of s.quests) (strip(q.rewards), q.stages.forEach((st) => (strip(st.then), strip(st.begin ?? []))));
  for (const d of s.dialogues) for (const n of d.nodes) (strip(n.do), n.choices.forEach((c) => strip(c.do)));
  for (const r of s.rules) strip(r.do);
  // One plain line per ending for the creator's list of changes (the ladder carries it there).
  return [...gone].map((id) => `The ending "${titles.get(id) ?? id}" was left out: the mission that put its choice to the player was cut to make the game playable.`);
}

export function settleForcedEndings(s: Shape, fix: (m: string) => void = () => {}): string[] {
  const forced = forcedEndings(s as unknown as GameSpec);
  if (!forced.length) return [];
  const endings = s.open!.story!.endings;
  const changes: string[] = [];
  for (const f of [...forced].reverse()) f.list.splice(f.index, 1);
  const byDefault = forced.map((f) => endings.findIndex((e) => e.id === f.ending)).filter((i) => i >= 0 && !endings[i]!.if.length).pop();
  const firstPlain = endings.findIndex((e) => !e.if.length);
  if (byDefault !== undefined && byDefault > firstPlain) endings.splice(firstPlain, 0, ...endings.splice(byDefault, 1));
  for (const f of forced) changes.push(`${f.path}: set_ending ${f.ending} ran in every playthrough and beat the player's choice; removed, so the choice decides the ending`);
  const emptied = new Set(forced.map((f) => f.list).filter((l) => !l.length));
  s.rules = s.rules.filter((r) => !emptied.has(r.do));
  changes.forEach(fix);
  return changes;
}
