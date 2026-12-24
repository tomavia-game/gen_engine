import type { GameSpec, RevisionOutput, VerifyReport } from "@gen/spec";
import { collectText, mechanicMessage, mechanicPromiseHits, type MechanicHit } from "@gen/verify";
import { runVerify } from "../adapters/verify";
import { clip } from "../util/text";
import { setText } from "../text/keys";
import { MECHANIC_KINDS, repairMechanicPromises, shippedWorld } from "../text/mechanics";
import { fallback } from "../text/stale";
import { diffById } from "./confine";

const keysOf = (path: string) => path.match(/[^.[\]]+/g) ?? [];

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

export interface Untruth {
  hit: MechanicHit;
  reason: string;
}

export function untruthReason(h: MechanicHit): string {
  return `Your change would make the game say something it does not do: ${mechanicMessage(h).message} Nothing was changed.`;
}

export function newUntruths(stored: GameSpec, edited: GameSpec, wrote: GameSpec = edited): Untruth[] {
  const had = new Set(mechanicPromiseHits(stored).filter((h) => h.certain).map((h) => `${h.kind}\u0000${h.path}`));
  const touched = (path: string) => textAt(stored, path) !== textAt(wrote, path);
  const found: Untruth[] = mechanicPromiseHits(edited)
    .filter((h) => h.certain && (touched(h.path) || !had.has(`${h.kind}\u0000${h.path}`)))
    .map((hit) => ({ hit, reason: untruthReason(hit) }));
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

function cannotBeLost(spec: GameSpec): boolean {
  return !spec.open && spec.lose.death === "respawn" && !spec.lose.timeLimit && !spec.rules.some((r) => r.do.some((a) => a.do === "lose"));
}

const LOSE_PROMISE = /\byou(?:'ll| will)? lose(?=\s+(?:if|when|once|unless|the (?:game|night|run|day|battle))\b|\s*[.!,])|\b(?:game|night|run|battle|day|all) is lost\b|\bgame over\b/i;

export interface Carried {
  spec: GameSpec;
  lines: string[];
  block?: string;
}

function waveCount(spec: GameSpec): number | undefined {
  if (spec.open) return undefined;
  const counts = new Set(spec.regions.filter((r) => r.waves).map((r) => r.waves!.count));
  return counts.size === 1 ? [...counts][0] : undefined;
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const firstLine = (r: GameSpec["rules"][number]) => r.do.find((a) => (a.do === "banner" || a.do === "toast") && a.text)?.text ?? "";

export type StaticVerify = (spec: GameSpec) => Promise<{ spec: GameSpec; report: VerifyReport }>;

export async function carryCounts(stored: GameSpec, edited: GameSpec, verify: StaticVerify = (s) => runVerify(s, { staticOnly: true })): Promise<Carried> {
  const was = waveCount(stored);
  const now = waveCount(edited);
  if (now === undefined) return { spec: edited, lines: [] };
  const changed = was !== undefined && was !== now;
  const spec = clone(edited);
  const lines: string[] = [];

  if (changed) {
    for (const r of spec.rules) {
      const old = stored.rules.find((x) => x.id === r.id);
      if (r.on !== "wave_cleared" || r.n !== was || !old || old.on !== "wave_cleared" || old.n !== was) continue;
      r.n = now;
      const said = firstLine(r);
      lines.push(clip(`What happened after wave ${was}, the old last wave, now happens after wave ${now}${said ? ` ("${said.replace(/[.!]+$/, "")}")` : ""}.`, 200));
    }
    const dead = spec.rules.find((r) => r.on === "wave_cleared" && r.n > now);
    if (dead) {
      const said = firstLine(dead);
      return { spec: edited, lines: [], block: `The game would still do something after wave ${dead.n}${said ? ` ("${said.replace(/[.!]+$/, "")}")` : ""}, but it would have only ${now} waves. Nothing was changed.` };
    }

    const after = () => new RegExp(`\\bafter wave ${was}\\b`, "gi");
    for (const r of collectStrings(spec)) {
      if (textAt(stored, r) !== textAt(spec, r)) continue;
      const t = textAt(spec, r)!;
      if (!after().test(t)) continue;
      setTextAt(spec, r, t.replace(after(), (m) => m.replace(String(was), String(now))));
      lines.push(`Changed "after wave ${was}" to "after wave ${now}" in ${whereIs(spec, r)}.`);
    }
  }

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

export interface Truth {
  spec: GameSpec;
  lines: string[];
  stop?: Pick<RevisionOutput, "outcome" | "reason" | "suggestions" | "uncounted">;
  untruths: Untruth[];
}

const SUGGEST: string[] = [];

export function textOfSame(spec: GameSpec, other: GameSpec, path: string): string | undefined {
  const m = /^([a-z_]+)\[(\d+)\](.*)$/i.exec(path);
  const list = m ? (spec as unknown as Record<string, unknown>)[m[1]!] : undefined;
  const id = Array.isArray(list) ? (list[Number(m![2])] as { id?: unknown } | undefined)?.id : undefined;
  if (!m || typeof id !== "string") return textAt(other, path);
  const at = ((other as unknown as Record<string, unknown>)[m[1]!] as { id?: unknown }[] | undefined)?.findIndex((x) => x?.id === id) ?? -1;
  return at < 0 ? undefined : textAt(other, `${m[1]}[${at}]${m[3]}`);
}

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

export async function tellsTruth(stored: GameSpec, edited: GameSpec, verify?: StaticVerify): Promise<Truth> {
  const carried = await carryCounts(stored, edited, verify);
  if (carried.block) return { spec: edited, lines: [], untruths: [], stop: { outcome: "unsupported", uncounted: true, reason: carried.block, suggestions: SUGGEST } };
  const mended = mendSources(stored, carried.spec, edited);
  carried.spec = mended.spec;
  carried.lines = [...carried.lines, ...mended.lines];
  const untruths = newUntruths(stored, carried.spec, edited);
  if (!untruths.length) return { spec: carried.spec, lines: carried.lines, untruths };
  const out = clone(carried.spec);
  const lines = [...carried.lines];
  const repaired = clone(carried.spec);
  try {
    repairMechanicPromises(repaired, fallback, shippedWorld(repaired), new Set(MECHANIC_KINDS));
  } catch {
  }
  const wrote = (path: string) => textAt(stored, path) !== textAt(edited, path);
  for (const pathOf of new Set(untruths.map((u) => u.hit.path))) {
    const fixed = textAt(repaired, pathOf);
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

export function carriedPaths(edited: unknown, carried: unknown): Set<string> {
  return new Set(diffById(edited, carried).map((d) => d.path));
}
