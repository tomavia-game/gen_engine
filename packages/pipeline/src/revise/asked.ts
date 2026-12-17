/**
 * What was asked against what was made (study 2026-12-14-b, issues #200 and #207; the round lead's rule T3). The
 * reader (triage.ts) splits a request into its parts; once the edited game is built and proven, each part is
 * judged against the built change:
 *
 *   1. by code, where code can know: a rename against the names the game now has, a difficulty part against the
 *      tiers and multipliers that moved and their direction, an addition or removal against the things added or
 *      removed, a count of waves against the count, "talk more" against the words the thing says;
 *   2. the rest by ONE small model call (`revise_check`) that is given only facts: the request, the parts, the
 *      change list as built, and a summary of what differs, thing by thing (cover.ts changesOf), with no numbers.
 *      It answers not_done when the facts show nothing for a part. When the call fails no part is marked: this
 *      check never blocks an edit by failing.
 *
 * The creator reads, first in the list and never folded beyond REVISION_NEVER_CUT.notDone, one line per part not
 * made: "Not done: <the ask in their words>: <reason>." When no part was made at all, the edit is not published
 * (run.ts ends it "unsupported", uncounted). A part that renames a thing to the name it already has is said by its
 * own sentence (answer.ts alreadyNamedLine) and never by a "Not done:" line as well.
 *
 * Text the edit wrote around a part it did not make (issue #200: "The Stag only comes after the last wave"): for a
 * part not made that names a thing, each line of text the edit changed that names that thing goes back to its
 * published wording (as run.ts restoreStrayText does). A line with no published counterpart is left as it is.
 */
import type { GameSpec } from "@gen/spec";
import { collectText } from "@gen/verify";
import { CHECK_SYSTEM, checkUser } from "../prompts/revise";
import { S, type Infer } from "../schema/builder";
import { timed, type Run } from "../stages/context";
import { clip } from "../util/text";
import { getText, pathForKey, setText } from "../text/keys";
import { changesOf, coverLines, type Balance, type Change } from "./cover";
import { diffById } from "./confine";
import { diffSpecs } from "./diff";
import { countWord } from "./fold";
import type { Triage } from "./triage";

/** What a part of a request asks for. `move`: a thing to another place or time; `rule`: how the game plays, is won or lost. */
export const PART_KINDS = ["text", "look", "difficulty", "add", "remove", "move", "rule", "other"] as const;
export type PartKind = (typeof PART_KINDS)[number];

/** One part of a request, as the reader split it. */
export interface AskPart {
  /** The part in the creator's own words, short. */
  ask: string;
  kind: PartKind;
  /** Id of the thing it is about, or "". */
  ref: string;
}

/** The most parts a request is split into. */
export const MAX_PARTS = 6;
const ASK_CHARS = 100;
const REASON_CHARS = 120;

export type Verdict = "done" | "not_done" | "partly" | "already";
export interface PartVerdict {
  part: AskPart;
  verdict?: Verdict;
  reason: string;
  by?: "code" | "model";
}

const low = (s: string) => s.trim().toLowerCase();
const bare = (s: string) => low(s).replace(/^the\s+/, "");
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every named thing of a game, by id (the reader's ids). */
function things(spec: GameSpec): { id: string; name: string; table: string }[] {
  const out: { id: string; name: string; table: string }[] = [{ id: "player", name: spec.player.name, table: "player" }];
  const tables: [string, { id: string; name?: string; title?: string }[]][] = [
    ["bosses", spec.bosses], ["enemies", spec.enemies], ["npcs", spec.npcs], ["items", spec.items], ["weapons", spec.weapons], ["upgrades", spec.upgrades],
    ["regions", spec.regions], ["objects", spec.objects], ["quests", spec.quests], ["vehicles", spec.vehicles ?? []], ["factions", spec.factions ?? []],
    ["creatures", spec.creatures ?? []], ["jobs", spec.jobs ?? []], ["properties", spec.properties ?? []],
  ];
  for (const [table, xs] of tables) for (const x of xs) out.push({ id: x.id, name: x.name ?? x.title ?? "", table });
  for (const r of spec.regions) for (const l of r.landmarks) out.push({ id: l.id, name: l.name, table: "landmarks" });
  return out;
}

/** The reader's parts, cleaned: empty asks dropped, unknown kinds read as "other", refs resolved to ids, at most six. */
export function cleanParts(spec: GameSpec, raw: readonly { ask?: string; kind?: string; ref?: string }[]): AskPart[] {
  const known = things(spec);
  const out: AskPart[] = [];
  for (const p of raw ?? []) {
    const ask = clip(String(p?.ask ?? "").replace(/\s+/g, " ").trim().replace(/^["']|["']$/g, ""), ASK_CHARS);
    if (!ask || out.some((x) => low(x.ask) === low(ask))) continue;
    const kind = (PART_KINDS as readonly string[]).includes(String(p?.kind)) ? (p!.kind as PartKind) : "other";
    const r = String(p?.ref ?? "").trim();
    const hit = r ? known.find((x) => x.id === r) ?? known.find((x) => x.name && bare(x.name) === bare(r)) : undefined;
    out.push({ ask, kind, ref: hit?.id ?? "" });
    if (out.length >= MAX_PARTS) break;
  }
  return out;
}

/** The keyword reading's one part: the whole request. */
export function wholeRequest(request: string): AskPart[] {
  const ask = clip(request.replace(/\s+/g, " ").trim(), ASK_CHARS);
  return ask ? [{ ask, kind: "other", ref: "" }] : [];
}

/* ------------------------------------------------------------------- facts */

interface Facts {
  before: GameSpec;
  after: GameSpec;
  tri: Pick<Triage, "renames" | "alreadyNamed" | "balance" | "areas" | "by">;
  changes: Change[];
}

const nameIn = (spec: GameSpec, id: string) => things(spec).find((x) => x.id === id && x.name)?.name;
const nameOf = (f: Facts, id: string) => nameIn(f.after, id) ?? nameIn(f.before, id) ?? id;
const thingIds = (c: Change) => [c.thing.replace(/^[a-z]+:/, ""), ...(c.refs ?? []).map((r) => r.replace(/^[a-z]+:/, ""))];
/** Changes that belong to a thing (or name it as a way to it). */
const changesFor = (f: Facts, id: string) => f.changes.filter((c) => thingIds(c).includes(id));

/** The words a thing says: a character's dialogue and barks, a boss's own lines. */
export function wordsSaid(spec: GameSpec, id: string): number {
  const bi = spec.bosses.findIndex((b) => b.id === id);
  const npc = spec.npcs.find((n) => n.id === id);
  const ni = spec.npcs.findIndex((n) => n.id === id);
  const di = npc?.dialogue ? spec.dialogues.findIndex((d) => d.id === npc.dialogue) : -1;
  const mine = (p: string) => (bi >= 0 && p.startsWith(`bosses[${bi}].`) && !/\.tags$|\.name$/.test(p)) || (ni >= 0 && p.startsWith(`npcs[${ni}].barks`)) || (di >= 0 && p.startsWith(`dialogues[${di}].`));
  return collectText(spec).filter((t) => mine(t.path)).reduce((n, t) => n + t.text.split(/\s+/).filter(Boolean).length, 0);
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const COUNT_OF_WAVES = new RegExp(`\\b(\\d{1,2}|${NUMBER_WORDS.join("|")})\\s+waves?\\b`, "i");
/** Words that join a second ask to the first: such an ask is not only a count. */
const MORE_THAN_ONE = /\b(with|and|but|only|then|except|instead)\b/i;
const RENAME_WORDS = /\b(rename|renamed|call|called|name|named)\b/i;
const EASIER = /\b(easier|weaker|less damage|forgiving|slower|gentler|too hard|less tough)\b/i;
const HARDER = /\b(harder|tougher|stronger|more damage|faster|quicker|deadlier|too easy|hit harder|more dangerous)\b/i;
const TALK_MORE = /\b(talk|say|speak|speaks|says|chat|dialogue|lines?)\b[^.]*\b(more|longer)\b|\bmore (lines|dialogue|to say|words)\b/i;

/** A part's kind, with the keyword reading's whole-request part read from the keywords' own result. */
function kindOf(part: AskPart, f: Facts): PartKind {
  if (part.kind !== "other" || f.tri.by !== "keywords") return part.kind;
  if (f.tri.areas.length && f.tri.areas.every((a) => a === "balance") && f.tri.balance.length) return "difficulty";
  return part.kind;
}

/** Up (harder) or down (easier) for one balance change: every tier and multiplier that rises is harder. */
const harderOf = (c: Change) => (c.dir === "up" ? 1 : c.dir === "down" ? -1 : 0);

/** Words by which a part asks for something to be sold; "a stall" or "a shop" alone asks for a place. */
const SELL_WORDS = /\b(?:sells?|selling|sold|for sale|to buy|buy|buys)\b/i;
const STRONGER_WORDS = /\b(?:stronger|better|sharper|more powerful|upgraded?)\b/i;
/** Words that name an attack or a weapon: only then is "stronger" judged by what raises an attack. */
const ATTACK_WORDS = /\b(?:attacks?|weapons?|claws?|pinch|swords?|blades?|daggers?|knife|knives|axes?|spears?|bows?|arrows?|guns?|pistols?|rifles?|hammers?|staffs?|wands?|punch|hits?|damage)\b/i;
/** Goods a character sells now and did not before (a new character's whole stock). */
export function newGoods(before: GameSpec, after: GameSpec): { seller: string; item: string }[] {
  return after.npcs.flatMap((n) => {
    const had = new Set((before.npcs.find((x) => x.id === n.id)?.shop ?? []).map((g) => g.item));
    return (n.shop ?? []).filter((g) => !had.has(g.item)).map((g) => ({ seller: n.name, item: g.item }));
  });
}

/**
 * The verdict code can give for one part, or undefined when only the model can say. Reasons are plain words built
 * from the two games only.
 */
export function byCode(part: AskPart, f: Facts): { verdict: Verdict; reason: string } | undefined {
  const ask = part.ask;
  const kind = kindOf(part, f);
  // A rename: against the names the game has now.
  if (RENAME_WORDS.test(ask) || (kind === "text" && f.tri.renames.length)) {
    if ((f.tri.alreadyNamed ?? []).some((n) => low(ask).includes(low(n)))) return { verdict: "already", reason: "" };
    const r = f.tri.renames.find(([from, to]) => low(ask).includes(low(to)) || low(ask).includes(low(from)));
    if (r) {
      const named = things(f.after).some((x) => bare(x.name) === bare(r[1]));
      return named ? { verdict: "done", reason: "" } : { verdict: "not_done", reason: `${r[0]} still has the old name` };
    }
  }
  // A count of waves, asked alone.
  const count = COUNT_OF_WAVES.exec(ask);
  if (count && !MORE_THAN_ONE.test(ask.replace(count[0], ""))) {
    const n = /^\d+$/.test(count[1]!) ? Number(count[1]) : NUMBER_WORDS.indexOf(count[1]!.toLowerCase());
    const had = f.after.regions.filter((r) => r.waves);
    if (had.length) {
      if (had.some((r) => r.waves!.count === n)) return { verdict: "done", reason: "" };
      const now = had[0]!.waves!.count;
      return { verdict: "not_done", reason: `${had[0]!.name} still has ${countWord(now)} ${now === 1 ? "wave" : "waves"}` };
    }
  }
  // Talking more: against the words the thing says.
  if (part.ref && TALK_MORE.test(ask) && (f.before.npcs.some((n) => n.id === part.ref) || f.before.bosses.some((b) => b.id === part.ref))) {
    const was = wordsSaid(f.before, part.ref);
    const now = wordsSaid(f.after, part.ref);
    const name = nameOf(f, part.ref);
    if (now <= was) return { verdict: "not_done", reason: `${name} says no more than before` };
    // A few words more is not "talk more" (issue #207: 46 words became 51).
    if (now < was * 1.25) return { verdict: "partly", reason: `${name} says only a few words more than before` };
    return { verdict: "done", reason: "" };
  }
  if (kind === "difficulty") {
    const want = EASIER.test(ask) && !HARDER.test(ask) ? -1 : HARDER.test(ask) && !EASIER.test(ask) ? 1 : 0;
    const op = f.tri.balance.find((o) => !part.ref || o.ref === part.ref);
    const way = want || (op ? (op.direction === "harder" ? 1 : -1) : 0);
    if (!way) return undefined;
    const members = part.ref ? (f.before.factions ?? []).find((x) => x.id === part.ref)?.members ?? [] : [];
    const ids = part.ref ? [part.ref, ...members] : undefined;
    const bal = f.changes.filter((c) => c.kind.startsWith("balance:") && (!ids || thingIds(c).some((x) => ids.includes(x))));
    // A world setting (a dial) is not a thing of the game: its change is under "world".
    const dial = !part.ref && f.tri.balance.some((o) => o.target === "world") ? f.changes.filter((c) => c.thing === "world") : [];
    const who = part.ref ? nameOf(f, part.ref) : "the game";
    if (bal.some((c) => harderOf(c) === way) || dial.length) return { verdict: "done", reason: "" };
    if (bal.some((c) => harderOf(c) === -way)) return { verdict: "not_done", reason: `${who} ended up ${way > 0 ? "easier" : "harder"}, not ${way > 0 ? "harder" : "easier"}` };
    return { verdict: "not_done", reason: `nothing about how hard ${who} is changed` };
  }
  // Something to buy: decided from who sells what now and did not before. "A stronger claw" is sold when the new
  // goods hold a weapon or an upgrade that raises damage (Shellbound's Sharp Claw, an upgrade, read as "the stronger
  // claw is not sold" because a weapon the edit also added was in nobody's stock; GitHub #289). Code decides only
  // what it can see: the thing asked for by its id or name, or a stronger attack; anything else is the check's.
  if (kind === "add" && SELL_WORDS.test(ask)) {
    const goods = newGoods(f.before, f.after);
    if (!goods.length) return { verdict: "not_done", reason: "nobody sells anything new" };
    const itemOf = (id: string) => f.after.items.find((i) => i.id === id);
    const asked = goods.some((g) => {
      const it = itemOf(g.item);
      return (!!part.ref && (g.item === part.ref || it?.ref === part.ref)) || (!!it?.name && low(ask).includes(low(it.name)));
    });
    if (asked) return { verdict: "done", reason: "" };
    if (!STRONGER_WORDS.test(ask) || !ATTACK_WORDS.test(ask)) return undefined;
    const stronger = goods.some((g) => {
      const it = itemOf(g.item);
      const up = f.after.upgrades.find((u) => u.id === it?.ref || u.id === g.item);
      return up?.stat === "damage" || f.after.weapons.some((w) => w.id === it?.ref || w.id === g.item);
    });
    if (stronger) return { verdict: "done", reason: "" };
    return { verdict: "partly", reason: `${goods[0]!.seller} sells ${goods.map((g) => itemOf(g.item)?.name ?? g.item).join(" and ")}, and none of it makes an attack stronger` };
  }
  if (kind === "add") {
    const added = f.changes.filter((c) => c.kind === "added" || c.kind === "objects-added");
    if (part.ref && nameIn(f.before, part.ref)) return undefined;
    if (part.ref && nameIn(f.after, part.ref)) return { verdict: "done", reason: "" };
    return added.length ? (part.ref ? undefined : { verdict: "done", reason: "" }) : { verdict: "not_done", reason: "nothing new was added to the game" };
  }
  if (kind === "remove") {
    if (part.ref && nameIn(f.before, part.ref)) {
      return nameIn(f.after, part.ref) ? { verdict: "not_done", reason: `${nameOf(f, part.ref)} is still in the game` } : { verdict: "done", reason: "" };
    }
    if (!part.ref) {
      const removed = f.changes.filter((c) => c.kind === "removed" || c.kind === "objects-removed");
      return removed.length ? undefined : { verdict: "not_done", reason: "nothing was removed from the game" };
    }
  }
  // A part about one thing, and nothing about that thing changed or names it.
  if (part.ref && nameIn(f.before, part.ref)) {
    const name = nameOf(f, part.ref);
    const mentioned = textChanges(f.before, f.after).some((t) => namesThing(t.after, name, otherNames(f, part.ref)));
    if (!changesFor(f, part.ref).length && !mentioned) return { verdict: "not_done", reason: `nothing about ${name} changed` };
  }
  return undefined;
}

/* -------------------------------------------------------------- the check */

export const checkSchema = () =>
  S.obj({
    verdicts: S.arr(S.obj({
      part: S.int("The part's number as listed."),
      verdict: S.en(["done", "not_done", "partly"], "done: the facts show this part was made. partly: some of it. not_done: the facts show nothing for it."),
      reason: S.str("For not_done or partly: what was not made, in plain words, using only the facts given (at most 120 characters). Else \"\"."),
    }), "One verdict per part."),
  });
export type CheckOut = Infer<ReturnType<typeof checkSchema>>;

const CHECK_MS = 20_000;

/** What differs, thing by thing, as plain facts: names, kinds and directions, never numbers or new text. */
export function factLines(before: GameSpec, after: GameSpec, changes: Change[], parts: AskPart[]): string[] {
  const groups = new Map<string, Set<string>>();
  for (const c of changes) {
    const k = c.kind.startsWith("balance:") ? `how hard (${c.kind.slice(8)}) ${c.dir === "up" ? "up" : c.dir === "down" ? "down" : "changed"}` : c.dir && c.dir !== "mixed" ? `${c.kind} ${c.dir}` : c.kind;
    const set = groups.get(c.thing) ?? new Set<string>();
    set.add(k.replace(/-/g, " "));
    groups.set(c.thing, set);
  }
  const label = (thing: string) => {
    const [t, id] = thing.includes(":") ? thing.split(":") as [string, string] : [thing, ""];
    const name = id ? nameIn(after, id) ?? nameIn(before, id) ?? id : thing === "game" ? "the game" : thing === "hero" ? "the hero" : thing;
    return id ? `${t.replace(/s$/, "")} ${name}` : name;
  };
  const out = [...groups].map(([thing, kinds]) => `${label(thing)}: ${[...kinds].join(", ")}`);
  // Where the things the parts name are fought or found, before and now.
  for (const id of [...new Set(parts.map((p) => p.ref).filter(Boolean))]) {
    const where = (s: GameSpec) => s.regions.filter((r) => r.boss === id || r.enemies.some((e) => e.enemy === id) || r.landmarks.some((l) => l.id === id)).map((r) => r.name).concat(s.npcs.filter((n) => n.id === id).map((n) => s.regions.find((r) => r.id === n.region)?.name ?? "")).filter(Boolean);
    const name = nameIn(after, id) ?? nameIn(before, id);
    if (!name) continue;
    const [a, b] = [where(before), where(after)];
    if (a.length || b.length) out.push(`${name} is in: ${a.join(", ") || "nowhere"} before; ${b.join(", ") || "nowhere"} now`);
    if (!changes.some((c) => thingIds(c).includes(id))) out.push(`${name}: nothing about it changed`);
  }
  // Who sells what, where a shop is new or its goods changed: "a shopkeeper who sells a stronger claw" is made by a
  // character with goods, which the kinds above do not say (Shellbound's Marn read as "no sale is shown").
  const itemName = (id: string) => nameIn(after, id) ?? id;
  for (const n of after.npcs) {
    const goods = (n.shop ?? []).map((g) => g.item);
    const had = before.npcs.find((x) => x.id === n.id);
    if (!goods.length || (had && JSON.stringify((had.shop ?? []).map((g) => g.item)) === JSON.stringify(goods))) continue;
    const place = after.regions.find((r) => r.id === n.region)?.name;
    const does = (id: string) => {
      const it = after.items.find((i) => i.id === id);
      const up = after.upgrades.find((u) => u.id === it?.ref);
      return up ? ` (an upgrade: ${up.stat === "damage" ? "attacks hit harder" : up.stat === "max_hp" ? "more health" : up.stat === "armor" ? "less damage taken" : "a stat goes up"})` : after.weapons.some((w) => w.id === it?.ref) ? " (a weapon)" : "";
    };
    out.push(`${n.name}${had ? "" : " (a new character)"}${place ? ` in ${place}` : ""} sells: ${goods.map((g) => `${itemName(g)}${does(g)}`).join(", ")}`);
  }
  // Wave counts are a structure fact a creator asks about; said as a direction.
  for (const r of after.regions) {
    const was = before.regions.find((x) => x.id === r.id)?.waves;
    if (r.waves) out.push(`${r.name} has waves (${was && was.count !== r.waves.count ? (r.waves.count > was.count ? "more than before" : "fewer than before") : "as many as before"}); its waves bring its enemies, never a boss`);
  }
  return out;
}

/** Ask the model about the parts code could not decide. Undefined when the call fails: then no part is marked. */
async function modelCheck(run: Run, request: string, parts: AskPart[], listed: string[], facts: string[]): Promise<Map<number, { verdict: Verdict; reason: string }> | undefined> {
  try {
    const out = await timed(run, "revise_check", () =>
      run.models.json<CheckOut>({
        role: "small", label: "revise_check", system: CHECK_SYSTEM, user: checkUser(request, parts.map((p) => p.ask), listed, facts),
        schema: checkSchema().json, schemaName: "revise_check", effort: "low", maxTokens: 1500, timeoutMs: run.deadline.callTimeout(CHECK_MS),
      }),
    );
    const got = new Map<number, { verdict: Verdict; reason: string }>();
    for (const v of out.verdicts ?? []) {
      const i = Number(v.part) - 1;
      if (!Number.isInteger(i) || i < 0 || i >= parts.length || got.has(i)) continue;
      if (v.verdict !== "done" && v.verdict !== "not_done" && v.verdict !== "partly") continue;
      const reason = cleanReason(v.reason ?? "");
      // A part said not made without a reason is not said at all: the creator would read nothing they can use.
      if (v.verdict !== "done" && !reason) continue;
      // A reason that speaks of the checker's own inputs ("the facts don't show", "the change list") is the checker
      // not knowing, in words a creator cannot use: no verdict (round C's darker caves).
      if (v.verdict !== "done" && /\bfacts?\b|\bchange list\b|\bshown\b|\bno evidence\b/i.test(reason)) continue;
      got.set(i, { verdict: v.verdict, reason });
    }
    return got;
  } catch (err) {
    run.log(`[revise_check] failed, no part marked: ${String((err as Error).message).slice(0, 160)}`);
    run.notes.push("revise: the check of the request's parts failed; no part was marked");
    return undefined;
  }
}

const LOWER_FIRST = /^(The|Nothing|It|This|No|Only|There|None|Its|They)\b/;
function cleanReason(r: string): string {
  let s = clip(r.replace(/\s+/g, " ").trim(), REASON_CHARS).replace(/[.!\s]+$/, "");
  if (LOWER_FIRST.test(s)) s = s[0]!.toLowerCase() + s.slice(1);
  return s;
}

/** The line a creator reads for a part not made. */
export const notDoneLine = (ask: string, reason: string) => `Not done: ${ask.replace(/[.!?\s]+$/, "")}: ${reason.replace(/[.!\s]+$/, "")}.`;

/* ---------------------------------------------------- lines the edit wrote */

/** Lines of text that differ between the two games, at the paths diffById writes. */
function textChanges(before: GameSpec, after: GameSpec): { path: string; before: string; after: string }[] {
  return diffById(before, after).filter((d) => typeof d.before === "string" && typeof d.after === "string").map((d) => ({ path: d.path, before: d.before as string, after: d.after as string }));
}

/** Other names of the game that contain a word of this thing's name ("Stag Hill" for "Autumn Moon Stag"). */
function otherNames(f: Pick<Facts, "before" | "after">, id: string): string[] {
  return [...things(f.before), ...things(f.after)].filter((x) => x.id !== id && x.name).map((x) => x.name);
}

/**
 * Whether a line names a thing: its full name, or the last word of it (four letters or more, "the Stag"), once the
 * names of other things are taken out of the line.
 */
export function namesThing(line: string, name: string, others: readonly string[]): boolean {
  if (!name.trim()) return false;
  let s = line;
  for (const o of [...others].sort((a, b) => b.length - a.length)) if (o.trim() && !bare(name).includes(bare(o))) s = s.replace(new RegExp(`(?<![\\w'])${esc(o.trim())}(?![\\w'])`, "gi"), " ");
  if (new RegExp(`(?<![\\w'])${esc(bare(name))}(?![\\w'])`, "i").test(s)) return true;
  const head = name.trim().split(/\s+/).pop()!;
  return head.length >= 4 && new RegExp(`(?<![\\w'])${esc(head)}(?![\\w'])`, "i").test(s);
}

/**
 * For each thing a part not made names: every line of text the edit changed that names it is put back to its
 * published wording, when the published game has that line. Returns the paths put back.
 */
export function restoreNamedText(before: GameSpec, after: GameSpec, ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const names = [...new Set([nameIn(before, id), nameIn(after, id)].filter((x): x is string => !!x))];
    const others = otherNames({ before, after }, id);
    for (const t of textChanges(before, after)) {
      if (!names.some((n) => namesThing(t.after, n, others))) continue;
      const pa = pathForKey(after, t.path);
      const pb = pathForKey(before, t.path);
      if (!pa || !pb) continue;
      const old = getText(before, pb);
      if (typeof old !== "string" || typeof getText(after, pa) !== "string") continue;
      if (setText(after, pa, old)) out.push(t.path);
    }
  }
  return out;
}

/* ------------------------------------------------------------------- whole */

export interface Made {
  /** "Not done: ..." lines, first in the change list. */
  lines: string[];
  /** When no part of the request was made: the creator's reason, and the edit is not published. */
  none?: string;
  /** Text paths put back to their published wording. */
  restored: string[];
  verdicts: PartVerdict[];
  /** Whether the model check was called. */
  asked: boolean;
}

/**
 * Judge each part of the request against the built change, put back the text that names a thing not made, and say
 * what was not made. `after` is changed in place (the text put back).
 */
export async function askedAgainstMade(run: Run, tri: Triage, request: string, before: GameSpec, after: GameSpec, balance: { before?: Balance; after?: Balance } = {}): Promise<Made> {
  const parts = tri.parts ?? [];
  if (!parts.length) return { lines: [], restored: [], verdicts: [], asked: false };
  const o = { balanceBefore: balance.before ?? {}, balanceAfter: balance.after ?? {} };
  const changes = changesOf(before, after, o);
  const f: Facts = { before, after, tri, changes };
  const verdicts: PartVerdict[] = parts.map((part) => {
    const c = byCode(part, f);
    return c ? { part, verdict: c.verdict, reason: c.reason, by: "code" } : { part, reason: "" };
  });
  const open = verdicts.map((v, i) => (v.verdict ? -1 : i)).filter((i) => i >= 0);
  let asked = false;
  if (open.length) {
    asked = true;
    const own = diffSpecs(before, after);
    const listed = [...own, ...coverLines(before, after, own, o)];
    const got = await modelCheck(run, request, parts, listed, factLines(before, after, changes, parts));
    for (const i of open) {
      const g = got?.get(i);
      if (g) verdicts[i] = { part: parts[i]!, verdict: g.verdict, reason: g.reason, by: "model" };
    }
  }
  // The check call alone, with nothing code could see, saying that no part was made of a game that did change: its
  // facts are kinds and directions only, and a new puzzle or more water in a place can be beyond them. Such a verdict
  // refuses nothing and writes no line (round B's bookcase puzzle was turned away this way).
  if (changes.length && verdicts.every((v) => v.by === "model" && v.verdict === "not_done")) {
    run.notes.push("revise: the check found no part made, but the game changed and no part was decided by code: its verdicts are not used");
    for (const i of open) verdicts[i] = { part: parts[i]!, reason: "" };
  }
  run.notes.push(`revise: parts ${verdicts.map((v) => `${v.verdict ?? "unknown"}${v.by ? `/${v.by}` : ""}`).join(", ")}`);
  for (const v of verdicts) if (v.reason) run.notes.push(`revise: part "${v.part.ask}" ${v.verdict}: ${v.reason}`);
  const missed = verdicts.filter((v) => v.verdict === "not_done" || v.verdict === "partly");
  const lines = missed.map((v) => notDoneLine(v.part.ask, v.reason));
  // No part made: every part has a verdict, and each is "not done" (a rename to the name it had is not a change either).
  const none = verdicts.every((v) => v.verdict === "not_done" || v.verdict === "already") && verdicts.some((v) => v.verdict === "not_done");
  if (none) {
    const why = missed.map((v) => v.reason).slice(0, 2).join("; ");
    return { lines, none: `We could not make that change: ${why}. Nothing was changed.`, restored: [], verdicts, asked };
  }
  const refs = [...new Set(verdicts.filter((v) => v.verdict === "not_done" && v.part.ref).map((v) => v.part.ref))];
  const restored = refs.length ? restoreNamedText(before, after, refs) : [];
  if (restored.length) run.notes.push(`revise: ${restored.length} lines naming what was not made put back to their published wording`);
  return { lines, restored, verdicts, asked };
}
