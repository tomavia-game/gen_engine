import { wholeSentences, type Dialogue, type GameSpec, type Npc } from "@gen/spec";
import { forEachActionList } from "@gen/verify";

type Spec = GameSpec;
type Node = Dialogue["nodes"][number];
type Start = Dialogue["starts"][number];
type Acts = Node["do"];

export type Slot = "later" | "visit" | "before" | "reply";
const SLOT = /^(later|visit|before|reply)_/;
export const slotOf = (id: string): Slot | "" => (SLOT.exec(id)?.[1] as Slot | undefined) ?? "";
const slotId = (slot: Slot, id: string) => `${slot}_${id}`.slice(0, 48);

const STAND_INS: Record<Slot | "greeting", readonly string[]> = {
  later: ["We've already talked about this.", "Nothing has changed here since we talked.", "You've heard everything I know."],
  visit: ["Which way are we going?", "I'll stay close behind you.", "Are we going far from here?"],
  before: ["Have you got anything for me?", "Is there any news for me?", "Did somebody send you to me?"],
  reply: ["You've made your choice, then.", "Then that's settled.", "Your mind is made up, then."],
  greeting: ["What do you want from me?", "Do we have something to talk about?", "Is there something you want to say?"],
};
export const allStandIns = (): string[] => Object.values(STAND_INS).flat();
const WRITTEN_BY_CODE = new Set(allStandIns());
export const isStandIn = (text: string): boolean => WRITTEN_BY_CODE.has(text.trim());

export function standIn(spec: Spec, slot: Slot | "greeting", used: ReadonlySet<string> = new Set()): string {
  const said = new Set([...used, ...spec.dialogues.flatMap((d) => d.nodes.map((n) => n.text))]);
  return STAND_INS[slot].find((t) => !said.has(t)) ?? STAND_INS[slot][0]!;
}

const ONCE: ReadonlySet<string> = new Set(["set_flag", "add_var", "give_item", "start_quest", "grant_ability", "grant_upgrade", "offer_upgrade", "give_money", "give_vehicle", "give_property", "unlock_recipe", "spawn_item", "spawn_vehicle", "add_rep"]);
const REPEATS: ReadonlySet<string> = new Set(["advance_quest", "take_item", "recruit", "dismiss"]);
const ACQUAINTED = /^(?:met|talked|spoke|seen|visited)_/;
const ENDS = new Set(["", "end"]);
const MOST_PATHS = 64;
const MOST_NODES = 30;
const MOST_STARTS = 8;

interface Path { flags: string[]; acts: boolean; repeats: boolean; picks: boolean }

const effects = (list: Acts): Path => ({
  flags: list.filter((a) => a.do === "set_flag" && a.ref).map((a) => a.ref),
  acts: list.some((a) => ONCE.has(a.do) && !(a.do === "set_flag" && ACQUAINTED.test(a.ref))),
  repeats: list.some((a) => REPEATS.has(a.do)),
  picks: false,
});
const joined = (a: Path, b: Path): Path => ({ flags: [...a.flags, ...b.flags], acts: a.acts || b.acts, repeats: a.repeats || b.repeats, picks: a.picks || b.picks });

function pathsFrom(d: Dialogue, id: string, seen: readonly string[] = []): Path[] {
  const n = d.nodes.find((x) => x.id === id);
  if (!n || seen.includes(id)) return [effects([])];
  const on = [...seen, id];
  const rest = n.choices.length
    ? n.choices.flatMap((c) => pathsFrom(d, c.next, on).map((p) => ({ ...joined(effects(c.do), p), picks: true })))
    : pathsFrom(d, n.next, on);
  return rest.slice(0, MOST_PATHS).map((p) => joined(effects(n.do), p));
}

const readsOnly = (s: Start, flag: string) => s.if.length === 1 && s.if[0]!.test === "flag" && s.if[0]!.ref === flag && s.if[0]!.op === "is";
const hasNot = (s: Start, flag: string) => s.if.some((c) => c.test === "flag" && c.ref === flag && c.op === "not");
export const ownerOf = (spec: Spec, d: Dialogue): Npc | undefined => spec.npcs.find((n) => n.dialogue === d.id);

function flagsOver(paths: readonly Path[]): string[] {
  const shared = paths[0]!.flags.find((f) => paths.every((p) => p.flags.includes(f)));
  return shared ? [shared] : [...new Set(paths.flatMap((p) => p.flags.slice(0, 1)))];
}

function endsAlone(spec: Spec, flags: readonly string[]): boolean {
  let cleared = false;
  forEachActionList(spec, (list) => { if (list.some((a) => a.do === "clear_flag" && flags.includes(a.ref))) cleared = true; });
  return !cleared && !(flags.length > 1 && spec.quests.some((q) => q.stages.some((s) => s.objective.type === "choice" && flags.includes(s.objective.ref))));
}

const node = (id: string, who: string, text: string): Node => ({ id, who, text, emote: "neutral", next: "end", choices: [], do: [] });

function addNode(spec: Spec, d: Dialogue, slot: Slot, id: string, who: string): string {
  const name = slotId(slot, id);
  if (!d.nodes.some((n) => n.id === name)) d.nodes.push(node(name, who, standIn(spec, slot)));
  return name;
}

const roomIn = (d: Dialogue) => d.nodes.length < MOST_NODES && d.starts.length < MOST_STARTS;

function playOnce(spec: Spec, d: Dialogue, npc: Npc, s: Start): void {
  const paths = pathsFrom(d, s.node);
  if (!paths.some((p) => p.acts) || paths.some((p) => p.repeats)) return;
  const first = d.nodes.find((n) => n.id === s.node);
  const silent = paths.filter((p) => !p.flags.length);
  let flags = flagsOver(paths);
  if (silent.length && silent.every((p) => p.acts || !p.picks)) {
    if (!first) return;
    flags = [slotFlag(npc)];
    first.do.push({ do: "set_flag", ref: flags[0]!, at: "", text: "", n: 0 } as Acts[number]);
  }
  if (!flags.length || !endsAlone(spec, flags)) return;
  for (const flag of flags.filter((f) => !hasNot(s, f))) {
    const reads = d.starts.find((x) => x !== s && (readsOnly(x, flag) || (x.if.length === s.if.length + 1 && x.if.some((c) => c.test === "flag" && c.ref === flag && c.op === "is") && slotOf(x.node) === "later")));
    if (!reads && !roomIn(d)) return;
    const again: Start = reads ?? { node: addNode(spec, d, "later", s.node, first && first.who !== "player" && first.who !== "narrator" ? first.who : npc.id), if: [...structuredClone(s.if), { test: "flag", ref: flag, op: "is", n: 0 }] };
    if (reads && d.starts.indexOf(reads) < d.starts.indexOf(s)) continue;
    d.starts = d.starts.filter((x) => x !== again);
    d.starts.splice(d.starts.indexOf(s), 0, again);
  }
}

const slotFlag = (npc: Npc) => `met_${npc.id}`.slice(0, 48);

function handedOverBy(spec: Spec, item: string): string {
  const elsewhere = JSON.stringify([spec.regions, spec.objects, spec.enemies, spec.bosses, spec.rules, spec.quests.map((q) => [q.rewards, q.stages.map((s) => [s.begin, s.then])]), spec.npcs.map((n) => n.shop)]);
  if (elsewhere.includes(`"${item}"`)) return "";
  for (const d of spec.dialogues) for (const s of d.starts) {
    if (!d.nodes.some((n) => [...n.do, ...n.choices.flatMap((c) => c.do)].some((a) => a.do === "give_item" && a.ref === item))) continue;
    const flags = flagsOver(pathsFrom(d, s.node));
    if (flags.length === 1) return flags[0]!;
  }
  return "";
}

function waitForDelivery(spec: Spec, d: Dialogue, npc: Npc): void {
  const s = d.starts[d.starts.length - 1]!;
  if (s.if.length || !pathsFrom(d, s.node).some((p) => p.acts) || !roomIn(d)) return;
  const brings = spec.quests.filter((q) => !q.mission && (q.auto || q.main)).flatMap((q) => q.stages).find((x) => x.objective.type === "deliver" && x.objective.to === npc.id)?.objective.ref;
  const flag = brings ? handedOverBy(spec, brings) : "";
  if (!flag) return;
  s.if = [{ test: "flag", ref: flag, op: "is", n: 0 }];
  d.starts.push({ node: addNode(spec, d, "before", s.node, npc.id), if: [] });
}

function answerEach(spec: Spec, d: Dialogue, npc: Npc): void {
  for (const n of [...d.nodes]) {
    if (n.choices.length < 2) continue;
    const silent = n.choices.filter((c) => ENDS.has(c.next) && !c.do.some((a) => ["start_dialogue", "win", "lose", "teleport"].includes(a.do)));
    if (!silent.length || d.nodes.length >= MOST_NODES) continue;
    const reply = addNode(spec, d, "reply", n.id, n.who === "player" || n.who === "narrator" ? npc.id : n.who);
    for (const c of silent) c.next = reply;
  }
}

function duringTheirJob(spec: Spec, npc: Npc): void {
  const d = spec.dialogues.find((x) => x.id === npc.dialogue);
  if (!d) return;
  for (const q of spec.quests) {
    if (!q.mission || !q.stages.some((s) => s.objective.type === "escort" && s.objective.ref === npc.id)) continue;
    if (d.starts.some((s) => s.if.some((c) => c.test === "quest" && c.ref === q.id && c.op === "active")) || !roomIn(d)) continue;
    d.starts.unshift({ node: addNode(spec, d, "visit", q.id, npc.id), if: [{ test: "quest", ref: q.id, op: "active", n: 0 }] });
  }
}

export function mustSpeak(spec: Spec): Set<string> {
  const out = new Set<string>();
  for (const q of spec.quests) {
    if (q.mission?.giver) out.add(q.mission.giver);
    for (const { objective: o } of q.stages) {
      if (o.type === "talk" || o.type === "escort") out.add(o.ref);
      if (o.type === "deliver") out.add(o.to);
    }
  }
  return out;
}

function giveVoice(spec: Spec): void {
  const needed = mustSpeak(spec);
  for (const npc of spec.npcs) {
    if (!needed.has(npc.id) || spec.dialogues.some((d) => d.id === npc.dialogue)) continue;
    const base = `${npc.id}_talk`.slice(0, 44);
    let id = base;
    for (let k = 2; spec.dialogues.some((d) => d.id === id); k++) id = `${base}_${k}`;
    spec.dialogues.push({ id, starts: [{ node: "hello", if: [] }], nodes: [node("hello", npc.id, standIn(spec, "greeting"))] });
    npc.dialogue = id;
  }
}

export function settleVisits(spec: Spec): void {
  if (!wholeSentences(spec.meta.text)) return;
  giveVoice(spec);
  const talks = spec.dialogues.flatMap((d) => { const npc = ownerOf(spec, d); return npc ? [{ d, npc }] : []; });
  for (const { d, npc } of talks) for (const s of [...d.starts]) playOnce(spec, d, npc, s);
  for (const { d, npc } of talks) waitForDelivery(spec, d, npc);
  for (const { d, npc } of talks) answerEach(spec, d, npc);
  for (const npc of spec.npcs) duringTheirJob(spec, npc);
}

export const playsOnce = (d: Dialogue, s: Start): boolean => {
  const flags = new Set(pathsFrom(d, s.node).flatMap((p) => p.flags));
  return hasNotRead(s, flags) || d.starts.slice(0, d.starts.indexOf(s)).some((x) => x.if.some((c) => c.test === "flag" && c.op === "is" && flags.has(c.ref)));
};
const hasNotRead = (s: Start, flags: ReadonlySet<string>) => s.if.some((c) => c.test === "flag" && c.op === "not" && flags.has(c.ref));

const ASKED: Record<Slot | "greeting", string> = {
  later: "Say what is on this person's mind when the player comes back, in about ten words that stay true however often they are heard.",
  visit: "Say what this person says to the player who has come for them, true at every step of that job.",
  before: "Say what this person says before the player has anything to hand over.",
  reply: "Answer what the player has just said, in words that fit every answer named in the brackets.",
  greeting: "Say who is in trouble and what this person fears or wants, in words that stay true before, during and after every job.",
};

export function unwrittenTalk(spec: Spec): Map<string, string[]> {
  const out = new Map<string, string[]>();
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    if (isStandIn(n.text)) out.set(`dialogues[${di}].nodes[${ni}].text`, [`Nobody has written this line yet. ${ASKED[slotOf(n.id) || "greeting"]}`]);
  }));
  return out;
}
