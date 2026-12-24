/**
 * The direct path of a revision: requests that change no structure (balance, text, look and
 * their combinations, and pure renames) edit the published SPEC itself. Nothing is decompiled
 * or compiled again and no repair ladder runs, so a game made by older engine code is not
 * rebuilt by today's (which re-words lines, moves region difficulty or drops an item the
 * creator never mentioned). Outside the fields the request touches the spec is byte-identical
 * by construction.
 *
 *   balance  applyBalanceOps on the spec, a full verification for auto-balance's numbers,
 *            the boss bias, and the confirming playtest on the spec that ships
 *   text     renames applied in code (every name field that has the old name, then every
 *            line that says it); one or two model calls return rewrites keyed by the text
 *            keys of text/keys.ts for the lines the request concerns only; today's plain-text
 *            rules and protected names are applied to those lines only
 *   look     one model call returns a patch (treatment, theme, sounds, health, music moods,
 *            palettes by region, look tags by thing), checked against the vocabulary
 *
 * Proof: static checks must find nothing blocking that the published game did not already
 * have, and the confirming playtest (one mid-skill playthrough of a regional game, the story
 * missions and the finale of an open world, with the multipliers that ship) must win. A text
 * or look change keeps the bundle's balance; only a balance change runs auto-balance again.
 */
import { playsTheSame } from "./confine";
import { budgetOf } from "../util/budget";
import { MUSIC_MOODS, SFX_KITS, TREATMENTS, UI_THEMES, available, parseSpec, type GameSpec, type RevisionInput, type VerifyReport } from "@gen/spec";
import { collectText } from "@gen/verify";
import { PALETTES, PALETTE_IDS } from "@gen/design";
import { runVerify } from "../adapters/verify";
import { renameProtected } from "../protected";
import { reviseLookSystem, reviseLookUser, reviseTextSystem, reviseTextUser } from "../prompts/revise";
import { S, type Infer } from "../schema/builder";
import { timed, type Run } from "../stages/context";
import { blocking } from "../stages/fixes";
import { KNOWN_IN_STORED } from "../stages/repair";
import { holdPublished } from "./never-harder";
import { fullVerifyOptions } from "../stages/verify-options";
import { getText, keyForPath, pathForKey, setText } from "../text/keys";
import { enforcePlainText } from "../text/templates";
import { RefusalError } from "../util/retry";
import { clip } from "../util/text";
import { applyBalanceOps, backOffBias, biasBalance, biasFor, carriedBias, combineBias, type BalanceOp, type BossBias } from "./balance";
import { checkBossFight, confirmBalance, fits, type BossCheck, type CheckBossFight } from "./confirm";
import type { Triage } from "./triage";

/** Areas the direct path serves. Any other area takes the section path (run.ts). */
const DIRECT = new Set(["balance", "text", "look"]);

export const isDirect = (t: Pick<Triage, "areas" | "renameOnly">): boolean => t.renameOnly || (t.areas.length > 0 && t.areas.every((a) => DIRECT.has(a)));

/* ----------------------------------------------------------------- renames */

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (n: string) => n.trim().replace(/^the\s+/i, "").toLowerCase();
/** Paths of names (and titles, which are names too). */
const NAME_PATH = /(^meta\.title$|\.name$|^quests\[\d+\]\.title$)/;
/** Paths that are not words a player reads as text: look tags. */
const LOOK_PATH = /\.tags$|look\.tags$/;

/**
 * Rename in code: every name field equal to an old name gets the new one, then every other
 * line that says the old name says the new one (look tags untouched). Returns the paths it
 * changed; a pair whose old name is no name of this game changes nothing.
 */
export function applyRenames(spec: GameSpec, pairs: readonly [string, string][]): { spec: GameSpec; paths: string[]; applied: [string, string][] } {
  const next = structuredClone(spec);
  const paths = new Set<string>();
  const applied: [string, string][] = [];
  const all = collectText(next);
  for (const [from, to] of pairs) {
    const named = all.filter((t) => NAME_PATH.test(t.path) && t.text.trim() && bare(t.text) === bare(from));
    if (!named.length) continue;
    applied.push([from, to]);
    for (const t of named) {
      // "The Rime Warden" renamed "Frost Queen" keeps its own article only when the new name brings one.
      if (setText(next, t.path, to)) paths.add(t.path);
    }
  }
  if (!applied.length) return { spec, paths: [], applied };
  const res = applied.map(([o, n]) => [new RegExp(`(?<![\\w'])${esc(o.trim())}(?![\\w'])`, "g"), n] as const);
  // The same old name without its article ("the Rime Warden" for "The Rime Warden").
  const bareRes = applied.filter(([o]) => /^the\s/i.test(o.trim())).map(([o, n]) => [new RegExp(`(?<![\\w'])${esc(o.trim().replace(/^the\s+/i, ""))}(?![\\w'])`, "g"), n.replace(/^the\s+/i, "")] as const);
  for (const t of collectText(next)) {
    if (paths.has(t.path) || LOOK_PATH.test(t.path) || !t.text) continue;
    const out = [...res, ...bareRes].reduce((s, [re, n]) => s.replace(re, n), t.text);
    if (out !== t.text && setText(next, t.path, out)) paths.add(t.path);
  }
  return { spec: next, paths: [...paths], applied };
}

/* -------------------------------------------------------------- text lines */

export interface TextLine {
  key: string;
  path: string;
  text: string;
  max: number;
}

/** Lines a text revision may never rewrite: names (renames do that), look tags, the brief, the tone, a character's notes. */
const NEVER = /(\.name$|\.tags$|^brief\.|^meta\.(title|tone)$|\.bible\.|\.role$)/;

/** Which kinds of line a request names by word, without naming a thing. */
const KIND_WORDS: [RegExp, RegExp][] = [
  [/\bgoal\b/i, /^text\.goal$/],
  [/\b(intro|opening|start of the game)\b/i, /^text\.intro/],
  [/\b(win|winning|victory|ending|endings)\b/i, /^(win\.text|open\.story\.endings)/],
  [/\b(lose|losing|game over|death)\b/i, /^lose\.text$/],
  [/\b(tagline|synopsis|title screen)\b/i, /^meta\.(tagline|synopsis)$/],
  [/\bhints?\b/i, /^text\.hints/],
  [/\b(quests?|missions?|objectives?) (titles?|names?|text|steps?)\b|\b(titles?|steps?) of (the )?(quests?|missions?)\b/i, /^quests\{[^}]+\}\.(title|desc|stages)/],
  [/\b(item|items|weapon|weapons) (descriptions?|text)\b|\bdescriptions?\b/i, /^(items|upgrades)\{[^}]+\}\.desc$/],
  [/\b(signs?)\b/i, /^objects\{[^}]+\}\.text$/],
  [/\b(acts?|chapters?)\b/i, /^open\.story\.acts/],
  [/\b(passers?-?by|bystanders?|pedestrians?|people in the street|small talk)\b/i, /^peds/],
  [/\b(bosse?s? (lines|intro|taunts?|barks?))\b/i, /^bosses\{[^}]+\}\.(intro|defeat|title|phases)/],
  [/\b(dialog(ue)?s?|conversations?|everyone|characters? (say|talk|speak))\b/i, /^(dialogues|npcs\{[^}]+\}\.barks)/],
];

/** Every line of the game a text revision could rewrite, keyed. */
export function textLines(spec: GameSpec): TextLine[] {
  return collectText(spec)
    .filter((t) => !NEVER.test(t.path) && t.text.trim())
    .map((t) => ({ key: keyForPath(spec, t.path), path: t.path, text: t.text, max: t.max }));
}

/**
 * The lines a request concerns: the lines of the things it names (a character's dialogue
 * and barks, a boss's lines, a quest's lines, an item's description), the kinds of line it
 * names by word (the goal, the intro, the endings), and every line when it names neither.
 */
export function concernedLines(spec: GameSpec, request: string, concerns: readonly string[]): TextLine[] {
  const all = textLines(spec);
  const ids = new Set(concerns);
  // A character's conversation has its own id; a boss is fought in a region; a quest's giver talks about it.
  for (const n of spec.npcs) if (ids.has(n.id) && n.dialogue) ids.add(n.dialogue);
  const kinds = KIND_WORDS.filter(([w]) => w.test(request)).map(([, k]) => k);
  if (!ids.size && !kinds.length) return all;
  const named = (key: string) => [...key.matchAll(/\{([a-z0-9_]+)\}/g)].some((m) => ids.has(m[1]!));
  return all.filter((l) => named(l.key) || kinds.some((k) => k.test(l.key)));
}

export const textEditSchema = () =>
  S.obj({
    rewrites: S.arr(S.obj({ key: S.str("The line's key, exactly as given."), text: S.str("The whole new line.") }), "Only the lines you change."),
    renames: S.arr(S.obj({ from: S.str("Current name, exactly as listed."), to: S.str("New name.") }), "Only renames the request asks for; [] for none."),
  });
type TextEditOut = Infer<ReturnType<typeof textEditSchema>>;

/** Lines per call: a request that concerns more is split in two calls, and what is beyond two calls' worth is left as it is. */
const LINES_PER_CALL = 140;
const TEXT_MS = 60_000;

/** The names the model may use, one per line. */
function nameList(spec: GameSpec): string {
  const rows: string[] = [`player: ${spec.player.name}`];
  for (const [k, t] of [["npc", spec.npcs], ["boss", spec.bosses], ["enemy", spec.enemies], ["item", spec.items], ["weapon", spec.weapons], ["region", spec.regions], ["vehicle", spec.vehicles ?? []], ["faction", spec.factions ?? []], ["animal", spec.creatures ?? []]] as const) {
    for (const x of t as { id: string; name: string; role?: string }[]) rows.push(`${x.id} (${k}${x.role ? `, ${x.role}` : ""}): ${x.name}`);
  }
  for (const q of spec.quests) rows.push(`${q.id} (${q.mission ? "mission" : "quest"}): ${q.title}`);
  return rows.join("\n");
}

/** One or two text calls over the concerned lines; rewrites by key (known keys only) and renames. */
async function textCalls(run: Run, spec: GameSpec, input: { request: string; earlier: string[] }, lines: TextLine[]): Promise<{ rewrites: Map<string, string>; renames: [string, string][]; calls: number; failed: number; refused: boolean }> {
  const chunks: TextLine[][] = [];
  for (let i = 0; i < lines.length && chunks.length < 2; i += LINES_PER_CALL) chunks.push(lines.slice(i, i + LINES_PER_CALL));
  const offered = new Map(lines.map((l) => [l.key, l]));
  const rewrites = new Map<string, string>();
  const renames: [string, string][] = [];
  let failed = 0;
  let refused = false;
  const names = nameList(spec);
  const system = reviseTextSystem();
  await Promise.all(chunks.map(async (chunk, i) => {
    const label = `revise_text${chunks.length > 1 ? `_${i + 1}` : ""}`;
    try {
      const out = await timed(run, label, () =>
        run.models.json<TextEditOut>({
          role: "mid", label, system,
          user: reviseTextUser({ request: input.request, earlier: input.earlier, names, lines: chunk.map((l) => `${l.key} | ${l.max} | ${l.text.replace(/\s+/g, " ")}`).join("\n") }),
          schema: textEditSchema().json, schemaName: "revise_text", effort: "low", maxTokens: 12000, timeoutMs: run.deadline.callTimeout(TEXT_MS),
        }),
      );
      for (const r of out.rewrites ?? []) {
        const l = offered.get(r.key);
        const t = typeof r.text === "string" ? r.text.trim() : "";
        if (l && t && t !== l.text) rewrites.set(l.key, clip(t, l.max));
      }
      for (const r of out.renames ?? []) if (r.from && r.to) renames.push([r.from, r.to]);
    } catch (err) {
      if (err instanceof RefusalError) refused = true;
      failed++;
      run.log(`[${label}] failed: ${String((err as Error).message).slice(0, 200)}`);
    }
  }));
  return { rewrites, renames, calls: chunks.length, failed, refused };
}

/**
 * Today's plain-text rules and protected names for the touched lines only: they are run on a
 * copy of the game and only the touched lines are taken from it, so no untouched line is ever
 * reworded.
 */
export function settleLines(spec: GameSpec, paths: readonly string[]): GameSpec {
  if (!paths.length) return spec;
  const copy = structuredClone(spec);
  enforcePlainText(copy);
  const clean = renameProtected(parseSpec(copy)).spec;
  const next = structuredClone(spec);
  for (const p of paths) {
    const key = keyForPath(spec, p);
    const there = pathForKey(clean, key);
    const t = there ? getText(clean, there) : undefined;
    if (t !== undefined && t !== getText(next, p)) setText(next, p, t);
  }
  return next;
}

/* -------------------------------------------------------------------- look */

const OR_NONE = <T extends string>(xs: readonly T[]) => [...xs, ""] as (T | "")[];

export const lookEditSchema = () =>
  S.obj({
    treatment: S.en(OR_NONE(available(TREATMENTS))),
    uiTheme: S.en(OR_NONE(available(UI_THEMES))),
    sfxKit: S.en(OR_NONE(available(SFX_KITS))),
    health: S.en(["hearts", "bar", ""]),
    music: S.obj({
      title: S.en(OR_NONE(available(MUSIC_MOODS))),
      explore: S.en(OR_NONE(available(MUSIC_MOODS))),
      combat: S.en(OR_NONE(available(MUSIC_MOODS))),
      boss: S.en(OR_NONE(available(MUSIC_MOODS))),
    }),
    palettes: S.arr(S.obj({ region: S.str("region id"), palette: S.en(PALETTE_IDS) }), "Only regions whose palette changes."),
    looks: S.arr(S.obj({ id: S.str("id of the thing; \"player\" for the hero"), lookTags: S.str("the whole new look tags") }), "Only things whose look changes."),
  });
export type LookPatch = Infer<ReturnType<typeof lookEditSchema>>;

/** Everything in the game that has look tags, by id (the hero is "player"). */
function looksOf(spec: GameSpec): { id: string; name: string; tags: string; set: (t: string) => void }[] {
  const out: { id: string; name: string; tags: string; set: (t: string) => void }[] = [{ id: "player", name: spec.player.name, tags: spec.player.look.tags, set: (t) => (spec.player.look.tags = t) }];
  for (const t of [spec.weapons, spec.enemies, spec.bosses, spec.npcs, spec.items, spec.objects, spec.vehicles ?? [], spec.peds ?? [], spec.blocks ?? [], spec.creatures ?? []] as { id: string; name?: string; look?: { tags: string } }[][]) {
    for (const x of t) if (x.look && x.look.tags !== undefined) out.push({ id: x.id, name: x.name ?? x.id, tags: x.look.tags, set: (v) => (x.look!.tags = v) });
  }
  return out;
}

/** Apply a look patch on a copy: vocabulary ids only, palettes of regions that exist, look tags of things that exist. */
export function applyLookPatch(spec: GameSpec, p: Partial<LookPatch>): { spec: GameSpec; changed: string[] } {
  const next = structuredClone(spec);
  const changed: string[] = [];
  const pick = <T extends string>(v: unknown, ok: readonly T[]): T | undefined => (typeof v === "string" && (ok as readonly string[]).includes(v) ? (v as T) : undefined);
  const look = next.look;
  const t = pick(p.treatment, available(TREATMENTS));
  if (t && t !== look.treatment) (look.treatment = t), changed.push("look.treatment");
  const u = pick(p.uiTheme, available(UI_THEMES));
  if (u && u !== look.uiTheme) (look.uiTheme = u), changed.push("look.uiTheme");
  const k = pick(p.sfxKit, available(SFX_KITS));
  if (k && k !== look.sfxKit) (look.sfxKit = k), changed.push("look.sfxKit");
  const h = pick(p.health, ["hearts", "bar"] as const);
  if (h && h !== look.health) (look.health = h), changed.push("look.health");
  for (const m of ["title", "explore", "combat", "boss"] as const) {
    const v = pick(p.music?.[m], available(MUSIC_MOODS));
    if (v && v !== look.music[m]) (look.music[m] = v), changed.push(`look.music.${m}`);
  }
  for (const x of p.palettes ?? []) {
    const r = next.regions.find((y) => y.id === x.region);
    const pal = pick(x.palette, PALETTE_IDS);
    if (r && pal && pal !== r.palette) (r.palette = pal), changed.push(`regions{${r.id}}.palette`);
  }
  const things = looksOf(next);
  for (const x of p.looks ?? []) {
    const th = things.find((y) => y.id === x.id);
    const tags = typeof x.lookTags === "string" ? clip(x.lookTags.replace(/\s+/g, " ").trim(), 150) : "";
    if (th && tags && tags !== th.tags) th.set(tags), changed.push(`${th.id}.look`);
  }
  return { spec: next, changed };
}

async function lookCall(run: Run, spec: GameSpec, input: { request: string; earlier: string[] }): Promise<{ patch: Partial<LookPatch> | null; refused: boolean }> {
  const current = JSON.stringify({
    treatment: spec.look.treatment, uiTheme: spec.look.uiTheme, sfxKit: spec.look.sfxKit, health: spec.look.health, music: spec.look.music,
    regions: spec.regions.map((r) => ({ id: r.id, name: r.name, biome: r.biome, palette: r.palette })),
    looks: looksOf(spec).filter((x) => !(spec.peds ?? []).some((p) => p.id === x.id)).map((x) => ({ id: x.id, name: x.name, lookTags: x.tags })),
  });
  const palettes = PALETTES.map((p) => `- ${p.id}: ${p.desc}`).join("\n");
  try {
    const patch = await timed(run, "revise_look", () =>
      run.models.json<LookPatch>({
        role: "mid", label: "revise_look", system: reviseLookSystem(palettes), user: reviseLookUser({ request: input.request, earlier: input.earlier, current }),
        schema: lookEditSchema().json, schemaName: "revise_look", effort: "low", maxTokens: 6000, timeoutMs: run.deadline.callTimeout(TEXT_MS),
      }),
    );
    return { patch, refused: false };
  } catch (err) {
    run.log(`[revise_look] failed: ${String((err as Error).message).slice(0, 200)}`);
    return { patch: null, refused: err instanceof RefusalError };
  }
}

/* ------------------------------------------------------------------- proof */

const issueKey = (i: { code: string; path: string }) => `${i.code}|${i.path}`;

export interface DirectProof {
  /** The verification report of the version that ships (a full one when balance changed, else static). */
  report: VerifyReport;
  /** The balance that ships. */
  balance: Record<string, number>;
  bias: BossBias;
  /** Lines of the confirming playtests, for the debug record. */
  confirm: string[];
  /** The accepted judgement of each boss whose bias moved, for the game's own players. */
  checks?: Record<string, BossCheck>;
  /** Bosses the edit did not ask about whose numbers changed all the same, because the stored ones no longer pass. */
  retuned?: string[];
  /** Why it is not proved, in plain words, when it is not. */
  failed?: string;
}

/** A boss's two multipliers in a balance record (absent means 1). */
const pairOf = (bal: Record<string, number>, id: string) => ({ hp: bal[`${id}.hp`] ?? 1, damage: bal[`${id}.damage`] ?? 1 });

/**
 * The numbers of every boss the edit did not touch stay the stored ones (J's live finding: an
 * edit of the enemies' speed re-balanced a boss nobody asked about, because verification ran
 * again and auto-balance wrote fresh numbers for all of them). `fresh` is what verification
 * just found for the revised game; a boss whose stored numbers differ gets them back when the
 * fight still passes with them for the game's players (the judged fight), or, where that fight
 * cannot be measured (an open world), when one confirming playtest of the whole game is won
 * with them. A boss that does not pass keeps the fresh numbers and is named in `retuned`, so
 * the creator reads about every re-tune.
 */
async function keepStoredBosses(
  run: Run, after: GameSpec, stored: Record<string, number>, fresh: Record<string, number>,
  o: { check: CheckBossFight; confirm: typeof confirmBalance; lines: string[]; played: (bal: Record<string, number>) => Record<string, number>; judgedLater: readonly string[] },
): Promise<{ balance: Record<string, number>; retuned: string[] }> {
  const differ = after.bosses.map((b) => b.id).filter((id) => JSON.stringify(pairOf(stored, id)) !== JSON.stringify(pairOf(fresh, id)));
  if (!differ.length) return { balance: fresh, retuned: [] };
  const put = (bal: Record<string, number>, id: string, from: Record<string, number>) => {
    for (const k of [`${id}.hp`, `${id}.damage`]) {
      if (from[k] === undefined) delete bal[k];
      else bal[k] = from[k]!;
    }
  };
  const mixed = { ...fresh };
  for (const id of differ) put(mixed, id, stored);
  const retuned: string[] = [];
  const unmeasured: string[] = [];
  for (const id of differ) {
    // A boss the edit biases is judged with its stored numbers and the new bias by the caller: not twice.
    if (o.judgedLater.includes(id)) continue;
    const c = await timed(run, "verify_human", async () => o.check(after, id, o.played(mixed)));
    if (!c.measured || !c.result) unmeasured.push(id);
    else if (!c.pass) {
      put(mixed, id, fresh);
      retuned.push(id);
    }
    o.lines.push(`${id} stored ${JSON.stringify(pairOf(stored, id))} against fresh ${JSON.stringify(pairOf(fresh, id))}: ${c.measured && c.result ? `${c.result.verdict}, ${c.pass ? "kept" : "re-tuned"}` : "not measured"}`);
  }
  if (unmeasured.length) {
    const room = run.deadline.has(budgetOf(run).fullVerifyMs);
    const c = room ? await timed(run, "verify_confirm", () => o.confirm(after, o.played(mixed))) : { won: false, note: "no time left for the playtest" };
    o.lines.push(`stored numbers of ${unmeasured.join(", ")}: ${c.won ? "won, kept" : `not won (${c.note}), re-tuned`}`);
    if (!c.won) for (const id of unmeasured) {
      put(mixed, id, fresh);
      retuned.push(id);
    }
  }
  return { balance: mixed, retuned };
}

/** The stored multipliers as verification wrote them: no `bias.*` keys, and each carried boss bias divided out. */
function withoutBias(balance: Record<string, number>, carried: BossBias): Record<string, number> {
  const stored = Object.fromEntries(Object.entries(balance).filter(([k]) => !k.startsWith("bias.")));
  for (const [id, f] of Object.entries(carried)) {
    for (const part of ["hp", "damage"] as const) {
      if (f[part] === 1) continue;
      const v = Math.round(((stored[`${id}.${part}`] ?? 1) / f[part]) * 1000) / 1000;
      if (Math.abs(v - 1) < 0.002) delete stored[`${id}.${part}`];
      else stored[`${id}.${part}`] = v;
    }
  }
  return stored;
}

/**
 * Prove a directly edited game: nothing newly blocking in the static checks, then the
 * confirming playtest with the multipliers that ship (an open world's story missions and finale,
 * in either direction). A balance change gets verification's fresh numbers first (auto-balance,
 * and the human report where verification writes one), then the bias: each boss whose bias moved
 * is judged for the game's own players (confirm.ts checkBossFight and fits) and backed off a step
 * at a time while it does not fit. A bias backed off to nothing is no change: not proved.
 */
export async function proveDirect(
  run: Run, before: GameSpec, after: GameSpec,
  o: { balance: Record<string, number>; bias: BossBias; carried: BossBias; balanced: boolean; allBosses?: boolean; ops?: readonly BalanceOp[]; confirm?: typeof confirmBalance; check?: CheckBossFight },
): Promise<DirectProof> {
  const confirm = o.confirm ?? confirmBalance;
  const check = o.check ?? checkBossFight;
  const [was, now] = await Promise.all([
    timed(run, "verify_static_before", () => runVerify(before, { staticOnly: true })),
    timed(run, "verify_static", () => runVerify(after, { staticOnly: true })),
  ]);
  const had = new Set(blocking(was.report).map(issueKey));
  // A condition the published open world already had that the newer checks report (KNOWN_IN_STORED, stream K) is
  // carried as known into its full verification, the edited game's and the stored game's: a warning there, so the
  // playtests run and decide, as the republish action verifies a stored game (rebalance.ts reverify). The keys are
  // the stored game's own; a direct edit keeps every id and path, so they name the same things in the edited game.
  const known = before.open ? blocking(was.report).filter((i) => KNOWN_IN_STORED.has(i.code)).map(issueKey) : [];
  const fullOpts = known.length ? { known } : {};
  const fresh = blocking(now.report).filter((i) => !had.has(issueKey(i)));
  if (fresh.length) {
    run.log(`[revise] new blocking issues: ${fresh.slice(0, 3).map((i) => `${i.code} ${i.path}`).join(" | ")}`);
    return { report: now.report, balance: o.balance, bias: o.bias, confirm: [], failed: "The new version broke a rule that keeps games playable" };
  }
  let report = now.report;
  let base = o.balance;
  /** Verification just played the revised game in full with the numbers in `base`. */
  let verified = false;
  if (o.balanced) {
    await run.progress("verify", "running", 60, { note: "Playtesting the new difficulty" });
    // Verified as a build is (stages/verify-options.ts): the human stage's clock from the job's deadline, the host's
    // off switch and the play calibration (code review 5, e13 and h11).
    // with the stored game\'s own known conditions (stream K), so its playtests run.
    // Unless the request asked for harder, the published multipliers are where the tuning starts (verify's `keep`,
    // stream G): a key is kept while the game still passes with it and only what fails is tuned. Tuned afresh from 1,
    // a boss the build had eased so the story could be finished (Sting Operation's Hornet Queen, health x0.4) came
    // back at full health once the edit weakened her attacks, because the bot no longer lost to her, and the stage
    // then ran out of time: the easier boss made a game that "could not reach the end" (GitHub #271).
    const keepStored = !(o.ops ?? []).some((x) => x.direction === "harder") && !after.open;
    const keepOpts = keepStored ? { ...fullOpts, keep: { balance: withoutBias(o.balance, o.carried), touched: [] } } : fullOpts;
    const full = await timed(run, "verify_full", async () => runVerify(after, await fullVerifyOptions(run, keepOpts)));
    report = full.report;
    base = full.report.balance ?? {};
    const hard = blocking(full.report).find((i) => i.code.startsWith("human."));
    if (hard) return { report, balance: base, bias: o.bias, confirm: [], failed: TOO_HARD };
    // Verification played the revised game in full: what it found blocking that the published game did not have
    // stops the edit; what the published game had before (found by verifying it the same way, only when needed) is
    // not the edit's doing and never costs the creator one.
    const found = blocking(full.report).filter((i) => !had.has(issueKey(i)));
    if (found.length) {
      const wasFull = await timed(run, "verify_full_before", async () => runVerify(before, await fullVerifyOptions(run, keepOpts)));
      const hadFull = new Set(blocking(wasFull.report).map(issueKey));
      const mine = found.filter((i) => !hadFull.has(issueKey(i)));
      if (mine.length) {
        run.log(`[revise] new blocking issues after the difficulty change: ${mine.slice(0, 3).map((i) => `${i.code} ${i.path}`).join(" | ")}`);
        return { report, balance: base, bias: o.bias, confirm: [], failed: "it could not reach the end" };
      }
    }
    verified = true;
  }
  const lines: string[] = [];
  let retuned: string[] = [];
  // The whole game made easier or harder is every boss's business; any other edit leaves the bosses' stored numbers be.
  if (verified && !o.allBosses) {
    // The stored record carries each earlier boss bias multiplied in: take it out to compare like with like, and
    // judge the stored numbers the way they are played, with that bias on.
    const stored = withoutBias(o.balance, o.carried);
    const k = await keepStoredBosses(run, after, stored, base, { check, confirm, lines, played: (bal) => (Object.keys(o.carried).length ? biasBalance(bal, o.carried) : bal),
      judgedLater: Object.keys({ ...o.bias, ...o.carried }).filter((id) => JSON.stringify(o.bias[id]) !== JSON.stringify(o.carried[id])),
    });
    base = k.balance;
    retuned = k.retuned;
  }
  // Verification measured the fights again: unless the request asked for harder, no number ships above the published
  // one (never-harder.ts). A boss whose fresh numbers were held back was not re-tuned after all.
  if (verified) {
    const held = holdPublished(base, o.balance, after, o.ops ?? []);
    base = held.balance;
    if (held.kept.length) lines.push(`kept as published, not raised by the new measurement: ${held.kept.join(", ")}`);
    retuned = retuned.filter((id) => !held.kept.some((k) => k.startsWith(`${id}.`)));
  }
  let b = o.bias;
  const moved = (x: BossBias) => Object.keys({ ...x, ...o.carried }).filter((id) => JSON.stringify(x[id]) !== JSON.stringify(o.carried[id]));
  const asked = moved(b);
  const harder = asked.some((id) => (b[id]?.hp ?? 1) * (b[id]?.damage ?? 1) > (o.carried[id]?.hp ?? 1) * (o.carried[id]?.damage ?? 1));
  for (let tries = 0; tries < 6; tries++) {
    // Each try is a judged fight and a whole confirming playtest (every story mission of an open world): never
    // start one the job's deadline has no room for (code review 5, finding 5).
    if (tries > 0 && !run.deadline.has(budgetOf(run).fullVerifyMs)) return { report, balance: base, bias: b, confirm: lines, failed: OUT_OF_TIME_REASON };
    // Verification ran again: the bias goes on its fresh numbers. Otherwise the balance that shipped already carries it.
    const candidate = o.balanced && Object.keys(b).length ? biasBalance(base, b) : base;
    await run.progress("verify", "running", 80, { note: "Playtesting the new version" });
    // Each boss whose bias moved, for the game's own players.
    const unfit: string[] = [];
    const checks: Record<string, BossCheck> = {};
    for (const id of moved(b)) {
      const f = b[id] ?? { hp: 1, damage: 1 };
      const c0 = o.carried[id] ?? { hp: 1, damage: 1 };
      const dir = f.hp * f.damage < c0.hp * c0.damage ? "easier" : "harder";
      const c = await timed(run, "verify_human", async () => check(after, id, candidate));
      lines.push(`${id} ${JSON.stringify(f)}: ${c.measured ? `${c.result!.verdict} (${c.result!.tries} tries, ${Math.round(c.result!.seconds)}s, ${c.profile})` : "not measured"}`);
      if (!fits(c, dir)) unfit.push(id);
      else checks[id] = c;
    }
    if (!unfit.length) {
      // With no boss bias on top, the numbers that ship are the ones verification just played the whole game with
      // (auto-balance, the human stage), except a boss that kept its stored numbers, whose fight was judged with
      // them above: that is the proof, and playing it once more with the mid-skill bot alone would only add that
      // bot's own bad luck.
      if (verified && !moved(b).length) {
        lines.push("verified in full; no boss bias on top");
        return { report, balance: candidate, bias: b, confirm: lines, checks, ...(retuned.length ? { retuned } : {}) };
      }
      // An edit that changed only what is shown (text, names, looks) changed nothing a playthrough depends on: the
      // published version's own playtests are the proof, with the static checks above on the new text. Playing it
      // once more on one seed would only put the edit at the mercy of the bot's luck in a fight the edit never touched.
      if (!o.balanced && !moved(b).length && playsTheSame(before, after)) {
        lines.push("plays the same as the published version: its playtests stand");
        report.issues.push({ code: "revision.same_play", severity: "info", path: "", message: "only text and looks changed; the published version's playtests stand" });
        return { report, balance: candidate, bias: b, confirm: lines, checks, ...(retuned.length ? { retuned } : {}) };
      }
      const c = await timed(run, "verify_confirm", () => confirm(after, candidate));
      lines.push(`${JSON.stringify(b)}: ${c.won ? "won" : "not won"} (${c.note})`);
      if (c.won) {
        report.issues.push({ code: "revision.confirm", severity: "info", path: "", message: `confirming playtest: ${c.note}` });
        return { report, balance: candidate, bias: b, confirm: lines, checks, ...(retuned.length ? { retuned } : {}) };
      }
      // The whole game could not be finished: every moved boss backs off.
      unfit.push(...moved(b));
    }
    const next = backOffBias(b, o.carried, unfit);
    if (JSON.stringify(next) === JSON.stringify(b)) return { report, balance: candidate, bias: b, confirm: lines, failed: "it could not reach the end" };
    b = next;
    // Backed off all the way: what the creator asked for cannot be had for this game's players.
    if (asked.length && !moved(b).length) return { report, balance: base, bias: b, confirm: lines, failed: harder ? TOO_HARD : NO_FIT };
  }
  return { report, balance: base, bias: b, confirm: lines, failed: "it could not reach the end" };
}

/** proveDirect's `failed` when the job's deadline left no room for another try; the caller says OUT_OF_TIME. */
export const OUT_OF_TIME_REASON = "out of time";
export const OUT_OF_TIME = "We ran out of time checking the new difficulty, so we did not make the change. Your game is unchanged. Please try again.";

/** The plain reason when no easier step of a boss fits the game's players either. */
export const NO_FIT = "We could not make that fight fit the difficulty this game was made for.";

/** The plain reason when no step of a boss bias fits the game's players. */
export const TOO_HARD = "That would make the fight too hard for the difficulty this game was made for. Ask to change the game's difficulty instead.";

/* -------------------------------------------------------------------- run */

export interface DirectResult {
  outcome: "edited" | "refused" | "unchanged" | "unproven";
  /** With "refused": the edited game broke a content limit (the model did not refuse the request). */
  limits?: boolean;
  spec: GameSpec;
  balance: Record<string, number>;
  bias: BossBias;
  /** The bias the game had before (for the change list). */
  carried: BossBias;
  report?: VerifyReport;
  reason?: string;
  editCalls: number;
  failed: number;
  /** Text keys rewritten and names renamed, for the debug record. */
  rewritten: string[];
  renamed: [string, string][];
  look: string[];
  confirm: string[];
  checks?: Record<string, BossCheck>;
  /** Bosses nobody asked about that verification re-tuned because their stored numbers no longer pass. */
  retuned?: string[];
}

/**
 * Edit the spec directly for a balance, text or look request (and their combinations).
 * `prove` false skips the proof (tests of the edit alone); `review` is the content review of a mature game.
 */
export async function reviseDirect(
  run: Run, input: RevisionInput, tri: Triage, o: { confirm?: typeof confirmBalance; check?: CheckBossFight; prove?: boolean; stored?: GameSpec; review?: (spec: GameSpec) => Promise<GameSpec>; limits?: (spec: GameSpec) => boolean } = {},
): Promise<DirectResult> {
  const before = input.bundle.spec;
  const earlier = input.earlier ?? [];
  const carried = carriedBias(input.bundle.balance, before);
  let spec = before;
  let bias = carried;
  let editCalls = 0;
  let failed = 0;
  const touched = new Set<string>();
  const res = (x: Omit<DirectResult, "spec" | "balance" | "bias" | "carried" | "editCalls" | "failed" | "rewritten" | "renamed" | "look" | "confirm"> & Partial<DirectResult>): DirectResult => ({
    spec, balance: input.bundle.balance, bias, carried, editCalls, failed, rewritten: [], renamed: [], look: [], confirm: [], ...x,
  });

  /* balance */
  if (tri.balance.length) {
    spec = applyBalanceOps(spec, tri.balance).spec;
    // The whole game one step easier or harder is its difficulty setting, proved by verifying again; bosses get a bias only when named.
    bias = combineBias(carried, biasFor(before, tri.balance.filter((op) => op.target !== "game")));
  }

  /* text */
  let renamed: [string, string][] = [];
  const rewritten: string[] = [];
  if (tri.areas.includes("text") || tri.renameOnly) {
    if (tri.renames.length) {
      const r = applyRenames(spec, tri.renames);
      spec = r.spec;
      renamed = r.applied;
      r.paths.forEach((p) => touched.add(p));
    }
    // A pure rename needs no model call; renames the words did not resolve fall back to the call.
    if (!tri.renameOnly || !renamed.length) {
      await run.progress("fill", "running", 15, { note: "Rewriting the parts you asked about" });
      const lines = concernedLines(spec, input.prompt, tri.concerns);
      const t = await textCalls(run, spec, { request: input.prompt, earlier }, lines);
      editCalls += t.calls;
      failed += t.failed;
      if (t.refused) return res({ outcome: "refused" });
      if (t.failed) return res({ outcome: "unproven", reason: COULD_NOT_FINISH });
      const next = structuredClone(spec);
      for (const [key, text] of t.rewrites) {
        const p = pathForKey(next, key);
        if (p && setText(next, p, text)) touched.add(p), rewritten.push(key);
      }
      spec = next;
      if (t.renames.length) {
        const r = applyRenames(spec, t.renames.filter(([f]) => !renamed.some(([g]) => bare(g) === bare(f))));
        spec = r.spec;
        renamed = [...renamed, ...r.applied];
        r.paths.forEach((p) => touched.add(p));
      }
    }
    spec = settleLines(spec, [...touched]);
  }

  /* look */
  let look: string[] = [];
  if (tri.areas.includes("look")) {
    const l = await lookCall(run, spec, { request: input.prompt, earlier });
    editCalls++;
    if (l.refused) return res({ outcome: "refused" });
    if (!l.patch) return res({ outcome: "unproven", reason: COULD_NOT_FINISH, failed: failed + 1 });
    const a = applyLookPatch(spec, l.patch);
    spec = a.spec;
    look = a.changed;
  }

  const biasChanged = JSON.stringify(bias) !== JSON.stringify(carried);
  if (JSON.stringify(spec) === JSON.stringify(before) && !biasChanged) return res({ outcome: "unchanged", rewritten, renamed, look });
  spec = parseSpec(spec);
  // The content review of a mature game (run.ts passes it), as for every version.
  if (o.review) spec = await o.review(spec);
  // A rewrite that breaks one of the four limits ends here, before any playtest is paid for and
  // whatever the playtest would have said: the answer is "refused", not "could not be proved".
  if (o.limits?.(spec)) return res({ outcome: "refused", limits: true, rewritten, renamed, look });
  if (o.prove === false) return res({ outcome: "edited", rewritten, renamed, look });

  const proof = await proveDirect(run, o.stored ?? before, spec, { balance: input.bundle.balance, bias, carried, balanced: tri.balance.length > 0, allBosses: tri.balance.some((op) => op.target === "game" && op.aspect !== "speed"), ops: tri.balance, ...(o.confirm ? { confirm: o.confirm } : {}), ...(o.check ? { check: o.check } : {}) });
  if (proof.failed) {
    const reason = proof.failed === OUT_OF_TIME_REASON ? OUT_OF_TIME : proof.failed === TOO_HARD || proof.failed === NO_FIT ? `${proof.failed} Your game is unchanged.` : `The new version could not be finished by our playtest: ${proof.failed}. Your game is unchanged.`;
    return res({ outcome: "unproven", report: proof.report, reason, rewritten, renamed, look, confirm: proof.confirm });
  }
  return res({ outcome: "edited", report: proof.report, balance: proof.balance, bias: proof.bias, rewritten, renamed, look, confirm: proof.confirm, ...(proof.checks ? { checks: proof.checks } : {}), ...(proof.retuned ? { retuned: proof.retuned } : {}) });
}

/** The plain reason of a revision whose rewriting did not finish (a model call failed after its retry). */
export const COULD_NOT_FINISH = "We could not finish rewriting the game this time. Your game is unchanged. Please try again.";
