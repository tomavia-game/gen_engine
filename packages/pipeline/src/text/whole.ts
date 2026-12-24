import { bossIsPerson, overLimit, splitSentences, wholeSentences, wordCount, type GameSpec, type Item, type TextKind } from "@gen/spec";
import {
  callsToStep, cannotSpeak, dropPlayerName, forEachActionList, gameNames, isFiller, joinedThoughts, nameCounter, namedAgain, namesPhrase, restatesName, retoldLines, signsFor, splitThoughts, textKinds, wrongCounts, writtenLimits,
  type KindedText,
} from "@gen/verify";
import { setText } from "./keys";
import { answersFor } from "./phases";
import { needsCard, openCards, saysNoMore } from "./cards";
import { engineHints, neverShown, oneTelling, sayWhatIsShown, trackerWords } from "./shown";
import { slotOf, standIn } from "./visits";

type Spec = GameSpec;
type Dialogue = Spec["dialogues"][number];
type Node = Dialogue["nodes"][number];

const ABILITY_TEXT: Record<string, string> = {
  double_jump: "Lets you jump a second time in mid-air.",
  dash: "Lets you dash out of the way of an attack.",
  wall_jump: "Lets you slide down walls and jump off them.",
  glide: "Lets you glide down from a jump.",
  ground_pound: "Lets you slam down from the air and break weak floors.",
  stomp: "Lets you hurt an enemy by landing on its head.",
  sprint: "Lets you run instead of dodging.",
  swim: "Lets you swim in deep water.",
  shield_block: "Lets you block hits from the front.",
  magnet: "Draws pickups to you from a distance.",
  light: "Lights up dark places around you.",
  hotwire: "Lets you drive vehicles that belong to other people.",
  vault: "Lets you hop over low walls and between rooftops.",
  climb: "Lets you climb ladders, drainpipes and vines.",
  sneak: "Lets you move quietly, so guards only notice you from close by.",
};

const NEEDS_NO_TEXT: ReadonlySet<string> = new Set(["currency", "material", "block", "seed", "vehicle", "tool", "blueprint"]);

export function engineItemText(spec: Spec, it: Item): string | null {
  if (it.kind === "ability") return ABILITY_TEXT[it.ref] ?? null;
  if (it.kind === "consumable" && !it.n) return "Restores 30% of your health.";
  if (it.kind === "heal" || it.kind === "consumable") return it.n > 0 && it.n <= 100 ? (it.n === 100 ? "Restores all of your health." : `Restores ${Math.round(it.n)}% of your health.`) : null;
  if (it.kind === "food") return "Fills you up and heals you a little.";
  if (it.kind === "ammo") {
    const gun = spec.weapons.find((w) => w.id === it.ref);
    return gun ? `Loads the ${gun.name}.` : "";
  }
  if (it.kind === "armor") return "Takes some of the damage for you until it wears out.";
  if (it.kind === "key") return "";
  return NEEDS_NO_TEXT.has(it.kind) ? "" : null;
}

const PICKED_UP = /\b(?:got|found|picked up|received|took|collected|gave you|yours|obtained|acquired|added)\b/i;
const FINISHED = /\b(?:quest|mission|job|objective)s? (?:is |are )?(?:complete[d]?|done|finished|updated|started|accepted)\b/i;

function showsNothingNew(spec: Spec, text: string): boolean {
  if (FINISHED.test(text)) return true;
  const named = spec.items.some((i) => namesPhrase(text, i.name));
  return named && (PICKED_UP.test(text) || wordCount(text) <= 3);
}

export const LEAVE_OUT: ReadonlySet<TextKind> = new Set(["questDesc", "actIntro", "item", "bark", "smallTalk", "toast", "banner", "call", "boss"]);
const NEVER_LEFT_OUT = /^(?:regions\[\d+\]\.intro|upgrades\[\d+\]\.desc)$/;

const PASSING: ReadonlySet<TextKind> = new Set(["bark", "smallTalk", "call"]);

const PLAIN_REPLIES = ["Can we talk about this later?", "Not now, please.", "Please go. It isn't safe here."] as const;

export const plainTalk = (spec: Spec, node: Node | undefined): string => standIn(spec, slotOf(node?.id ?? "") || "greeting");

export function nodeAt(spec: Spec, path: string): Node | undefined {
  const m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]/.exec(path);
  return m ? spec.dialogues[Number(m[1])]?.nodes[Number(m[2])] : undefined;
}

const ENDS = new Set(["", "end"]);

function canDropNode(d: Dialogue, n: Node): boolean {
  if (slotOf(n.id) || n.who === "player" || n.choices.length || n.do.length || n.next === n.id) return false;
  const starts = d.starts.filter((s) => s.node === n.id);
  if (!starts.length || !ENDS.has(n.next)) return true;
  return starts.every((s) => s.if.length > 0) && d.starts.some((s) => s.node !== n.id) && !replaysWithout(d, n);
}

function givesOrAsks(d: Dialogue, from: string): boolean {
  const seen = new Set<string>();
  for (let n = d.nodes.find((x) => x.id === from); n && !seen.has(n.id); n = d.nodes.find((x) => x.id === n!.next)) {
    seen.add(n.id);
    if (n.choices.length || n.do.some((a) => a.do !== "set_flag")) return true;
  }
  return false;
}

function replaysWithout(d: Dialogue, n: Node): boolean {
  const at = d.starts.findIndex((s) => s.node === n.id);
  return d.starts.slice(at + 1).some((s) => s.node !== n.id && givesOrAsks(d, s.node));
}

const isHint = (line: KindedText) => line.kind === "sign" && !/^objects\[/.test(line.path);

export function canLeaveOut(spec: Spec, line: KindedText): boolean {
  if (isHint(line)) return true;
  const card = /^quests\[(\d+)\]\.desc$/.exec(line.path);
  if (card && wholeSentences(spec.meta.text) && needsCard(spec, spec.quests[Number(card[1])]!)) return false;
  const boss = /^bosses\[(\d+)\]\.intro$/.exec(line.path);
  if (boss && bossIsPerson(spec.bosses[Number(boss[1])]!, spec.npcs)) return false;
  if (LEAVE_OUT.has(line.kind) && !NEVER_LEFT_OUT.test(line.path)) return true;
  const m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.text$/.exec(line.path);
  const d = m ? spec.dialogues[Number(m[1])] : undefined;
  const node = d?.nodes[Number(m?.[2])];
  return !!d && !!node && canDropNode(d, node);
}

const ACQUAINTED = /^(?:met|talked|spoke|seen|visited)_/;
const metFlag = (c: Dialogue["starts"][number]["if"][number]) => c.test === "flag" && ACQUAINTED.test(c.ref);
export const hasNotMet = (list: Dialogue["starts"][number]["if"]): boolean => list.length > 0 && list.every((c) => metFlag(c) && c.op === "not");
const onlyRemembers = (d: Dialogue) => d.nodes.every((n) => [...n.do, ...n.choices.flatMap((c) => c.do)].every((a) => a.do === "set_flag"));

function firstWordsAgain(spec: Spec, d: Dialogue): number {
  const first = d.starts.find((s) => hasNotMet(s.if));
  const later = d.starts.find((s) => !s.if.length);
  const node = d.nodes.find((n) => n.id === later?.node);
  if (!first || !node || node.choices.length || !ENDS.has(node.next) || !onlyRemembers(d) || worthReturning(spec, node.text)) return 0;
  d.starts = [...d.starts.filter((s) => s !== first && s !== later), { ...first, if: [] }];
  if (!d.starts.some((s) => s.node === node.id) && !d.nodes.some((n) => n.next === node.id || n.choices.some((c) => c.next === node.id))) d.nodes = d.nodes.filter((n) => n !== node);
  return 1;
}

const DONE_LINES = { regional: 1, open: 2 } as const;
const STRANGERS = 1;
const CALLS = { lean: 3, bare: 2 } as const;
const OPPONENT_LINES = { lean: 4, bare: 3 } as const;
const RETURN_WORDS = { least: 6, most: 14 } as const;

const amountOf = (spec: Spec): "lean" | "bare" => (spec.meta.text?.density === "bare" ? "bare" : "lean");

function worthReturning(spec: Spec, text: string): boolean {
  const n = wordCount(text);
  return n >= RETURN_WORDS.least && n <= RETURN_WORDS.most && !isFiller(text) && !nameCounter(spec)(text).length && !signsFor("dialogue", text, gameNames(spec), true).length;
}

export function spareSlots(spec: Spec): number {
  let spared = 0;
  const clear = (n: Node) => { n.text = ""; spared++; };
  for (const d of spec.dialogues) {
    spared += firstWordsAgain(spec, d);
    const answers = new Set(d.nodes.flatMap((n) => n.choices.map((c) => c.next)));
    const heads = new Set(d.starts.map((s) => s.node));
    for (const n of d.nodes) if (!heads.has(n.id) && !answers.has(n.id) && canDropNode(d, n)) clear(n);
    let done = 0;
    for (const s of d.starts) {
      const n = d.nodes.find((x) => x.id === s.node);
      if (!n?.text || !s.if.length || !canDropNode(d, n) || s.if.some((c) => c.test === "flag" && !metFlag(c))) continue;
      if (s.if.some((c) => c.op === "done") && done < DONE_LINES[spec.open ? "open" : "regional"]) done++;
      else clear(n);
    }
  }
  const keepsWhy = (spec.open?.family === "city" || spec.open?.family === "both") && amountOf(spec) === "lean";
  for (const q of spec.quests) if (q.desc.trim() && !needsCard(spec, q) && !(keepsWhy && saysNoMore(spec, q.title))) { q.desc = ""; spared++; }
  let strangers = 0;
  for (const n of spec.npcs) {
    if (n.dialogue || !n.barks?.length) continue;
    const keep = strangers < STRANGERS ? 1 : 0;
    spared += Math.max(0, n.barks.length - keep);
    n.barks = n.barks.slice(0, keep);
    strangers += keep;
  }
  for (const p of spec.peds ?? []) {
    const keep = p.lines?.length && strangers < STRANGERS ? 1 : 0;
    spared += Math.max(0, (p.lines?.length ?? 0) - keep);
    if (p.lines) p.lines = p.lines.slice(0, keep);
    strangers += keep;
  }
  dropEmptyText(spec);
  openCards(spec);
  return spared;
}

function dropEmptyNodes(spec: Spec): number {
  let dropped = 0;
  for (const d of spec.dialogues) {
    for (const n of [...d.nodes]) {
      if (n.text.trim() || !canDropNode(d, n)) continue;
      const to = (id: string) => (id === n.id ? n.next || "end" : id);
      if (ENDS.has(n.next)) d.starts = d.starts.filter((s) => s.node !== n.id);
      d.starts.forEach((s) => { s.node = to(s.node); });
      d.nodes.forEach((o) => { o.next = to(o.next); o.choices.forEach((c) => { c.next = to(c.next); }); });
      d.nodes = d.nodes.filter((o) => o !== n);
      dropped++;
    }
    for (const n of d.nodes) if (!n.text.trim() && n.who !== "player" && d.starts.some((s) => s.node === n.id)) n.text = plainTalk(spec, n);
  }
  return dropped;
}

export function dropEmptyText(spec: Spec): void {
  dropEmptyNodes(spec);
  for (const n of spec.npcs) if (n.barks) n.barks = n.barks.filter((b) => b.text.trim());
  for (const p of spec.peds ?? []) if (p.lines) p.lines = p.lines.filter((l) => l.trim());
  spec.text.intro = spec.text.intro.filter((l) => l.trim());
  spec.text.hints = spec.text.hints.filter((h) => h.text.trim());
  for (const b of spec.behaviors) for (const s of b.states) for (const steps of [s.enter, s.tick]) {
    for (let i = steps.length - 1; i >= 0; i--) { const st = steps[i]!; if (st.do === "say" && !st.text.trim()) steps.splice(i, 1); }
  }
  forEachActionList(spec, (list) => {
    const acts = list as unknown as { do: string; text?: string }[];
    for (let i = acts.length - 1; i >= 0; i--) if (["toast", "banner", "hint", "call"].includes(acts[i]!.do) && !acts[i]!.text?.trim()) acts.splice(i, 1);
  });
  spec.rules = spec.rules.filter((r) => r.do.length);
}

function stepsAsShown(spec: Spec, put: (path: string, before: string, text: string, why: string) => void): void {
  spec.quests.forEach((q, qi) => q.stages.forEach((s, si) => {
    const own = trackerWords(spec, q, s);
    if (own) put(`quests[${qi}].stages[${si}].text`, s.text, own, "the tracker's own words");
  }));
}

const ASIDE_IN_CHOICE = /\s*\([^)]*\)\s*$/;

function hush(spec: Spec): void {
  for (const b of spec.bosses) {
    if (!cannotSpeak(spec, b)) continue;
    b.intro = "";
    b.defeat = "";
    for (const ph of b.phases) ph.bark = "";
  }
}

function plainChoices(spec: Spec): void {
  for (const d of spec.dialogues) for (const n of d.nodes) {
    const plain = n.choices.map((c) => c.text.replace(ASIDE_IN_CHOICE, "").trim());
    if (new Set(plain).size === plain.length && plain.every((t) => wordCount(t) > 0)) n.choices.forEach((c, i) => { c.text = plain[i]!; });
  }
}

export const OPENING_STEP = /^(?:your goal|first\b|the first step|you start|start in|talk to|go to|head to|defeat|collect|find|reach)\b/i;

function straighten(spec: Spec): void {
  for (const s of textKinds(spec)) {
    const plain = s.text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').trim();
    if (plain !== s.text) setText(spec, s.path, plain);
  }
}

function linesOver(spec: Spec, draft: boolean): KindedText[] {
  const amount = amountOf(spec);
  const lines = textKinds(spec);
  const calls = lines.filter((l) => l.kind === "call");
  const steps = new Set(draft ? [] : callsToStep(spec, calls).map((l) => l.path));
  const out = calls.filter((l) => steps.has(l.path));
  const kept = calls.filter((l) => !steps.has(l.path));
  const foes = new Set(spec.bosses.map((b) => b.name));
  kept.sort((a, b) => Number(foes.has(a.speaker ?? "")) - Number(foes.has(b.speaker ?? "")));
  const mine = new Set<string>();
  const turn = [...kept.filter((l) => !mine.has(l.speaker ?? "") && mine.add(l.speaker ?? "")), ...kept];
  const stay = new Set([...new Set(turn)].slice(0, CALLS[amount]));
  out.push(...kept.filter((l) => !stay.has(l)));
  const rank = (l: KindedText) => (/\.phases\[/.test(l.path) ? 0 : l.kind === "bark" ? 1 : l.kind === "call" ? 2 : l.kind === "dialogue" ? 3 : 4);
  for (const b of spec.bosses) {
    const said = lines.filter((l) => l.spoken && l.kind !== "choice" && l.speaker === b.name && !out.includes(l));
    const spare = said.filter((l) => canLeaveOut(spec, l)).map((l, i) => ({ l, i })).sort((x, y) => rank(x.l) - rank(y.l) || y.i - x.i);
    out.push(...spare.slice(0, Math.max(0, said.length - OPPONENT_LINES[amount])).map((x) => x.l));
  }
  return out;
}

const asWord = (n: number) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n] ?? String(n);

function countRight(spec: Spec, put: (path: string, before: string, text: string, why: string) => void): void {
  for (const c of wrongCounts(spec)) {
    if (/\.stages\[/.test(c.path)) continue;
    if (/^items\[/.test(c.path)) put(c.path, c.text, splitSentences(c.text).filter((s) => !new RegExp(`\\b${c.said}\\b`).test(s)).join(" "), "a number the game does not ask for");
    else if (!/^an?$/.test(c.said)) {
      const n = /^\d/.test(c.said) ? String(c.asked) : asWord(c.asked);
      put(c.path, c.text, c.text.replace(new RegExp(`\\b${c.said}\\b`), /^[A-Z]/.test(c.said) ? `${n.charAt(0).toUpperCase()}${n.slice(1)}` : n), "the number the step asks for");
    }
  }
}

export function settleWhole(spec: Spec, draft = false): string[] {
  const limits = writtenLimits(spec);
  if (!limits || !wholeSentences(spec.meta.text)) return [];
  const out: string[] = [];
  const put = (path: string, before: string, text: string, why: string) => {
    if (before !== text && setText(spec, path, text)) out.push(`${path}: ${why}`);
  };
  straighten(spec);
  hush(spec);
  plainChoices(spec);
  const intro = spec.text.intro.filter((l) => l.trim() && !OPENING_STEP.test(l)).slice(0, limits.introLines);
  if (intro.length !== spec.text.intro.length) out.push(`text.intro: ${spec.text.intro.length} lines, ${intro.length} kept`);
  spec.text.intro = intro;
  spec.regions.forEach((r, i) => { if (r.intro.trim()) put(`regions[${i}].intro`, r.intro, r.name, "the banner is the name"); });
  spec.items.forEach((it, i) => {
    if (it.kind === "note") return;
    const own = engineItemText(spec, it);
    if (own !== null) put(`items[${i}].desc`, it.desc, own, own ? "written by the engine" : "left empty, the screen already says it");
    else if (it.desc && (restatesName(it.name, it.desc) || isFiller(it.desc))) put(`items[${i}].desc`, it.desc, "", "left empty, it only said the name again");
  });
  spec.npcs.forEach((n, i) => {
    if (!n.barks?.length || !n.dialogue) return;
    const kept = n.barks.filter((b) => b.if.some((c) => c.test === "flag"));
    if (kept.length !== n.barks.length) out.push(`npcs[${i}].barks: ${n.barks.length - kept.length} left out, the conversation says it`);
    n.barks = kept;
  });
  const names = gameNames(spec);
  for (const a of answersFor(spec)) put(a.path, a.before, a.text, "the banner says what to do");
  countRight(spec, put);
  stepsAsShown(spec, put);
  sayWhatIsShown(spec);
  engineHints(spec);
  if (!draft) put("meta.synopsis", spec.meta.synopsis, oneTelling(spec) || spec.meta.synopsis, "the tagline has already said it");
  if (amountOf(spec) === "bare") spec.quests.forEach((q, i) => { if (q.desc.trim() && !needsCard(spec, q)) put(`quests[${i}].desc`, q.desc, "", "the title and the first step say it"); });
  const unseen = neverShown(spec);
  for (const l of linesOver(spec, draft)) put(l.path, l.text, "", l.kind === "call" ? "this game has enough calls" : "the opponent has said enough");
  for (const s of textKinds(spec)) {
    if (unseen.has(s.path) || !canLeaveOut(spec, s) || (draft && s.kind === "call")) continue;
    if (isHint(s)) {
      const parts = splitSentences(s.text);
      const plain = parts.filter((p) => !signsFor("sign", p, names, false).some((h) => h.sign === "mood"));
      if (plain.length < parts.length) put(s.path, s.text, plain.join(" "), "a hint says what the button does");
      continue;
    }
    const gone = (PLAIN_REPLIES as readonly string[]).includes(s.text) ? "nothing left for them to say"
      : limits.byKind[s.kind].words === 0 ? "this game leaves it out"
        : (s.kind === "toast" && showsNothingNew(spec, s.text)) ? "the screen already shows it"
          : signsFor(s.kind, s.text, names, s.spoken).length && !/^dialogues/.test(s.path) ? "left out, it still read as machine-written" : "";
    if (gone) put(s.path, s.text, "", gone);
  }
  const said = textKinds(spec).filter((l) => l.spoken && l.kind !== "choice" && l.text.trim());
  const talkFirst = [...said.filter((l) => !PASSING.has(l.kind)), ...said.filter((l) => PASSING.has(l.kind))];
  for (const i of retoldLines(talkFirst.map((l) => l.text), names, "likely")) if (PASSING.has(talkFirst[i]!.kind) && !(draft && talkFirst[i]!.kind === "call")) put(talkFirst[i]!.path, talkFirst[i]!.text, "", "somebody has already said it");
  spec.objects.forEach((o, i) => {
    if (o.type !== "sign") return;
    const place = spec.regions.find((r) => r.id === o.region)?.name ?? spec.meta.title;
    if (!o.text.trim() || limits.byKind.sign.words === 0 || signsFor("sign", o.text, names, false).length) put(`objects[${i}].text`, o.text, place, "a sign with nothing to say names the place");
  });
  for (const s of namedAgain(spec)) put(s.path, s.text, dropPlayerName(spec, s.text), "the player's name said too often");
  const talk = textKinds(spec).filter((l) => l.spoken && l.kind !== "choice");
  for (const i of joinedThoughts(talk.map((l) => l.text), names)) {
    const l = talk[i]!;
    const two = splitThoughts(l.text, names);
    if (two !== l.text && !overLimit(two, limits.byKind[l.kind]) && !signsFor(l.kind, two, names, true).length) put(l.path, l.text, two, "two thoughts, two sentences");
  }
  dropEmptyText(spec);
  return out;
}
