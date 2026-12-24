import {
  maskTextNames, TELL_MEANS, TEXT_LIMITS, bossIsPerson, overLimit, plural, splitSentences, textTells, wordCount, writtenTextStyle,
  type GameSpec, type TellHit, type TextKind, type TextLimit, type TextLimits, type TextTell,
} from "@gen/spec";
import { GENERIC_WORDS, namedEntities, type PlainIssue } from "./text";
import { isFactRule } from "./facts";
import { isReadRule } from "./reading";
import { forEachActionList } from "./view";

type Spec = GameSpec;

export interface KindedText {
  path: string;
  text: string;
  kind: TextKind;
  spoken: boolean;
  speaker?: string;
}

const ACTION_KIND: Record<string, TextKind> = { toast: "toast", banner: "banner", call: "call", hint: "sign", win: "ending", lose: "ending" };

export function textKinds(spec: Spec): KindedText[] {
  const out: KindedText[] = [];
  const shown = (path: string, text: string | undefined, kind: TextKind) => { if (text?.trim()) out.push({ path, text, kind, spoken: false }); };
  const said = (path: string, text: string | undefined, kind: TextKind, speaker?: string) => {
    if (text?.trim()) out.push({ path, text, kind, spoken: true, ...(speaker ? { speaker } : {}) });
  };
  const npcName = (id: string) => spec.npcs.find((n) => n.id === id)?.name;

  shown("meta.tagline", spec.meta.tagline, "tagline");
  shown("meta.synopsis", spec.meta.synopsis, "synopsis");
  shown("text.goal", spec.text.goal, "goal");
  spec.text.intro.forEach((l, i) => shown(`text.intro[${i}]`, l, "intro"));
  spec.text.hints.forEach((h, i) => shown(`text.hints[${i}].text`, h.text, "sign"));
  spec.quests.forEach((q, i) => {
    shown(`quests[${i}].title`, q.title, "questTitle");
    shown(`quests[${i}].desc`, q.desc, "questDesc");
    q.stages.forEach((s, si) => shown(`quests[${i}].stages[${si}].text`, s.text, "stage"));
  });
  spec.dialogues.forEach((d, di) => {
    const owner = spec.npcs.find((n) => n.dialogue === d.id)?.name;
    d.nodes.forEach((n, ni) => {
      const p = `dialogues[${di}].nodes[${ni}]`;
      if (n.who === "player") said(`${p}.text`, n.text, "choice", spec.player.name);
      else said(`${p}.text`, n.text, "dialogue", npcName(n.who) ?? (n.who === "narrator" ? undefined : owner));
      n.choices.forEach((c, ci) => shown(`${p}.choices[${ci}].text`, c.text, "choice"));
    });
  });
  spec.npcs.forEach((n, i) => (n.barks ?? []).forEach((b, j) => said(`npcs[${i}].barks[${j}].text`, b.text, "bark", n.name)));
  (spec.peds ?? []).forEach((p, i) => (p.lines ?? []).forEach((l, j) => said(`peds[${i}].lines[${j}]`, l, "smallTalk", p.name || undefined)));
  spec.regions.forEach((r, i) => shown(`regions[${i}].intro`, r.intro, "banner"));
  forEachActionList(spec, (arr, path) => (arr as { do: string; ref?: string; text?: string }[]).forEach((a, i) => {
    const kind = ACTION_KIND[a.do];
    if (!kind) return;
    if (kind === "call") said(`${path}[${i}].text`, a.text, kind, npcName(a.ref ?? ""));
    else shown(`${path}[${i}].text`, a.text, kind);
  }));
  spec.objects.forEach((o, i) => { if (o.type !== "portal") shown(`objects[${i}].text`, o.text, "sign"); });
  spec.items.forEach((it, i) => shown(`items[${i}].desc`, it.desc, it.kind === "note" ? "note" : "item"));
  spec.upgrades.forEach((u, i) => shown(`upgrades[${i}].desc`, u.desc, "item"));
  spec.bosses.forEach((b, i) => {
    said(`bosses[${i}].intro`, b.intro, "boss", b.name);
    said(`bosses[${i}].defeat`, b.defeat, "boss", b.name);
    b.phases.forEach((ph, pi) => said(`bosses[${i}].phases[${pi}].bark`, ph.bark, "boss", b.name));
  });
  shown("win.text", spec.win.text, "ending");
  shown("lose.text", spec.lose.text, "ending");
  spec.open?.story?.acts.forEach((a, i) => {
    shown(`open.story.acts[${i}].title`, a.title, "actTitle");
    shown(`open.story.acts[${i}].intro`, a.intro, "actIntro");
  });
  spec.open?.story?.endings.forEach((e, i) => {
    shown(`open.story.endings[${i}].title`, e.title, "actTitle");
    shown(`open.story.endings[${i}].text`, e.text, "ending");
  });
  spec.behaviors.forEach((b, bi) => b.states.forEach((s, si) => [...s.enter, ...s.tick].forEach((st, i) => {
    if (st.do === "say") said(`behaviors[${bi}].states[${si}].steps[${i}].text`, st.text, "bark");
  })));
  const asked = askedText(spec);
  return asked.length ? out.filter((s) => !asked.some((p) => s.path.startsWith(p))) : out;
}

function askedText(spec: Spec): string[] {
  return spec.rules.flatMap((r, i) => {
    if (isFactRule(spec, r)) return [`rules[${i}].`];
    if (!isReadRule(spec, r)) return [];
    const di = spec.dialogues.findIndex((d) => d.id === r.id);
    return di < 0 ? [] : [`dialogues[${di}].`];
  });
}

const bare = (name: string) => name.trim().replace(/^the\s+/i, "");
const straight = (text: string) => text.replace(/’/g, "'");

export function questTitles(spec: Spec): string[] {
  return spec.quests.map((q) => q.title.trim()).filter(Boolean);
}

function things(spec: Spec): string[] {
  const more = [spec.vehicles, spec.factions, spec.creatures, spec.jobs, spec.properties, spec.blocks, spec.weapons, spec.upgrades];
  return [...namedEntities(spec).map((e) => e.name), ...more.flatMap((rows) => (rows ?? []).map((r: { name?: string }) => r.name ?? ""))].filter((n) => n.trim());
}

export function gameNames(spec: Spec): string[] {
  const all = [...things(spec), ...(spec.peds ?? []).map((p) => p.name ?? ""), spec.player.name];
  return [...new Set(all.flatMap((n) => [n.trim(), bare(n)]))].filter((n) => n.length > 1);
}

const ORDINARY = new Set(["will", "may", "hope", "mark", "grace", "faith", "rich"]);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type NameCounter = (text: string, speaker?: string) => string[];

export function nameCounter(spec: Spec): NameCounter {
  const keyOf = (name: string) => bare(name).toLowerCase();
  const forms = new Map<string, string>();
  const add = (form: string, key: string) => { if (form.length > 1 && !forms.has(form)) forms.set(form, key); };
  const all = things(spec);
  for (const n of all) {
    add(straight(bare(n)), keyOf(n));
    add(straight(plural(bare(n), all)), keyOf(n));
  }
  add(straight(bare(spec.player.name)), keyOf(spec.player.name));
  const people = [spec.player.name, ...spec.npcs.map((n) => n.name), ...spec.bosses.filter((b) => bossIsPerson(b, spec.npcs)).map((b) => b.name)];
  for (const p of people) {
    const parts = straight(bare(p)).split(/\s+/);
    if (parts.length < 2) continue;
    for (const w of parts) if (w.length > 2 && /^[A-Z]/.test(w) && !GENERIC_WORDS.has(w.toLowerCase()) && !ORDINARY.has(w.toLowerCase())) add(w, keyOf(p));
  }
  const ordered = [...forms].sort((a, b) => b[0].length - a[0].length)
    .map(([form, key]) => ({ form, key, re: new RegExp(`(?<![A-Za-z0-9])${escape(form)}(?:e?s)?(?![A-Za-z0-9])`, "g") }));
  const player = keyOf(spec.player.name);
  return (text, speaker = "") => {
    let left = straight(text);
    const found = new Set<string>();
    for (const f of ordered) {
      if (!left.includes(f.form)) continue;
      const next = left.replace(f.re, "\u0000");
      if (next !== left) found.add(f.key);
      left = next;
    }
    found.delete(player);
    if (speaker) found.delete(keyOf(speaker));
    return [...found];
  };
}

export function recitedTitle(titles: readonly string[], text: string): string {
  return titles.find((t) => straight(text).includes(`${straight(t)}:`)) ?? "";
}

const OWN_RULES: ReadonlySet<TextKind> = new Set(["goal", "stage", "questTitle", "actTitle", "banner"]);
const SKIPPED: ReadonlySet<TextTell> = new Set(["label", "triad"]);

export function tellsFor(kind: TextKind, text: string, names: readonly string[]): TellHit[] {
  const hits = textTells(text, names);
  return OWN_RULES.has(kind) ? hits.filter((h) => !SKIPPED.has(h.tell)) : hits;
}

export function writtenLimits(spec: Spec): TextLimits | null {
  const style = writtenTextStyle(spec);
  return style && style.density !== "full" ? TEXT_LIMITS[style.density] : null;
}

export function longestTurn(dialogue: Spec["dialogues"][number]): number {
  const byId = new Map(dialogue.nodes.map((n) => [n.id, n]));
  const heads = dialogue.starts.map((s) => s.node);
  const walked = new Set<string>();
  let longest = 0;
  while (heads.length) {
    const head = heads.pop()!;
    if (walked.has(head)) continue;
    walked.add(head);
    const seen = new Set<string>();
    let run = 0;
    for (let n = byId.get(head); n && !seen.has(n.id); n = byId.get(n.next)) {
      seen.add(n.id);
      if (n.who === "player" || n.choices.length) {
        heads.push(...(n.choices.length ? n.choices.map((c) => c.next) : [n.next]));
        break;
      }
      run++;
    }
    longest = Math.max(longest, run);
  }
  return longest;
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const allowed = (l: TextLimit) => (l.sentences > 1 ? `${l.words} words in ${l.sentences} sentences` : `${l.words} words in one sentence`);

export function styleIssues(spec: Spec): PlainIssue[] {
  const limits = writtenLimits(spec);
  if (!limits) return [];
  const out: PlainIssue[] = [];
  const names = gameNames(spec);
  const named = nameCounter(spec);
  const titles = questTitles(spec);

  if (spec.text.intro.length > limits.introLines) {
    out.push({
      code: "text.over_limit", path: "text.intro", message: `The intro has ${count(spec.text.intro.length, "line")}; this game allows ${limits.introLines}.`,
      hint: limits.introLines ? "Keep the line that says something the goal does not." : "Leave the intro out.",
    });
  }
  const regionName = new Map(spec.regions.map((r, i) => [`regions[${i}].intro`, r.name]));
  for (const s of textKinds(spec)) {
    const region = regionName.get(s.path);
    const limit = limits.byKind[s.kind];
    if (region !== undefined) {
      if (s.text.trim() !== region.trim()) out.push({ code: "text.over_limit", path: s.path, message: `The banner for ${region} says more than its name: "${s.text}".`, hint: `Write "${region}" and nothing else.` });
    } else if (overLimit(s.text, limit)) {
      out.push({
        code: "text.over_limit", path: s.path,
        message: limit.words ? `"${s.text}" is ${count(wordCount(s.text), "word")} in ${count(splitSentences(s.text).length, "sentence")}; the limit here is ${allowed(limit)}.` : `"${s.text}" should be left out of this game.`,
        hint: limit.words ? "Cut it. Do not reword it into something longer." : "Leave it empty.",
      });
    }
    const tells = tellsFor(s.kind, s.text, names);
    if (tells.length) {
      out.push({
        code: "text.tell", path: s.path, message: `"${s.text}" ${tells.map((t) => `${TELL_MEANS[t.tell]} ("${t.match}")`).join("; ")}.`,
        hint: "Cut that part and keep the rest.",
      });
    }
    if (!s.spoken) continue;
    const title = recitedTitle(titles, s.text);
    const said = named(s.text, s.speaker);
    if (title) out.push({ code: "text.recites", path: s.path, message: `"${s.text}" reads out the title "${title}".`, hint: "People do not say titles. Say what is wanted, or why." });
    else if (said.length > limits.anchors) {
      out.push({ code: "text.recites", path: s.path, message: `"${s.text}" names ${said.length} things of the game; a spoken line names at most ${limits.anchors}.`, hint: "Keep the one that matters. The tracker and the marker show the rest." });
    }
  }
  for (const s of sameOpenings(textKinds(spec), names)) {
    out.push({
      code: "text.same_shape", path: s.path,
      message: `"${s.text}" opens with "${s.opening}" like ${s.by === "speaker" ? "another line of the same speaker" : "two other lines in the game"}.`,
      hint: "Start from a different word, or cut the line.",
    });
  }
  for (const s of namedAgain(spec)) {
    out.push({
      code: "text.same_shape", path: s.path,
      message: `"${s.text}" calls the player ${spec.player.name} again; ${s.speaker} has said the name once already.`,
      hint: "Cut the name.",
    });
  }
  spec.dialogues.forEach((d, i) => {
    const turn = longestTurn(d);
    if (turn > limits.turns) {
      const who = spec.npcs.find((n) => n.dialogue === d.id)?.name ?? d.id;
      out.push({ code: "text.long_talk", path: `dialogues[${i}]`, message: `${who} says ${count(turn, "line")} in a row before the player can answer or leave; the limit is ${limits.turns}.`, hint: "End the conversation sooner." });
    }
  });
  return out;
}

const opener = (text: string, n: number, names: readonly string[]): string => {
  const words = straight(maskTextNames(text, names)).replace(/[^A-Za-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
  const first = words.slice(0, n);
  return words.length > n && !first.includes("Name") && !/^(the|a|an)$/i.test(first[0]!) ? first.join(" ").toLowerCase() : "";
};

export function sameOpenings(lines: readonly KindedText[], names: readonly string[] = []): { path: string; text: string; opening: string; by: "speaker" | "game" }[] {
  const out: { path: string; text: string; opening: string; by: "speaker" | "game" }[] = [];
  const hit = new Set<string>();
  const spoken = lines.filter((l) => l.spoken && l.kind !== "choice");
  const mine = new Map<string, number>();
  for (const l of spoken) {
    const two = opener(l.text, 2, names);
    if (!two || !l.speaker) continue;
    const key = `${l.speaker}|${two}`;
    const n = (mine.get(key) ?? 0) + 1;
    mine.set(key, n);
    if (n >= 2 && !hit.has(l.path)) {
      hit.add(l.path);
      out.push({ path: l.path, text: l.text, opening: two, by: "speaker" });
    }
  }
  const all = new Map<string, number>();
  for (const l of spoken) {
    const three = opener(l.text, 3, names);
    if (!three) continue;
    const n = (all.get(three) ?? 0) + 1;
    all.set(three, n);
    if (n >= 3 && !hit.has(l.path)) {
      hit.add(l.path);
      out.push({ path: l.path, text: l.text, opening: three, by: "game" });
    }
  }
  return out;
}

const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function callsByName(text: string, name: string): boolean {
  const n = escaped(name.trim());
  return !!n && new RegExp(`(?:^|[.!?] )${n}, |, ${n}(?=[.!?,]|$)`).test(straight(text));
}

export function dropName(text: string, name: string): string {
  const n = escaped(name.trim());
  if (!n) return text;
  return text
    .replace(new RegExp(`, ${n}(?=[.!?,]|$)`, "g"), "")
    .replace(new RegExp(`(^|[.!?] )${n}, (\\w)`, "g"), (_m, lead: string, c: string) => `${lead}${c.toUpperCase()}`);
}

export function namedAgain(spec: Spec, lines: readonly KindedText[] = textKinds(spec)): KindedText[] {
  const player = spec.player.name;
  const said = new Set<string>();
  const out: KindedText[] = [];
  for (const l of lines) {
    if (!l.spoken || !l.speaker || l.kind === "choice" || !callsByName(l.text, player)) continue;
    if (said.has(l.speaker)) out.push(l);
    said.add(l.speaker);
  }
  return out;
}

const RETIRED: ReadonlySet<string> = new Set(["text.quest_giver_vague", "text.shop_vague", "text.region_intro", "text.wordy"]);

export function underStyle(issues: PlainIssue[]): PlainIssue[] {
  return issues.filter((i) => !RETIRED.has(i.code) && !(i.code === "text.no_verb" && /^quests\[\d+\]\.title$/.test(i.path)));
}
