/**
 * The truth gate of a revision (study of live edits, 2026-12-14, issues #199 to #201): an edit is published only when
 * what it makes the game say is true. Two edits of that study were reported as done but told the creator something
 * false: "nine waves" left "8 waves" in the summary and the intro and a rule still firing after wave 8, and "I lose if
 * all the pumpkins are smashed" changed only text, which then promised a lose condition the game does not have.
 *
 * Two checks run on the finished edit, before it is published, on both paths (direct and sections):
 *
 * - `carryCounts`: a wave count the edit changed is carried to what still quotes the old one. A rule keyed on the old
 *   last wave moves to the new last wave; the lines verify's own wave-text fix corrects (`text.wave_count`, fixed, in
 *   @gen/verify waves.ts) take its corrected wording; "after wave N" for the old last wave in a line the edit left as
 *   it was becomes the new last wave. Each fix is one line of the change list. What cannot be carried with certainty
 *   (a wave-keyed rule past the new last wave, a stage line verify could not fix) stops the publish. Whether or not
 *   the count changed, a line that states a wave count the game does not have (the edit wrote "Survive nine waves"
 *   into a game of eight) takes verify's corrected wording and is listed, or, when verify cannot correct it, stops the
 *   publish. Honest limit: open worlds and games whose wave regions have different counts are never checked
 *   (`waveCount` returns undefined for them).
 * - `newUntruths`: certain unkept promises (@gen/verify `mechanicPromiseHits`, certain hits only) the edited game has
 *   and the stored game did not, in text the edit wrote. A finding the stored game had at the same path, of the same
 *   kind, in a line the edit left as it was, is old and never blocks: a creator's edit is not refused for a line it did
 *   not touch. A new one stops the publish; the line is never repaired or cut quietly.
 *
 * Either stop ends "unsupported" with `uncounted` (RevisionOutput): the engine cannot make the request as asked, and
 * that never uses one of the creator's edits. The reason is the finding in plain words and "Nothing was changed."
 */
import type { GameSpec, RevisionOutput, VerifyReport } from "@gen/spec";
import { collectText, mechanicMessage, mechanicPromiseHits, type MechanicHit } from "@gen/verify";
import { runVerify } from "../adapters/verify";
import { clip } from "../util/text";
import { setText } from "../text/keys";
import { MECHANIC_KINDS, repairMechanicPromises, shippedWorld } from "../text/mechanics";
import { fallback } from "../text/stale";
import { diffById } from "./confine";

/* -------------------------------------------------------------- paths */

const keysOf = (path: string) => path.match(/[^.[\]]+/g) ?? [];

/** The string at a spec path such as `text.intro[1]`, or undefined. */
export function textAt(spec: unknown, path: string): string | undefined {
  let cur: unknown = spec;
  for (const k of keysOf(path)) {
    if (!cur || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return typeof cur === "string" ? cur : undefined;
}

function setTextAt(spec: unknown, path: string, text: string): boolean {
  const keys = keysOf(path);
  let cur = spec as Record<string, unknown>;
  for (const k of keys.slice(0, -1)) {
    const next = cur?.[k];
    if (!next || typeof next !== "object") return false;
    cur = next as Record<string, unknown>;
  }
  const last = keys[keys.length - 1];
  if (last === undefined || typeof cur[last] !== "string") return false;
  cur[last] = text;
  return true;
}

/** Where a line is, in the creator's words, for the change list and the reason. */
export function whereIs(spec: GameSpec, path: string): string {
  let m: RegExpExecArray | null;
  if (path === "meta.synopsis") return "the game's summary";
  if (path === "meta.tagline") return "the tagline";
  if (path === "text.goal") return "the goal";
  if (/^text\.intro\[\d+\]$/.test(path)) return "the intro";
  if (path === "lose.text") return "the losing message";
  if (path === "win.text") return "the winning message";
  if ((m = /^regions\[(\d+)\]\.intro$/.exec(path))) return `the banner of ${spec.regions[Number(m[1])]?.name ?? "a place"}`;
  if ((m = /^objects\[(\d+)\]\.text$/.exec(path))) return "a sign";
  if ((m = /^quests\[(\d+)\]/.exec(path))) return `the quest "${spec.quests[Number(m[1])]?.title ?? ""}"`;
  if ((m = /^dialogues\[(\d+)\]/.exec(path))) {
    const d = spec.dialogues[Number(m[1])];
    const npc = d && spec.npcs.find((n) => n.dialogue === d.id);
    return npc ? `what ${npc.name} says` : "a conversation";
  }
  return "a line of text";
}

/* ------------------------------------------------------------- the gate */

export interface Untruth {
  hit: MechanicHit;
  /** The creator's reason: the finding in plain words, then "Nothing was changed." */
  reason: string;
}

/** The reason a creator reads when the gate stops an edit. */
export function untruthReason(h: MechanicHit): string {
  return `Your change would make the game say something it does not do: ${mechanicMessage(h).message} Nothing was changed.`;
}

/**
 * Certain unkept promises of `edited` that `stored` did not have, in text the edit wrote. `wrote`: the edited game as
 * the edit left it, before the engine's own corrections (carryCounts): a line is the edit's when its text differs
 * between `stored` and `wrote`. Findings on both sides come from the games as given, keyed on kind and path.
 */
export function newUntruths(stored: GameSpec, edited: GameSpec, wrote: GameSpec = edited): Untruth[] {
  // Certain hits never rest on a built world (mechanics.ts: "the spec, not one built world, shows the line false"),
  // so no world is built here.
  const had = new Set(mechanicPromiseHits(stored).filter((h) => h.certain).map((h) => `${h.kind}\u0000${h.path}`));
  const touched = (path: string) => textAt(stored, path) !== textAt(wrote, path);
  const found: Untruth[] = mechanicPromiseHits(edited)
    .filter((h) => h.certain && (touched(h.path) || !had.has(`${h.kind}\u0000${h.path}`)))
    .map((hit) => ({ hit, reason: untruthReason(hit) }));
  // A line the edit wrote that says the game is lost, in a game that cannot be lost at all (the replay of the
  // study's request on Straw Sentinel published "You lose if the beetles smash them all.": the detector is certain
  // only when the sentence names the guarded thing). No rule ends the game, there is no time limit and falling
  // starts again from a checkpoint, so whatever the sentence is about, it is false.
  if (cannotBeLost(edited)) {
    for (const t of collectText(edited)) {
      if (t.path === "lose.text" || !t.text || !touched(t.path) || found.some((f) => f.hit.path === t.path)) continue;
      const sentence = t.text.split(/(?<=[.!?])\s+/).find((x) => LOSE_PROMISE.test(x));
      if (!sentence) continue;
      const hit: MechanicHit = { kind: "guard", path: t.path, text: t.text, sentence, why: "the game cannot be lost", certain: true };
      found.push({ hit, reason: `Your change would make the game say something it does not do: "${sentence.trim()}" This game cannot be lost: when you fall, you start again from the last checkpoint. Nothing was changed.` });
    }
  }
  return found;
}

/** A regional game nothing can end in a loss: no rule does `lose`, no time limit, and death is a respawn. */
function cannotBeLost(spec: GameSpec): boolean {
  return !spec.open && spec.lose.death === "respawn" && !spec.lose.timeLimit && !spec.rules.some((r) => r.do.some((a) => a.do === "lose"));
}

/** Words that promise a loss (not "you lose 2 hearts"). */
const LOSE_PROMISE = /\byou(?:'ll| will)? lose(?=\s+(?:if|when|once|unless|the (?:game|night|run|day|battle))\b|\s*[.!,])|\b(?:game|night|run|battle|day|all) is lost\b|\bgame over\b/i;

/* --------------------------------------------------------- carried counts */

export interface Carried {
  /** The edited game with the counts carried. */
  spec: GameSpec;
  /** One change-list line per fix. */
  lines: string[];
  /** A count that could not be carried with certainty: the creator's reason, ending "Nothing was changed." */
  block?: string;
}

/** The one wave count of a regional game's wave regions, or undefined when none or several. */
function waveCount(spec: GameSpec): number | undefined {
  if (spec.open) return undefined;
  const counts = new Set(spec.regions.filter((r) => r.waves).map((r) => r.waves!.count));
  return counts.size === 1 ? [...counts][0] : undefined;
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const firstLine = (r: GameSpec["rules"][number]) => r.do.find((a) => (a.do === "banner" || a.do === "toast") && a.text)?.text ?? "";

export type StaticVerify = (spec: GameSpec) => Promise<{ spec: GameSpec; report: VerifyReport }>;

/**
 * Carry a changed wave count (the only count in a game's settings that its text quotes as "N waves") to the rules
 * and lines that still name the old one. Nothing happens when the edit left the count as it was.
 */
export async function carryCounts(stored: GameSpec, edited: GameSpec, verify: StaticVerify = (s) => runVerify(s, { staticOnly: true })): Promise<Carried> {
  const was = waveCount(stored);
  const now = waveCount(edited);
  // Open worlds and games whose wave regions differ in count are not checked (see the header).
  if (now === undefined) return { spec: edited, lines: [] };
  const changed = was !== undefined && was !== now;
  const spec = clone(edited);
  const lines: string[] = [];

  if (changed) {
    // Rules keyed on the old last wave that the edit left there move to the new last wave.
    for (const r of spec.rules) {
      const old = stored.rules.find((x) => x.id === r.id);
      if (r.on !== "wave_cleared" || r.n !== was || !old || old.on !== "wave_cleared" || old.n !== was) continue;
      r.n = now;
      const said = firstLine(r);
      lines.push(clip(`What happened after wave ${was}, the old last wave, now happens after wave ${now}${said ? ` ("${said.replace(/[.!]+$/, "")}")` : ""}.`, 200));
    }
    // A rule keyed on a wave the game no longer has never fires, and where it belongs is not certain.
    const dead = spec.rules.find((r) => r.on === "wave_cleared" && r.n > now);
    if (dead) {
      const said = firstLine(dead);
      return { spec: edited, lines: [], block: `The game would still do something after wave ${dead.n}${said ? ` ("${said.replace(/[.!]+$/, "")}")` : ""}, but it would have only ${now} waves. Nothing was changed.` };
    }

    // "after wave N" for the old last wave, in a line the edit did not rewrite.
    const after = () => new RegExp(`\\bafter wave ${was}\\b`, "gi");
    for (const r of collectStrings(spec)) {
      if (textAt(stored, r) !== textAt(spec, r)) continue;
      const t = textAt(spec, r)!;
      if (!after().test(t)) continue;
      setTextAt(spec, r, t.replace(after(), (m) => m.replace(String(was), String(now))));
      lines.push(`Changed "after wave ${was}" to "after wave ${now}" in ${whereIs(spec, r)}.`);
    }
  }

  // Whatever the edit did to the count, a line of the version about to be published that states a wave count the
  // game does not have takes the wording verify's wave-text fix gives it ("Survive nine waves" in a game of eight,
  // written by the edit, as well as "8 waves" left behind in a game of nine): those lines only, never the rest of what
  // verify returns. A wrong count verify could not correct stops the edit when the edit wrote that line or changed the
  // count; an old line of the stored game, with the count as it was, never blocks an edit of something else.
  const v = await verify(spec);
  for (const i of v.report.issues.filter((x) => x.code === "text.wave_count")) {
    const fixed = textAt(v.spec, i.path);
    const mine = textAt(spec, i.path);
    if (mine === undefined) continue;
    if (i.severity === "info" && fixed !== undefined && fixed !== mine) {
      setTextAt(spec, i.path, fixed);
      lines.push(changed && new RegExp(`\\b${was}\\b`).test(mine)
        ? `Changed the number of waves from ${was} to ${now} in ${whereIs(spec, i.path)}.`
        : `Corrected the number of waves in ${whereIs(spec, i.path)} to match the game.`);
    } else if (i.severity !== "info" && (changed || textAt(stored, i.path) !== textAt(edited, i.path))) {
      return { spec: edited, lines: [], block: `${cap(whereIs(spec, i.path))} would say "${clip(mine, 120)}", but the game has ${now} waves. Nothing was changed.` };
    }
  }
  return { spec: lines.length ? spec : edited, lines };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Paths of the player-facing strings that can quote a wave (the same set verify reads). */
function collectStrings(spec: GameSpec): string[] {
  const out: string[] = ["meta.synopsis", "meta.tagline", "text.goal", "lose.text", "win.text"];
  spec.text.intro.forEach((_, i) => out.push(`text.intro[${i}]`));
  spec.regions.forEach((_, i) => out.push(`regions[${i}].intro`));
  spec.objects.forEach((_, i) => out.push(`objects[${i}].text`));
  spec.quests.forEach((q, qi) => { out.push(`quests[${qi}].desc`); q.stages.forEach((_, si) => out.push(`quests[${qi}].stages[${si}].text`)); });
  spec.dialogues.forEach((d, di) => d.nodes.forEach((_, ni) => out.push(`dialogues[${di}].nodes[${ni}].text`)));
  spec.rules.forEach((r, ri) => r.do.forEach((_, ai) => out.push(`rules[${ri}].do[${ai}].text`)));
  return out.filter((p) => textAt(spec, p) !== undefined);
}

/* ------------------------------------------------------------ both checks */

export interface Truth {
  /** The game to publish: the edit with its counts carried. */
  spec: GameSpec;
  /** Change-list lines for what was carried. */
  lines: string[];
  /** Set when the edit must not be published. */
  stop?: Pick<RevisionOutput, "outcome" | "reason" | "suggestions" | "uncounted">;
  untruths: Untruth[];
}

const SUGGEST: string[] = [];

/**
 * The text at `path` of `spec` (a path such as `items[3].desc`), read from `other` at the entry with the same id: an
 * edit that removes or reorders entries moves positions, and a published line read by position would look rewritten.
 */
export function textOfSame(spec: GameSpec, other: GameSpec, path: string): string | undefined {
  const m = /^([a-z_]+)\[(\d+)\](.*)$/i.exec(path);
  const list = m ? (spec as unknown as Record<string, unknown>)[m[1]!] : undefined;
  const id = Array.isArray(list) ? (list[Number(m![2])] as { id?: unknown } | undefined)?.id : undefined;
  if (!m || typeof id !== "string") return textAt(other, path);
  const at = ((other as unknown as Record<string, unknown>)[m[1]!] as { id?: unknown }[] | undefined)?.findIndex((x) => x?.id === id) ?? -1;
  return at < 0 ? undefined : textAt(other, `${m[1]}[${at}]${m[3]}`);
}

/**
 * Where a thing is had, in a line the edit wrote: a sentence that names a seller, a giver or a place the thing does
 * not come from takes the one true sentence the game has for it ("Buy it from Barnaby in Tidewhistle Village.").
 * The detector calls such a sentence certain only when a person is named as the one who hands it over; "Buy it at
 * Pip's Stall" names a place, was a warning, and shipped beside a different shopkeeper (GitHub #289). In text the
 * edit itself wrote, the true sentence is always the better one, so no model round is needed. Lines of the published
 * game are not touched here.
 */
export function mendSources(stored: GameSpec, spec: GameSpec, wrote: GameSpec = spec): { spec: GameSpec; lines: string[] } {
  const hits = mechanicPromiseHits(spec).filter((h) => (h.kind === "source" || h.kind === "carrier") && !!h.replace && !!h.sentence && textOfSame(spec, stored, h.path) !== textOfSame(spec, wrote, h.path));
  if (!hits.length) return { spec, lines: [] };
  const out = clone(spec);
  const lines: string[] = [];
  for (const h of hits) {
    const now = textAt(out, h.path);
    if (!now || !now.includes(h.sentence!.trim())) continue;
    const fixed = now.replace(h.sentence!.trim(), h.replace!).replace(/\s+/g, " ").trim();
    if (fixed === now || !setText(out, h.path, fixed)) continue;
    lines.push(`Corrected ${whereIs(out, h.path)} so it says what the game does: "${clip(fixed, 120)}"`);
  }
  return { spec: lines.length ? out : spec, lines };
}

/** Both checks on a finished edit (run.ts, at both publish points). */
export async function tellsTruth(stored: GameSpec, edited: GameSpec, verify?: StaticVerify): Promise<Truth> {
  const carried = await carryCounts(stored, edited, verify);
  if (carried.block) return { spec: edited, lines: [], untruths: [], stop: { outcome: "unsupported", uncounted: true, reason: carried.block, suggestions: SUGGEST } };
  const mended = mendSources(stored, carried.spec, edited);
  carried.spec = mended.spec;
  carried.lines = [...carried.lines, ...mended.lines];
  const untruths = newUntruths(stored, carried.spec, edited);
  if (!untruths.length) return { spec: carried.spec, lines: carried.lines, untruths };
  // An edit is judged only on what it changed (live edits of 2026-12-16: two edits of an open world were refused
  // for an intro line neither had touched, and a third for a new shop line that named the wrong seller).
  //   A line the edit did not write, which the edited game makes untrue: the text pass rewrites it, as it would for
  //   a new game, and the change list says so. If the text pass cannot, the line stays as the published game has it
  //   and is recorded; it is never called the creator's change and never stops the edit by itself.
  //   A line the edit wrote: the text pass gets to correct it first (the sentence rebuilt from what the game really
  //   does, the real seller for one). Only what is still false after that stops the edit, and only then does the
  //   creator read "Your change would make the game say ...".
  const out = clone(carried.spec);
  const lines = [...carried.lines];
  const repaired = clone(carried.spec);
  try {
    repairMechanicPromises(repaired, fallback, shippedWorld(repaired), new Set(MECHANIC_KINDS));
  } catch {
    // The repair is best effort: without it the findings stand as they are.
  }
  const wrote = (path: string) => textAt(stored, path) !== textAt(edited, path);
  for (const pathOf of new Set(untruths.map((u) => u.hit.path))) {
    const fixed = textAt(repaired, pathOf);
    // In the edit's own text the pass may only put the truth in place of what is false (a sentence the game can
    // back: the real seller). A promise the game cannot keep at all has no such sentence, and cutting it quietly
    // would report as done a part of the request that was not made: that still stops the edit.
    if (wrote(pathOf) && !untruths.filter((u) => u.hit.path === pathOf).every((u) => u.hit.replace)) continue;
    if (fixed === undefined || fixed === textAt(out, pathOf) || !setText(out, pathOf, fixed)) continue;
    const where = whereIs(out, pathOf);
    lines.push(wrote(pathOf) ? `Corrected ${where} so it says what the game does: "${clip(fixed, 120)}"` : `Rewrote ${where}, which the change had made untrue: "${clip(fixed, 120)}"`);
  }
  const left = newUntruths(stored, out, edited);
  const mine = left.filter((u) => wrote(u.hit.path));
  if (mine.length) return { spec: carried.spec, lines: carried.lines, untruths: left, stop: { outcome: "unsupported", uncounted: true, reason: mine[0]!.reason, suggestions: [] } };
  return { spec: out, lines, untruths: left };
}

/** The paths (as confine.ts names them) the carried counts changed: the engine's fix, never the edit straying. */
export function carriedPaths(edited: unknown, carried: unknown): Set<string> {
  return new Set(diffById(edited, carried).map((d) => d.path));
}
