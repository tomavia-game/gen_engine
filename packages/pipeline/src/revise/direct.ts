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

const DIRECT = new Set(["balance", "text", "look"]);

export const isDirect = (t: Pick<Triage, "areas" | "renameOnly">): boolean => t.renameOnly || (t.areas.length > 0 && t.areas.every((a) => DIRECT.has(a)));

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (n: string) => n.trim().replace(/^the\s+/i, "").toLowerCase();
const NAME_PATH = /(^meta\.title$|\.name$|^quests\[\d+\]\.title$)/;
const LOOK_PATH = /\.tags$|look\.tags$/;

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
      if (setText(next, t.path, to)) paths.add(t.path);
    }
  }
  if (!applied.length) return { spec, paths: [], applied };
  const res = applied.map(([o, n]) => [new RegExp(`(?<![\\w'])${esc(o.trim())}(?![\\w'])`, "g"), n] as const);
  const bareRes = applied.filter(([o]) => /^the\s/i.test(o.trim())).map(([o, n]) => [new RegExp(`(?<![\\w'])${esc(o.trim().replace(/^the\s+/i, ""))}(?![\\w'])`, "g"), n.replace(/^the\s+/i, "")] as const);
  for (const t of collectText(next)) {
    if (paths.has(t.path) || LOOK_PATH.test(t.path) || !t.text) continue;
    const out = [...res, ...bareRes].reduce((s, [re, n]) => s.replace(re, n), t.text);
    if (out !== t.text && setText(next, t.path, out)) paths.add(t.path);
  }
  return { spec: next, paths: [...paths], applied };
}

export interface TextLine {
  key: string;
  path: string;
  text: string;
  max: number;
}

const NEVER = /(\.name$|\.tags$|^brief\.|^meta\.(title|tone)$|\.bible\.|\.role$)/;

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

export function textLines(spec: GameSpec): TextLine[] {
  return collectText(spec)
    .filter((t) => !NEVER.test(t.path) && t.text.trim())
    .map((t) => ({ key: keyForPath(spec, t.path), path: t.path, text: t.text, max: t.max }));
}

export function concernedLines(spec: GameSpec, request: string, concerns: readonly string[]): TextLine[] {
  const all = textLines(spec);
  const ids = new Set(concerns);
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

const LINES_PER_CALL = 140;
const TEXT_MS = 60_000;

function nameList(spec: GameSpec): string {
  const rows: string[] = [`player: ${spec.player.name}`];
  for (const [k, t] of [["npc", spec.npcs], ["boss", spec.bosses], ["enemy", spec.enemies], ["item", spec.items], ["weapon", spec.weapons], ["region", spec.regions], ["vehicle", spec.vehicles ?? []], ["faction", spec.factions ?? []], ["animal", spec.creatures ?? []]] as const) {
    for (const x of t as { id: string; name: string; role?: string }[]) rows.push(`${x.id} (${k}${x.role ? `, ${x.role}` : ""}): ${x.name}`);
  }
  for (const q of spec.quests) rows.push(`${q.id} (${q.mission ? "mission" : "quest"}): ${q.title}`);
  return rows.join("\n");
}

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

function looksOf(spec: GameSpec): { id: string; name: string; tags: string; set: (t: string) => void }[] {
  const out: { id: string; name: string; tags: string; set: (t: string) => void }[] = [{ id: "player", name: spec.player.name, tags: spec.player.look.tags, set: (t) => (spec.player.look.tags = t) }];
  for (const t of [spec.weapons, spec.enemies, spec.bosses, spec.npcs, spec.items, spec.objects, spec.vehicles ?? [], spec.peds ?? [], spec.blocks ?? [], spec.creatures ?? []] as { id: string; name?: string; look?: { tags: string } }[][]) {
    for (const x of t) if (x.look && x.look.tags !== undefined) out.push({ id: x.id, name: x.name ?? x.id, tags: x.look.tags, set: (v) => (x.look!.tags = v) });
  }
  return out;
}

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

const issueKey = (i: { code: string; path: string }) => `${i.code}|${i.path}`;

export interface DirectProof {
  report: VerifyReport;
  balance: Record<string, number>;
  bias: BossBias;
  confirm: string[];
  checks?: Record<string, BossCheck>;
  retuned?: string[];
  failed?: string;
}

const pairOf = (bal: Record<string, number>, id: string) => ({ hp: bal[`${id}.hp`] ?? 1, damage: bal[`${id}.damage`] ?? 1 });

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
  const known = before.open ? blocking(was.report).filter((i) => KNOWN_IN_STORED.has(i.code)).map(issueKey) : [];
  const fullOpts = known.length ? { known } : {};
  const fresh = blocking(now.report).filter((i) => !had.has(issueKey(i)));
  if (fresh.length) {
    run.log(`[revise] new blocking issues: ${fresh.slice(0, 3).map((i) => `${i.code} ${i.path}`).join(" | ")}`);
    return { report: now.report, balance: o.balance, bias: o.bias, confirm: [], failed: "The new version broke a rule that keeps games playable" };
  }
  let report = now.report;
  let base = o.balance;
  let verified = false;
  if (o.balanced) {
    await run.progress("verify", "running", 60, { note: "Playtesting the new difficulty" });
    const keepStored = !(o.ops ?? []).some((x) => x.direction === "harder") && !after.open;
    const keepOpts = keepStored ? { ...fullOpts, keep: { balance: withoutBias(o.balance, o.carried), touched: [] } } : fullOpts;
    const full = await timed(run, "verify_full", async () => runVerify(after, await fullVerifyOptions(run, keepOpts)));
    report = full.report;
    base = full.report.balance ?? {};
    const hard = blocking(full.report).find((i) => i.code.startsWith("human."));
    if (hard) return { report, balance: base, bias: o.bias, confirm: [], failed: TOO_HARD };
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
  if (verified && !o.allBosses) {
    const stored = withoutBias(o.balance, o.carried);
    const k = await keepStoredBosses(run, after, stored, base, { check, confirm, lines, played: (bal) => (Object.keys(o.carried).length ? biasBalance(bal, o.carried) : bal),
      judgedLater: Object.keys({ ...o.bias, ...o.carried }).filter((id) => JSON.stringify(o.bias[id]) !== JSON.stringify(o.carried[id])),
    });
    base = k.balance;
    retuned = k.retuned;
  }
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
    if (tries > 0 && !run.deadline.has(budgetOf(run).fullVerifyMs)) return { report, balance: base, bias: b, confirm: lines, failed: OUT_OF_TIME_REASON };
    const candidate = o.balanced && Object.keys(b).length ? biasBalance(base, b) : base;
    await run.progress("verify", "running", 80, { note: "Playtesting the new version" });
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
      if (verified && !moved(b).length) {
        lines.push("verified in full; no boss bias on top");
        return { report, balance: candidate, bias: b, confirm: lines, checks, ...(retuned.length ? { retuned } : {}) };
      }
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
      unfit.push(...moved(b));
    }
    const next = backOffBias(b, o.carried, unfit);
    if (JSON.stringify(next) === JSON.stringify(b)) return { report, balance: candidate, bias: b, confirm: lines, failed: "it could not reach the end" };
    b = next;
    if (asked.length && !moved(b).length) return { report, balance: base, bias: b, confirm: lines, failed: harder ? TOO_HARD : NO_FIT };
  }
  return { report, balance: base, bias: b, confirm: lines, failed: "it could not reach the end" };
}

export const OUT_OF_TIME_REASON = "out of time";
export const OUT_OF_TIME = "We ran out of time checking the new difficulty, so we did not make the change. Your game is unchanged. Please try again.";

export const NO_FIT = "We could not make that fight fit the difficulty this game was made for.";

export const TOO_HARD = "That would make the fight too hard for the difficulty this game was made for. Ask to change the game's difficulty instead.";

export interface DirectResult {
  outcome: "edited" | "refused" | "unchanged" | "unproven";
  limits?: boolean;
  spec: GameSpec;
  balance: Record<string, number>;
  bias: BossBias;
  carried: BossBias;
  report?: VerifyReport;
  reason?: string;
  editCalls: number;
  failed: number;
  rewritten: string[];
  renamed: [string, string][];
  look: string[];
  confirm: string[];
  checks?: Record<string, BossCheck>;
  retuned?: string[];
}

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

  if (tri.balance.length) {
    spec = applyBalanceOps(spec, tri.balance).spec;
    bias = combineBias(carried, biasFor(before, tri.balance.filter((op) => op.target !== "game")));
  }

  let renamed: [string, string][] = [];
  const rewritten: string[] = [];
  if (tri.areas.includes("text") || tri.renameOnly) {
    if (tri.renames.length) {
      const r = applyRenames(spec, tri.renames);
      spec = r.spec;
      renamed = r.applied;
      r.paths.forEach((p) => touched.add(p));
    }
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
  if (o.review) spec = await o.review(spec);
  if (o.limits?.(spec)) return res({ outcome: "refused", limits: true, rewritten, renamed, look });
  if (o.prove === false) return res({ outcome: "edited", rewritten, renamed, look });

  const proof = await proveDirect(run, o.stored ?? before, spec, { balance: input.bundle.balance, bias, carried, balanced: tri.balance.length > 0, allBosses: tri.balance.some((op) => op.target === "game" && op.aspect !== "speed"), ops: tri.balance, ...(o.confirm ? { confirm: o.confirm } : {}), ...(o.check ? { check: o.check } : {}) });
  if (proof.failed) {
    const reason = proof.failed === OUT_OF_TIME_REASON ? OUT_OF_TIME : proof.failed === TOO_HARD || proof.failed === NO_FIT ? `${proof.failed} Your game is unchanged.` : `The new version could not be finished by our playtest: ${proof.failed}. Your game is unchanged.`;
    return res({ outcome: "unproven", report: proof.report, reason, rewritten, renamed, look, confirm: proof.confirm });
  }
  return res({ outcome: "edited", report: proof.report, balance: proof.balance, bias: proof.bias, rewritten, renamed, look, confirm: proof.confirm, ...(proof.checks ? { checks: proof.checks } : {}), ...(proof.retuned ? { retuned: proof.retuned } : {}) });
}

export const COULD_NOT_FINISH = "We could not finish rewriting the game this time. Your game is unchanged. Please try again.";
