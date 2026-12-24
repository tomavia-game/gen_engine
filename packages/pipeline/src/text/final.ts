/**
 * Text from the final stages. Models write mission descriptions, stage lines and dialogue for
 * the game they authored; compile, the consistency pass and the repair ladders then change
 * stages (a stealth escort softened to a plain one, a deliver turned into a talk, a count
 * halved, a fish put on the ground) and cut others. This pass reads the text against the game
 * that ships and rewrites what no longer holds, in code:
 *
 * - a stage line whose stage changed (same line, different objective, fail conditions or timer),
 *   that sets a condition the stage does not keep, that names a thing to make or get the stage
 *   is not about, or that names a place the stage does not send the player to (issue #76), is
 *   rebuilt from its objective (the engine's own phrasing);
 * - a mission description loses the clause or sentence that sets an unkept condition, names a
 *   stray item or names what a cut stage was about; if anything was taken out, a summary of the
 *   final stages leads it, and an emptied one is that summary;
 * - numbers a line quotes for an item ("bring me 10 Sparks") follow the count the game asks;
 * - a line that asks for an item no stage, gate or recipe uses any more (its quest was cut)
 *   loses that sentence.
 *
 * Deterministic and idempotent: the same specs give the same rewrites, and a second run on its
 * own output changes nothing.
 */
import { plural, splitSentences, type GameSpec, type Quest, type QuestStage } from "@gen/spec";
import { CONDITIONS, itemsNamed, setsCondition, strayItems, strayPlaces, quotedCountHits, quotedPriceHits, unkeptConditions, namesPhrase, type CountHit } from "@gen/verify";
import { clip } from "../util/text";
import { getText, limits, setText } from "./keys";
import { stepPhrase } from "./templates";

type Spec = GameSpec;

const sentences = splitSentences;
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const DESC_MAX = 200;
const STAGE_MAX = 80;

/** Objective, fail kinds and timer: what a stage asks, as a comparable key. */
const stageKey = (st: QuestStage) => JSON.stringify([st.objective.type, st.objective.ref, st.objective.to, st.objective.n, (st.fail ?? []).map((f) => f.kind).sort(), st.timer ?? 0]);

/**
 * A description from the final stages, at most `room` characters: "Gather 6 Wood Logs, make the
 * Workbench, then make the Stone Pick." A long mission is told by its first stage and its last two,
 * then by its first and last, then by its last.
 */
export function questSummary(spec: Spec, q: Quest, room = DESC_MAX): string {
  const phrases = q.stages.map((st) => stepPhrase(spec, st.objective)).filter(Boolean);
  const L = phrases.length;
  if (!L) return "Finish the job.";
  const picks = [L <= 3 ? phrases : [phrases[0]!, phrases[L - 2]!, phrases[L - 1]!], L >= 2 ? [phrases[0]!, phrases[L - 1]!] : phrases, [phrases[L - 1]!]];
  for (const ps0 of picks) {
    const ps = ps0.map((p, i) => (i === 0 ? p : lowerFirst(p)));
    const line = ps.length === 1 ? `${ps[0]}.` : `${ps.slice(0, -1).join(", ")}, then ${ps[ps.length - 1]}.`;
    if (line.length <= room) return line;
  }
  return clip(`${phrases[L - 1]}.`, room);
}

/** Display names of the things a set of ids points at (items, people, places, foes, vehicles, animals, objects). */
function namesOf(spec: Spec, ids: Iterable<string>): string[] {
  const want = new Set(ids);
  const out: string[] = [];
  const add = (id: string, name: string | undefined) => { if (want.has(id) && name && name.trim().length >= 3) out.push(name); };
  for (const x of spec.items) add(x.id, x.name);
  for (const x of spec.npcs) add(x.id, x.name);
  for (const x of spec.enemies) add(x.id, x.name);
  for (const x of spec.bosses) add(x.id, x.name);
  for (const r of spec.regions) {
    add(r.id, r.name);
    for (const l of r.landmarks) add(l.id, l.name);
  }
  for (const x of spec.vehicles ?? []) add(x.id, x.name);
  for (const x of spec.creatures ?? []) add(x.id, x.name);
  for (const x of spec.objects) add(x.id, x.name);
  return out;
}

/** The sentence with the condition's clauses cut out, or null when it still sets the condition (it must go). */
function withoutCondition(sentence: string, what: (typeof CONDITIONS)[number]["what"]): string | null {
  const c = CONDITIONS.find((x) => x.what === what)!;
  const cut = sentence.replace(c.clause, "").replace(/\s+([.!?,])/g, "$1").replace(/\s{2,}/g, " ").trim();
  return setsCondition(c, cut) || !/[a-z]/i.test(cut) ? null : cut;
}

/**
 * Mission and quest text against the final stages. `authored` (optional) is the game as the
 * models wrote it: stages whose line is unchanged but whose objective is not were changed by
 * code, and what a cut stage was about must not stay in the description. Mutates `spec`.
 */
export function reconcileQuests(spec: Spec, authored?: Spec): string[] {
  const changes: string[] = [];
  const condHits = unkeptConditions(spec);
  const strayHits = strayItems(spec);
  // A stage line naming a place the stage does not send the player to (issue #76).
  const placeHits = strayPlaces(spec);
  spec.quests.forEach((q, qi) => {
    const before = authored?.quests.find((x) => x.id === q.id);
    // Stage lines.
    let changed = !!before && (before.stages.length !== q.stages.length);
    q.stages.forEach((st, si) => {
      const was = before?.stages.find((x) => x.text === st.text);
      const moved = !!was && stageKey(was) !== stageKey(st);
      const cond = condHits.filter((h) => h.quest === qi && h.stage === si);
      const stray = strayHits.some((h) => h.quest === qi && h.stage === si);
      const place = placeHits.some((h) => h.quest === qi && h.stage === si);
      if (moved) changed = true;
      if (!moved && !cond.length && !stray && !place) return;
      const line = clip(stepPhrase(spec, st.objective), STAGE_MAX);
      if (!line || line === st.text) return;
      const why = moved ? "its stage changed" : cond.length ? `its stage has no ${cond.map((c) => c.what).join(" or ")}` : stray ? "it named something the stage does not ask for" : "it named a place the stage does not send the player to";
      changes.push(`quests[${qi}].stages[${si}].text: "${st.text}" -> "${line}" (${why})`);
      st.text = line;
    });
    if (before && !changed) {
      const now = new Set(q.stages.map(stageKey));
      changed = before.stages.some((s) => !now.has(stageKey(s)));
    }
    // The description.
    if (!q.desc.trim()) return;
    const cond = condHits.filter((h) => h.quest === qi && h.stage === -1).map((h) => h.what);
    const strayIds = new Set(strayHits.filter((h) => h.quest === qi && h.stage === -1).flatMap((h) => h.items));
    // What cut or changed stages were about and the final quest is not: a sentence naming it describes the old mission.
    // Only what a stage was about (its target and destination): the tools and inputs around it may still be in play.
    const aims = new Set(q.stages.flatMap((st) => [st.objective.ref, st.objective.to]).filter(Boolean));
    const lostIds = new Set<string>();
    if (before && changed) for (const st of before.stages) for (const r of [st.objective.ref, st.objective.to]) if (r && !aims.has(r)) lostIds.add(r);
    const lost = namesOf(authored ?? spec, lostIds).filter((n) => !namesOf(spec, aims).some((k) => namesPhrase(k, n)));
    const stray = spec.items.filter((it) => strayIds.has(it.id));
    if (!cond.length && !stray.length && !lost.length) return;
    let dropped = false;
    const kept: string[] = [];
    for (const s of sentences(q.desc)) {
      let cur: string | null = s;
      for (const w of cond) {
        const c = CONDITIONS.find((x) => x.what === w)!;
        if (cur && setsCondition(c, cur)) cur = withoutCondition(cur, w);
      }
      if (cur && (itemsNamed(spec, cur).some((it) => strayIds.has(it.id)) || lost.some((n) => namesPhrase(cur!, n)))) cur = null;
      if (cur === null) dropped = true;
      else kept.push(cur);
    }
    let desc = kept.join(" ").trim();
    if (dropped) {
      // The summary leads; what the writer said beyond the stages (a reward, who is next) follows while it fits.
      while (kept.length && DESC_MAX - kept.join(" ").length - 1 < 40) kept.pop();
      const rest = kept.join(" ");
      const lead = questSummary(spec, q, rest ? DESC_MAX - rest.length - 1 : DESC_MAX);
      desc = rest ? `${lead} ${rest}` : lead;
    }
    desc = clip(desc, DESC_MAX);
    if (desc && desc !== q.desc) {
      changes.push(`quests[${qi}].desc: rewritten from the final stages (${[...cond.map((c) => `no ${c}`), ...stray.map((i) => `not about ${i.name}`), ...(lost.length ? [`cut: ${lost.join(", ")}`] : [])].join("; ")})`);
      q.desc = desc;
    }
  });
  return changes;
}

/* --------------------------------------------------------------- counts */

/** Text paths that can ask for an item: dialogue, quest descriptions, intro lines. */
function countedPaths(spec: Spec): { path: string; get(): string; set(t: string): void; quest?: Quest }[] {
  const out: { path: string; get(): string; set(t: string): void; quest?: Quest }[] = [];
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => out.push({ path: `dialogues[${di}].nodes[${ni}].text`, get: () => n.text, set: (t) => (n.text = t) })));
  spec.quests.forEach((q, qi) => out.push({ path: `quests[${qi}].desc`, get: () => q.desc, set: (t) => (q.desc = t), quest: q }));
  spec.text.intro.forEach((_, i) => out.push({ path: `text.intro[${i}]`, get: () => spec.text.intro[i]!, set: (t) => (spec.text.intro[i] = t) }));
  return out;
}

const MANY_BEFORE = /\b(?:all|both|these|those|other|every one of) (?:the )?$/i;
const MANY_WORDS = /\b(?:them|they|their|these|those|each|both|are|were|have)\b/i;
const ONE_AFTER = /^\s+(?:is|was|has|lies)\b|\b(?:it|its)\b/i;

function putCount(text: string, h: CountHit): string | null {
  const from = h.at + h.len;
  const start = Math.max(...[". ", "! ", "? "].map((e) => text.lastIndexOf(e, h.at))) + 1;
  const end = /[.!?](?:\s|$)/.exec(text.slice(from));
  const nounAt = h.noun ? text.indexOf(h.noun, from) : from;
  const before = text.slice(start, h.at);
  const after = text.slice(nounAt + h.noun.length, end ? from + end.index : undefined);
  const put = (noun: string) => `${text.slice(0, h.at)}${h.say}${text.slice(from, nounAt)}${noun}${text.slice(nounAt + h.noun.length)}`;
  if ((h.asked === 1) === (h.said === 1) && h.asked !== 1) return put(h.noun);
  if (!h.noun) return h.asked === 1 ? null : put("");
  const full = h.name.trim().replace(/^the\s+/i, "");
  const one = [full, full.split(/\s+/).at(-1)!].find((x) => [x, plural(x)].some((y) => y.toLowerCase() === h.noun.toLowerCase())) ?? full, many = plural(one);
  if (h.asked === 1) {
    const sure = (many !== one || !/s$/i.test(one)) && [one, many].some((x) => x.toLowerCase() === h.noun.toLowerCase());
    return !sure || MANY_BEFORE.test(before) || MANY_WORDS.test(after) || /\bmore\b/i.test(text.slice(from, nounAt)) ? null : put(one);
  }
  if (h.noun.toLowerCase() !== one.toLowerCase()) return put(h.noun);
  return ONE_AFTER.test(after) ? null : put(many);
}

/**
 * A number quoted before an item or foe ("bring me 10 Sparks", "defeat 3 Tusk Boars") that is no count the game
 * asks of it (`quotedCountHits`) becomes the one it does ask, with the noun to match. What cannot be put in good
 * words stays, and the check's warning with it.
 */
export function fixQuotedCounts(spec: Spec, authored?: Spec): string[] {
  const changes = new Set<string>();
  const max = limits(spec);
  const titles = spec.quests.map((q) => q.title);
  const hits = quotedCountHits(spec, authored);
  for (const path of new Set(hits.map((h) => h.path))) {
    let text = getText(spec, path)!;
    const done: CountHit[] = [];
    for (const h of hits.filter((x) => x.path === path).sort((a, b) => b.at - a.at)) {
      const next = putCount(text, h);
      if (next === null) continue;
      text = next;
      done.push(h);
    }
    if (!done.length || text.length > (max.get(path) ?? 240) || !setText(spec, path, text)) continue;
    for (const h of done) changes.add(`${path}: the count of ${h.name} follows the game (${h.asked})`);
  }
  spec.quests.forEach((q, i) => {
    const old = titles[i]!;
    if (q.title === old) return;
    for (const path of limits(spec).keys()) {
      const text = getText(spec, path);
      if (text?.includes(old) && !path.startsWith("brief.")) setText(spec, path, text.replaceAll(old, q.title));
    }
  });
  return [...changes];
}

export function fixQuotedPrices(spec: Spec): string[] {
  const changes: string[] = [];
  const max = limits(spec);
  const hits = quotedPriceHits(spec);
  for (const path of new Set(hits.map((h) => h.path))) {
    let text = getText(spec, path)!;
    const here = hits.filter((h) => h.path === path).sort((a, b) => b.at - a.at);
    for (const h of here) text = `${text.slice(0, h.at)}${h.price}${text.slice(h.at + String(h.said).length)}`;
    if (text.length > (max.get(path) ?? 240) || !setText(spec, path, text)) continue;
    for (const h of here) changes.push(`${path}: the price of ${h.name} follows the shop (${h.price})`);
  }
  return changes;
}

/* ------------------------------------------------------- asks for nothing */

const ASK = /\b(?:bring|find|fetch|collect|gather|get me|need|needs|want|wants|trade|swap|give me|hand over|look for)\b/i;

/** Items some stage, gate or recipe asks for. */
function askedItems(spec: Spec): Set<string> {
  const out = new Set<string>();
  for (const q of spec.quests) for (const st of q.stages) {
    if (st.objective.ref) out.add(st.objective.ref);
    for (const a of [...(st.begin ?? []), ...st.then]) if (a.do === "take_item") out.add(a.ref);
  }
  for (const g of [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate), ...spec.quests.flatMap((q) => q.mission?.requires ?? [])]) if (g?.ref) out.add(g.ref);
  for (const r of spec.recipes ?? []) for (const i of r.inputs) out.add(i.item);
  for (const r of spec.rules) for (const a of r.do) if (a.do === "take_item") out.add(a.ref);
  for (const d of spec.dialogues) for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "take_item") out.add(a.ref);
  for (const o of spec.objects) if (o.type === "altar" && o.item) out.add(o.item);
  return out;
}

/**
 * A line that asks the player for an item nothing asks for any more (the quest that wanted it was
 * cut) loses that sentence: "Bring me 10 Sparks" with no use for sparks sends the player hunting
 * for nothing. Only items `authored` asked for and `spec` does not: an item the game never asked
 * for was never promised.
 */
export function dropUnusedAsks(spec: Spec, authored: Spec): string[] {
  const before = askedItems(authored);
  const now = askedItems(spec);
  const gone = spec.items.filter((i) => before.has(i.id) && !now.has(i.id) && i.kind !== "currency" && i.name.trim().length >= 3);
  if (!gone.length) return [];
  const changes: string[] = [];
  for (const p of countedPaths(spec)) {
    const cur = p.get();
    const keep = sentences(cur).filter((s) => !(gone.some((i) => itemsNamed(spec, s, new Set([i.kind])).some((x) => x.id === i.id)) && (ASK.test(s) || /\d/.test(s))));
    const next = keep.join(" ").trim();
    if (next === cur.trim() || !next) continue;
    p.set(next);
    changes.push(`${p.path}: dropped an ask for ${gone.filter((i) => namesPhrase(cur, i.name)).map((i) => i.name).join(", ")}, which nothing uses now`);
  }
  return changes;
}

/** Everything above, in order. Mutates `spec`. */
export function finalText(spec: Spec, authored?: Spec): string[] {
  const changes = reconcileQuests(spec, authored);
  if (authored) changes.push(...dropUnusedAsks(spec, authored));
  changes.push(...fixQuotedCounts(spec, authored), ...fixQuotedPrices(spec));
  return changes;
}
