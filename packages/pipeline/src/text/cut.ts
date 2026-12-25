import { endsCutOff, overLimit, splitSentences, wordCount, type GameSpec, type TextKind, type TextLimit, type TextLimits } from "@gen/spec";
import {
  TIC, dropName, gameNames, isFiller, mentions, keptTextIssues, nameCounter, namedAgain, namesPhrase, questTitles, recitedTitle, stageLineFits, startsWithVerb, tellsFor, textKinds, winNames, writtenLimits,
  type KindedText, type NameCounter,
} from "@gen/verify";
import { getText, setText } from "./keys";
import { TOKEN, eachSentence, maskOf, startAfresh, strands, upperFirst, type Mask } from "./masks";
import { cleanTics, goalTemplate, stepPhrase, stepText } from "./templates";
import { UNTELL, dropTelling } from "./untell";

type Spec = GameSpec;

interface Desk {
  spec: Spec;
  limits: TextLimits;
  names: string[];
  mask: Mask;
  titles: string[];
  named: NameCounter;
}

const BEHAVIOR = /^behaviors\[(\d+)\]\.states\[(\d+)\]\.steps\[(\d+)\]\.text$/;

function realPath(spec: Spec, path: string): string {
  const m = BEHAVIOR.exec(path);
  if (!m) return path;
  const enter = spec.behaviors[Number(m[1])]?.states[Number(m[2])]?.enter.length ?? 0;
  const i = Number(m[3]);
  return `behaviors[${m[1]}].states[${m[2]}].${i < enter ? `enter[${i}]` : `tick[${i - enter}]`}.text`;
}
const read = (spec: Spec, path: string) => getText(spec, realPath(spec, path)) ?? "";
const write = (spec: Spec, path: string, text: string) => setText(spec, realPath(spec, path), text);

export const spokenWords = (text: string) => wordCount(text.replace(/[—–;…]|\.\.\./g, " "));

const TALK: ReadonlySet<TextKind> = new Set(["dialogue", "bark", "smallTalk", "call", "ending", "actIntro"]);
const EMPTIABLE: ReadonlySet<TextKind> = new Set(["questDesc", "actIntro"]);

function stageAt(spec: Spec, path: string) {
  const m = /^quests\[(\d+)\]\.stages\[(\d+)\]\.text$/.exec(path);
  return m ? spec.quests[Number(m[1])]?.stages[Number(m[2])] : undefined;
}

function sound(desk: Desk, s: KindedText, from: string): (text: string) => boolean {
  const stage = stageAt(desk.spec, s.path);
  const wins = s.kind === "goal" ? winNames(desk.spec) : [];
  const names = (t: string) => !wins.length || wins.some((n) => mentions(t, n));
  const fits = (t: string) => !stage || stageLineFits(desk.spec, { ...stage, text: t });
  return (text) => wordCount(text) > 0
    && spokenWords(text) <= spokenWords(from)
    && (!endsCutOff(text) || endsCutOff(from))
    && (!TALK.has(s.kind) || !isFiller(text) || isFiller(from))
    && (names(text) || !names(from))
    && (fits(text) || !fits(from));
}

const NUMBER = /\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|twenty|fifty|hundred)\b/gi;
const numbersIn = (text: string) => (text.match(NUMBER) ?? []).map((n) => n.toLowerCase());

function dropSentence(parts: string[], ok: (parts: string[]) => boolean, counted: boolean): string[] | null {
  const alone = parts.map((s, i) => counted && numbersIn(s).some((n) => !parts.some((o, k) => k !== i && numbersIn(o).includes(n))));
  const last = parts.map((_, i) => i).reverse();
  const cost = (k: number) => (alone[k] ? 2 : 0) + (strands(parts, k) ? 1 : 0);
  for (const i of last.sort((a, b) => cost(a) - cost(b) || b - a)) {
    const rest = startAfresh(parts, i);
    if (ok(rest)) return rest;
  }
  return null;
}

const DEPENDENT = /^(?:if|when|while|after|before|once|until|as|because|since|though|although|unless|to|with|without|for|in|on|at|from|by)\b/i;

const cutClause = (sentence: string, ok: (sentence: string) => boolean): string | null => clauseBefore(sentence, ok, true) ?? clauseBefore(sentence, ok, false);

function clauseBefore(sentence: string, ok: (sentence: string) => boolean, whole: boolean): string | null {
  const stop = /[.!?]["”’)]*$/.exec(sentence)?.[0] ?? "";
  const body = stop ? sentence.slice(0, -stop.length) : sentence;
  for (const m of [...body.matchAll(/, | and | but /g)].reverse()) {
    const head = body.slice(0, m.index).replace(/[\s,:]+$/, "").replace(/ (?:and|but|or|so|then)$/i, "");
    if (wordCount(head) < 3) continue;
    const list = head.includes(", ");
    if (DEPENDENT.test(head) ? !list : whole && list && /^(?:, (?:then|and|or) | and )/.test(body.slice(m.index))) continue;
    if (m[0] === " and " && /\b(?:between|both)\b/i.test(head)) continue;
    if (m[0] !== " and " && /\b(?:not|never|no)\b|n['’]t\b/i.test(head) && /^(?:, )?(?:but )/.test(body.slice(m.index).trimStart())) continue;
    if ((head.match(/["“”(]/g) ?? []).length % 2) continue;
    if (ok(`${head}${stop}`)) return `${head}${stop}`;
  }
  return null;
}

function untitle(desk: Desk, text: string): string {
  const title = new RegExp(`(${TOKEN}):\\s*`, "g");
  return eachSentence(text, (s) => {
    if (![...s.matchAll(title)].some((m) => desk.titles.includes(desk.mask.nameOf(m[1]!)))) return s;
    const cut = s.replace(title, (all, t: string) => (desk.titles.includes(desk.mask.nameOf(t)) ? "" : all));
    return cut === s ? s : upperFirst(cut.replace(/^(?:first|next|then|later|finally|and|also),? (?=\S)/i, "").trim());
  });
}

const TRAILING_PLACE = new RegExp(` (?:at|in|on|from)(?: the)? ${TOKEN}(?=[.,!?]|$)`, "g");

function forget(desk: Desk, s: KindedText, text: string, ok: (masked: string) => boolean): string {
  const count = (t: string) => desk.named(desk.mask.show(t), s.speaker).length;
  let cur = text;
  while (count(cur) > desk.limits.anchors) {
    const parts = splitSentences(cur);
    const byNames = parts.map((p, i) => ({ i, n: count(p) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || b.i - a.i);
    const without = byNames.map(({ i }) => {
      const rest = startAfresh(parts, i);
      const both = parts.filter((_, k) => k !== i && k !== i + 1);
      return (strands(parts, i) && both.length ? both : rest).join(" ");
    });
    const lighter = parts.length > 1 ? without.find((t) => t && ok(t)) : undefined;
    const places = [...cur.matchAll(TRAILING_PLACE)].reverse().map((m) => cur.slice(0, m.index) + cur.slice(m.index + m[0].length));
    const next = lighter ?? places.find((p) => count(p) < count(cur) && ok(p)) ?? cutClause(cur, (c) => count(c) < count(cur) && ok(c));
    if (!next) break;
    cur = next;
  }
  return cur;
}

const PICKED_UP = /\b(?:got|found|picked up|received|took|collected|gave you|yours)\b/i;

function shorterTitle(desk: Desk, title: string, max: number): string | null {
  const fits = (t: string) => wordCount(t) > 1 && wordCount(t) <= max && !endsCutOff(t);
  const plain = title.replace(/^(?:the|a|an) (?=\S)/i, "");
  if (fits(plain)) return upperFirst(plain);
  const words = desk.mask.hide(title).split(/\s+/);
  for (let k = words.length - 1; k > 0; k--) {
    const head = desk.mask.show(words.slice(0, k).join(" "));
    const phraseEnds = /^[^A-Z]/.test(words[k]!) || /[,;:]$/.test(words[k - 1]!);
    if (phraseEnds && fits(head)) return head.replace(/[\s,;:]+$/, "");
  }
  const named = startsWithVerb(title, true) ? title.replace(/^\S+ (?:(?:the|a|an|from|to) )*/i, "") : "";
  return fits(named) && /^[A-Z]/.test(named) ? named : null;
}

function rebuilt(desk: Desk, s: KindedText, text: string, limit: TextLimit): string | null {
  const { spec } = desk;
  if (EMPTIABLE.has(s.kind)) return "";
  if (s.kind === "goal") return /^Talk to /.test(goalTemplate(spec)) ? null : goalTemplate(spec);
  if (s.kind === "questTitle") return shorterTitle(desk, text, limit.words);
  if (s.kind === "toast" && PICKED_UP.test(text)) return spec.items.find((i) => namesPhrase(text, i.name))?.name ?? null;
  return null;
}

function shortened(text: string, limit: TextLimit, over: (t: string) => unknown, ok: (t: string) => boolean, counted: boolean): string {
  let parts = splitSentences(text);
  const joined = (xs: string[]) => ok(xs.join(" "));
  while (parts.length > limit.sentences) {
    const rest = dropSentence(parts, joined, counted);
    if (!rest) break;
    parts = rest;
  }
  while (over(parts.join(" "))) {
    const head = parts.slice(0, -1);
    let tail = parts[parts.length - 1]!;
    for (let c = cutClause(tail, (t) => joined([...head, t])); c && over([...head, tail].join(" ")); c = cutClause(tail, (t) => joined([...head, t]))) tail = c;
    if (!over([...head, tail].join(" ")) || !head.length) {
      parts = [...head, tail];
      break;
    }
    const rest = dropSentence(parts, joined, counted);
    if (!rest) break;
    parts = rest;
  }
  return parts.join(" ");
}

function toLimit(desk: Desk, s: KindedText, text: string, ok: (masked: string) => boolean): string {
  const limit = desk.limits.byKind[s.kind];
  const shown = (t: string) => desk.mask.show(t);
  const over = (t: string) => overLimit(shown(t), limit);
  if (!over(text)) return text;
  const stage = stageAt(desk.spec, s.path);
  if (stage) {
    const line = [stepText(desk.spec, stage.objective), stepPhrase(desk.spec, stage.objective, { place: false, recipient: false })].map(desk.mask.hide).find((t) => ok(t) && !over(t));
    if (line) return line;
  }
  const kept = [true, false].map((counted) => shortened(text, limit, over, ok, counted));
  const cut = kept.find((t) => !over(t)) ?? kept[0]!;
  if (!over(cut)) return cut;
  const built = rebuilt(desk, s, shown(text), limit);
  if (built === "") return "";
  return built !== null && ok(desk.mask.hide(built)) && wordCount(built) < wordCount(shown(cut)) ? desk.mask.hide(built) : cut;
}

function versions(desk: Desk, s: KindedText): string[] {
  const out = [s.text];
  const last = () => out[out.length - 1]!;
  const ok = (masked: string) => sound(desk, s, last())(desk.mask.show(masked));
  const step = (change: (masked: string) => string) => {
    if (!last()) return;
    const next = change(desk.mask.hide(last())).trim();
    const text = desk.mask.show(next);
    if (text !== last() && (next === "" ? EMPTIABLE.has(s.kind) : ok(next))) out.push(text);
  };
  if (desk.limits.byKind[s.kind].words === 0 && EMPTIABLE.has(s.kind)) return [s.text, ""];
  if (TIC.test(s.text)) step(cleanTics);
  step((t) => dropTelling(t, s.kind, ok));
  for (const change of UNTELL) step((t) => (tellsFor(s.kind, t, []).length ? change(t) : t));
  if (s.spoken && recitedTitle(desk.titles, last())) step((t) => untitle(desk, t));
  if (s.spoken) step((t) => forget(desk, s, t, ok));
  step((t) => toLimit(desk, s, t, ok));
  return out;
}

const OPENING_STEP = /^(?:your goal|first\b|the first step|you start|start in|talk to)/i;
const wordsOf = (text: string) => new Set(text.toLowerCase().split(/[^a-z0-9']+/).filter((w) => w.length > 3));

function chooseIntro(desk: Desk): string[] {
  const { spec, limits } = desk;
  const goal = wordsOf(spec.text.goal);
  const wins = winNames(spec);
  const repeats = (line: string) => {
    const w = [...wordsOf(line)];
    return OPENING_STEP.test(line) || startsWithVerb(line, !!spec.open) || (w.length > 0 && w.filter((x) => goal.has(x)).length * 2 > w.length);
  };
  const cost = (line: string) => tellsFor("intro", line, desk.names).length + (wins.some((n) => mentions(line, n)) ? 1 : 0);
  const fresh = spec.text.intro.map((line, i) => ({ line, i })).filter((x) => !repeats(x.line));
  const best = fresh.sort((a, b) => cost(a.line) - cost(b.line) || a.i - b.i).slice(0, limits.introLines);
  return best.sort((a, b) => a.i - b.i).map((x) => x.line);
}

function nameBanners(spec: Spec): void {
  for (const r of spec.regions) if (r.intro.trim() && r.intro !== r.name) r.intro = wordCount(r.name) <= wordCount(r.intro) ? r.name : "";
}

export const keptIssues = (spec: Spec): string[] => keptTextIssues(spec).map((i) => `${i.code} ${i.path}`);

function takeBack(spec: Spec, before: ReadonlySet<string>, history: Map<string, string[]>): void {
  const back = (path: string) => {
    const h = history.get(path);
    if (!h || h.length < 2) return false;
    h.pop();
    return write(spec, path, h[h.length - 1]!);
  };
  const titles = spec.quests.map((_, i) => `quests[${i}].title`);
  for (;;) {
    const fresh = keptIssues(spec).filter((k) => !before.has(k)).map((k) => k.slice(k.indexOf(" ") + 1));
    if (!fresh.length) return;
    const moved = [...new Set(fresh)].filter(back);
    if (!moved.length && !titles.filter(back).length) return;
  }
}

function distinctTitles(spec: Spec, history: Map<string, string[]>): void {
  spec.quests.forEach((q, i) => {
    const h = history.get(`quests[${i}].title`);
    const same = () => spec.quests.some((o, k) => k !== i && o.title.trim().toLowerCase() === q.title.trim().toLowerCase());
    while (h && h.length > 1 && same()) {
      h.pop();
      q.title = h[h.length - 1]!;
    }
  });
}

function straighten(spec: Spec): void {
  for (const s of textKinds(spec)) {
    const plain = s.text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
    if (plain !== s.text) write(spec, s.path, plain);
  }
}

function quietName(spec: Spec): void {
  for (const s of namedAgain(spec)) write(spec, s.path, dropName(s.text, spec.player.name));
}

function cutOnce(spec: Spec, limits: TextLimits): boolean {
  straighten(spec);
  quietName(spec);
  const names = gameNames(spec);
  const desk: Desk = { spec, limits, names, mask: maskOf(names), titles: questTitles(spec), named: nameCounter(spec) };
  const was = JSON.stringify(spec);
  spec.text.intro = chooseIntro(desk);
  nameBanners(spec);
  const before = new Set(keptIssues(spec));
  const history = new Map<string, string[]>();
  for (const s of textKinds(spec)) {
    if (/^regions\[\d+\]\.intro$/.test(s.path)) continue;
    const v = versions(desk, s);
    if (v.length < 2) continue;
    history.set(s.path, v);
    write(spec, s.path, v[v.length - 1]!);
  }
  distinctTitles(spec, history);
  if (history.size) takeBack(spec, before, history);
  return JSON.stringify(spec) !== was;
}

const PASSES = 8;

export function cutToStyle(spec: Spec): string[] {
  const limits = writtenLimits(spec);
  if (!limits) return [];
  const intro = spec.text.intro;
  const before = textKinds(spec).filter((s) => !s.path.startsWith("text.intro["));
  for (let pass = 0; pass < PASSES && cutOnce(spec, limits); pass++);
  const out = before.filter((s) => read(spec, s.path) !== s.text).map((s) => {
    const now = read(spec, s.path);
    return `${s.path}: ${now ? `cut to "${now}"` : "emptied, the screen already says it"}`;
  });
  if (JSON.stringify(intro) !== JSON.stringify(spec.text.intro)) out.push(`text.intro: ${intro.length} lines cut to ${spec.text.intro.length}`);
  return out;
}
