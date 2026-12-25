import { inPlace, splitSentences, wholeSentences, writtenTextStyle, type GameSpec, type Issue } from "@gen/spec";
import { finalBoss } from "../stages/finalboss";
import { READ_MIN, abilityPhrase, factLines, goneNames, hasSource, livingSpec, namesPhrase, obtainableAbilities, staleNameIssues, stepsGivenBy, unkeptNames, unkeptOpenings } from "@gen/verify";
import { clip } from "../util/text";
import { restoreFacts } from "./facts";
import { dropReadings, isReading, readingLines, restoreReadings } from "./readings";
import { getText, limits, setText } from "./keys";
import { engineItemText, nodeAt, plainTalk } from "./whole";
import { finalText, questSummary } from "./final";
import { directionsLeft, fixDirections } from "./directions";
import { dropLostFight } from "./boss-lines";
import { keepMechanicPromises, MECHANIC_REPAIR, mechanicLeft, shippedWorld } from "./mechanics";
import { SMALL_TALK, bossSay, directionLine, enforcePlainText, goalTemplate, itemEffect, questTitleTemplate, shopLine, stepLine, stepText, storyTemplate, wonLine } from "./templates";

type Spec = GameSpec;

const sentences = splitSentences;
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function dropStale(text: string, gone: readonly string[]): string {
  return sentences(text).filter((s) => !gone.some((n) => namesPhrase(s, n))).join(" ").trim();
}

function firstStep(spec: Spec): string {
  const q = spec.quests.find((x) => x.main) ?? spec.quests[0];
  const st = q?.stages[0];
  return st ? `${stepText(spec, st.objective)}.` : "";
}

const sameLine = (a: string, b: string) => a.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === b.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function briefingIntro(spec: Spec): string[] {
  if (writtenTextStyle(spec)) return [];
  const goal = spec.text.goal || goalTemplate(spec);
  const start = spec.regions[0] ? `Start ${inPlace(spec.regions[0].name)}.` : "";
  const out: string[] = [];
  for (const line of [firstStep(spec), start]) if (line && !sameLine(line, goal) && !out.some((o) => sameLine(o, line))) out.push(line);
  return out.slice(0, 1);
}

function dedupeIntro(spec: Spec): boolean {
  const kept: string[] = [];
  for (const l of spec.text.intro) if (!sameLine(l, spec.text.goal) && !kept.some((k) => sameLine(k, l))) kept.push(l);
  if (kept.length === spec.text.intro.length) return false;
  spec.text.intro = kept.length ? kept : briefingIntro(spec);
  return true;
}

const LEFT_EMPTY = /^(?:quests\[\d+\]\.desc|open\.story\.acts\[\d+\]\.intro|npcs\[\d+\]\.barks|peds\[|.*\.(?:begin|then|rewards|do)\[\d+\]\.text$)/;

export function fallback(spec: Spec, path: string): string {
  let m: RegExpMatchArray | null;
  if (path === "text.goal" || path === "meta.tagline") return goalTemplate(spec);
  const written = writtenTextStyle(spec) !== null;
  if (wholeSentences(spec.meta.text)) {
    if ((m = path.match(/^dialogues\[(\d+)\]\.nodes\[\d+\]\.text$/))) return isReading(spec, spec.dialogues[Number(m[1])]!.id) ? "" : plainTalk(spec, nodeAt(spec, path));
    if (LEFT_EMPTY.test(path)) return "";
    if ((m = path.match(/^items\[(\d+)\]\.desc$/))) return spec.items[Number(m[1])] ? engineItemText(spec, spec.items[Number(m[1])]!) ?? "" : "";
  }
  if (path === "meta.synopsis" && written) return goalTemplate(spec);
  if (path === "win.text" && written) return wonLine(spec);
  if (path === "lose.text" && written) return "You fell.";
  if (path === "meta.synopsis") return `${goalTemplate(spec)} ${firstStep(spec)}`.trim();
  if (path === "win.text") {
    const boss = spec.bosses.find((b) => b.id === finalBoss(spec));
    return boss ? `You defeated ${bossSay(spec, boss)}. You won!` : `You did it: ${lowerFirst(goalTemplate(spec).replace(/\.$/, ""))}.`;
  }
  if (path === "lose.text") return "You fell. Try again from the last checkpoint.";
  if ((m = path.match(/^text\.intro\[(\d+)\]$/))) return briefingIntro(spec)[Number(m[1])] ?? "";
  if ((m = path.match(/^quests\[(\d+)\]\.title$/))) return questTitleTemplate(spec, Number(m[1]));
  if ((m = path.match(/^quests\[(\d+)\]\.desc$/))) {
    const q = spec.quests[Number(m[1])];
    return q ? questSummary(spec, q) : "";
  }
  if ((m = path.match(/^quests\[(\d+)\]\.stages\[(\d+)\]\.text$/))) {
    const o = spec.quests[Number(m[1])]?.stages[Number(m[2])]?.objective;
    return o ? stepText(spec, o) : "";
  }
  if ((m = path.match(/^items\[(\d+)\]\.desc$/))) {
    const it = spec.items[Number(m[1])];
    const eff = it ? itemEffect(spec, it.id) : "";
    return eff ? `${eff.charAt(0).toUpperCase()}${eff.slice(1)}.` : "";
  }
  if ((m = path.match(/^regions\[(\d+)\]\.intro$/))) return spec.regions[Number(m[1])]?.name ?? "";
  if ((m = path.match(/^dialogues\[(\d+)\]\.nodes\[\d+\]\.text$/))) {
    const d = spec.dialogues[Number(m[1])]!;
    if (isReading(spec, d.id)) return "";
    const step = stepsGivenBy(spec, d.id)[0];
    if (step) return stepLine(spec, step);
    const npc = spec.npcs.find((n) => n.dialogue === d.id);
    return (npc?.shop.length ? shopLine(spec, npc.id) : "") || (npc ? directionLine(spec, npc.id) : "") || (written ? "The road goes on." : "Good luck out there.");
  }
  if (/\.choices\[\d+\]\.text$/.test(path)) return "Go on.";
  if (/^open\.story\./.test(path)) return storyTemplate(spec, path);
  if (SMALL_TALK.test(path)) return "";
  if ((m = path.match(/^objects\[(\d+)\]\.text$/))) {
    const o = spec.objects[Number(m[1])];
    return spec.regions.find((r) => r.id === o?.region)?.name ?? "";
  }
  if (/\.text$/.test(path) && /(then|rewards|do)\[\d+\]\.text$/.test(path)) return "Done.";
  return "";
}

export function lostNames(authored: Spec, spec: Spec): string[] {
  const out = new Set<string>();
  const [before, after] = [livingSpec(authored), livingSpec(spec)];
  for (const it of spec.items) {
    if (it.name.trim().length < 4 || !authored.items.some((x) => x.id === it.id)) continue;
    if (hasSource(before, it.id) && !hasSource(after, it.id)) out.add(it.name);
  }
  const now = obtainableAbilities(after);
  for (const a of obtainableAbilities(before)) if (!now.has(a) && abilityPhrase(a).length >= 4) out.add(abilityPhrase(a));
  return [...out];
}

const own = (spec: Spec, names: readonly string[]) => new Set(spec.items.map((it, k) => (names.includes(it.name) ? `items[${k}].desc` : "")).filter(Boolean));

export interface StaleResult {
  gone: string[];
  unkept: string[];
  rewrites: string[];
  left: Issue[];
}

export function refreshText(spec: Spec, authored: Spec, opts: { restructured?: boolean } = {}): StaleResult {
  const facts = factLines(spec);
  const gone = goneNames(authored, spec);
  const unkept = [...new Set([...lostNames(authored, spec), ...unkeptNames(spec)])].filter((n) => !gone.includes(n));
  const stale = [...gone, ...unkept];
  const rewrites: string[] = [];
  if (opts.restructured) {
    spec.text.goal = goalTemplate(spec);
    spec.text.intro = briefingIntro(spec);
    const win = fallback(spec, "win.text");
    if (win) spec.win.text = clip(win, limits(spec).get("win.text") ?? 240);
    rewrites.push("text.goal, text.intro, win.text: rebuilt for the simplified main quest");
  }
  if (stale.length) {
    const max = limits(spec);
    const emptyIntro: number[] = [];
    const skip = own(spec, unkept);
    for (const i of staleNameIssues(spec, stale)) {
      const cur = getText(spec, i.path) ?? "";
      const names = skip.has(i.path) ? gone : stale;
      if (!names.some((n) => namesPhrase(cur, n))) continue;
      let next = dropStale(cur, names);
      if (!next) next = fallback(spec, i.path);
      if (names.some((n) => namesPhrase(next, n))) next = dropStale(next, names);
      const m = i.path.match(/^text\.intro\[(\d+)\]$/);
      if (!next && m) {
        emptyIntro.push(Number(m[1]));
        continue;
      }
      next = clip(next, max.get(i.path) ?? 240);
      if (next !== cur && setText(spec, i.path, next)) rewrites.push(`${i.path}: dropped ${names.filter((n) => namesPhrase(cur, n)).join(", ")}`);
    }
    if (emptyIntro.length) {
      spec.text.intro = spec.text.intro.filter((_, k) => !emptyIntro.includes(k));
      rewrites.push(`text.intro: ${emptyIntro.length} lines about removed places dropped`);
      if (!spec.text.intro.length) spec.text.intro = briefingIntro(spec);
    }
  }
  const read = readingLines(spec);
  if (dedupeIntro(spec)) rewrites.push("text.intro: lines repeating the goal or each other dropped");
  rewrites.push(...finalText(spec, authored));
  rewrites.push(...dropLostFight(spec, authored, fallback));
  const world = shippedWorld(spec);
  if (MECHANIC_REPAIR.kinds.size) rewrites.push(...keepMechanicPromises(spec, fallback, world));
  rewrites.push(...dropUnkeptPromises(spec));
  rewrites.push(...fixDirections(spec, world));
  rewrites.push(...enforcePlainText(spec).rewrites);
  restoreFacts(spec, facts);
  restoreReadings(spec, read);
  const unread = dropReadings(spec, (x) => (read.get(x) ?? "").length < READ_MIN);
  for (const id of unread) rewrites.push(`dialogues{${id}}: a text about removed things left out`);
  const left = [
    ...staleNameIssues(spec, gone),
    ...staleNameIssues(spec, unkept).filter((i) => !own(spec, unkept).has(i.path)).map((i): Issue => ({ ...i, code: "text.promise_unkept", severity: "warn" })),
    ...mechanicLeft(spec, world),
    ...directionsLeft(spec, unread.length ? undefined : world),
  ];
  return { gone, unkept, rewrites, left };
}

export function dropUnkeptPromises(spec: Spec): string[] {
  const out: string[] = [];
  const max = limits(spec);
  for (const u of unkeptOpenings(spec)) {
    let next = u.kept;
    if (!next) {
      const m = u.path.match(/^quests\[(\d+)\]\.desc$/);
      const o = m ? spec.quests[Number(m[1])]?.stages[0]?.objective : undefined;
      next = o ? `${stepText(spec, o)}.` : fallback(spec, u.path);
    }
    next = clip(next, max.get(u.path) ?? 240);
    if (next && next !== u.text && setText(spec, u.path, next)) out.push(`${u.path}: dropped the promise that ${u.districts.join(", ")} opens (no gate seals it)`);
  }
  return out;
}

export function notReported(left: readonly Issue[], reported: readonly Issue[]): Issue[] {
  const seen = new Set<string>();
  return left.filter((l) => {
    const key = `${l.code}\u0000${l.path}\u0000${l.message}`;
    if (seen.has(key) || reported.some((i) => i.code === l.code && i.path === l.path && i.message.endsWith(l.message))) return false;
    seen.add(key);
    return true;
  });
}
