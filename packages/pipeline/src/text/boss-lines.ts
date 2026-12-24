import { plural, splitSentences, type GameSpec } from "@gen/spec";
import { forEachActionList, namesPhrase, readableText } from "@gen/verify";
import { clip } from "../util/text";
import { getText, limits, setText } from "./keys";

type Spec = GameSpec;
type Boss = Spec["bosses"][number];
type Phase = Boss["phases"][number];

export const shields = (p: Phase) => p.attacks.some((a) => a.pattern === "shield_phase");
export const calls = (p: Phase) => p.attacks.some((a) => a.pattern === "summon" || !!a.minion);

export interface BossLoss { boss: Boss; shield: boolean; helpers: boolean; minions: string[] }

export function bossLosses(authored: Spec, spec: Spec): BossLoss[] {
  const out: BossLoss[] = [];
  for (const boss of spec.bosses) {
    const before = authored.bosses.find((b) => b.id === boss.id);
    if (!before) continue;
    const less = (has: (p: Phase) => boolean) => before.phases.filter(has).length > boss.phases.filter(has).length;
    const [shield, helpers] = [less(shields), less(calls)];
    if (!shield && !helpers) continue;
    const ids = (b: Boss) => b.phases.flatMap((p) => p.attacks.map((a) => a.minion)).filter(Boolean);
    const minions = [...new Set(ids(before))].map((id) => authored.enemies.find((e) => e.id === id)?.name ?? "").filter((n) => n.trim().length >= 3);
    out.push({ boss, shield, helpers, minions });
  }
  return out;
}

const PLAYER_SHIELD = /\b(?:your|with (?:a|the)|block\w*|raise|raises? your|take|use|hold up) (?:[\w'’-]+ ){0,3}shields?\b/i;
const SHIELD = /\bshielded\b|\b(?:my|his|her|its|their|the|a) (?:[\w'’-]+ ){0,2}shields?\b|\bshields? (?:me|him|her|itself|himself|herself)\b|\bpylons?\b/i;
const HELPERS = /\b(?:helpers?|minions?|summon(?:s|ed|ing)?|reinforcements?)\b/i;
const BRINGS = /\b(?:calls?|sends?|brings?)\b/i;
const OWN_SHIELD = /\b(?:make|makes|keep|keeps) me safe\b|\bcan(?:no|['’])t (?:be hurt|touch me)\b|\bguards? me\b/i;
const OWN_HELPERS = /\b(?:my|his|her|its|the) (?:men|guards|officers|riders|crew)\b|,\s*(?:to me|cover me|help me|hold the line|come out|get (?:her|him|them)|take (?:her|him|them)|stand in front)\b/i;
const HANGS_ON = /^then\b|\b(?:it|they|them|these|those)\b|\bwait\b/i;
const COUNTS_ON = /\b(?:both|\d+)\b/;

const FLOCK = /^(?:swarm|pack|cloud|flock|horde|group|gang)s?$/i;

function shortNames(name: string): string[] {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return [];
  const word = words.at(FLOCK.test(words.at(-1)!) ? -2 : -1)!;
  return word.length >= 4 ? [word, plural(word)] : [];
}

const saysName = (s: string, word: string) => s.split(/[^\w'’-]+/).includes(word);

const LINE = /\.(?:text|bark|intro|defeat|desc)$|^text\.|^meta\.(?:tagline|synopsis)$|\.lines\[\d+\]$/;

function ownPlace(spec: Spec, path: string, boss: Boss): { own: boolean; phase: number } {
  const m = /^bosses\[(\d+)\](?:\.phases\[(\d+)\])?/.exec(path);
  if (m) return { own: spec.bosses[Number(m[1])]?.id === boss.id, phase: m[2] === undefined ? -1 : Number(m[2]) };
  const r = /^rules\[(\d+)\]/.exec(path);
  const rule = r ? spec.rules[Number(r[1])] : undefined;
  if (rule && rule.ref === boss.id && /^boss_/.test(rule.on)) return { own: true, phase: rule.on === "boss_phase" && rule.n > 0 ? rule.n - 1 : -1 };
  return { own: false, phase: -1 };
}

export interface BossLineHit { path: string; text: string; kept: string; boss: string }

export function bossLineHits(spec: Spec, authored: Spec): BossLineHit[] {
  const losses = bossLosses(authored, spec);
  if (!losses.length) return [];
  const out: BossLineHit[] = [];
  const kit = [...spec.items, ...spec.weapons].map((x) => x.name).filter((n) => /shield/i.test(n));
  for (const { path, text } of readableText(spec)) {
    if (!LINE.test(path) || /^quests\[\d+\]\.stages\[\d+\]\.text$/.test(path)) continue;
    let cur = text;
    for (const l of losses) {
      const { own, phase } = ownPlace(spec, path, l.boss);
      if (!own && !namesPhrase(cur, l.boss.name)) continue;
      const here = phase >= 0 ? l.boss.phases[phase] : undefined;
      const shieldGone = l.shield && !(here ? shields(here) : l.boss.phases.some(shields));
      const helpersGone = l.helpers && !(here ? l.boss.phases.slice(0, phase + 1) : l.boss.phases).some(calls);
      if (!shieldGone && !helpersGone) continue;
      const names = l.minions.flatMap((n) => [n, plural(n)]);
      const short = own ? l.minions.flatMap(shortNames).filter((w) => !saysName(l.boss.name, w)) : [];
      const kept: string[] = [];
      let speaksOf = own;
      let dropped = false;
      for (const s of splitSentences(cur)) {
        if (!own) speaksOf = namesPhrase(s, l.boss.name) || (speaksOf && /\b(?:it|its|he|his|him|she|her|they|their)\b/i.test(s));
        const shield = shieldGone && (SHIELD.test(s) || (own && OWN_SHIELD.test(s))) && !PLAYER_SHIELD.test(s) && !kit.some((n) => namesPhrase(s, n));
        const helpers = helpersGone && (HELPERS.test(s) || ((own || BRINGS.test(s)) && names.some((n) => namesPhrase(s, n))) || (phase >= 0 && OWN_HELPERS.test(s)) || short.some((w) => saysName(s, w)));
        if ((speaksOf && (shield || helpers)) || (dropped && (HANGS_ON.test(s) || (own && COUNTS_ON.test(s))))) {
          dropped = true;
          continue;
        }
        dropped = false;
        kept.push(s);
      }
      cur = kept.join(" ").trim();
    }
    if (cur !== text.trim()) out.push({ path, text, kept: cur, boss: losses[0]!.boss.id });
  }
  return out;
}

export function dropLostFight(spec: Spec, authored: Spec, fallback: (spec: Spec, path: string) => string): string[] {
  const changes: string[] = [];
  const max = limits(spec);
  const empty = new Set<string>();
  for (const h of bossLineHits(spec, authored)) {
    const action = /^(.*)\[(\d+)\]\.text$/.exec(h.path);
    if (!h.kept && action && getText(spec, `${action[1]}[${action[2]}].do`)) {
      empty.add(`${action[1]}[${action[2]}]`);
      changes.push(`${h.path}: "${h.text}" removed (the fight has no such shield or helpers any more)`);
      continue;
    }
    const next = clip((/^quests\[\d+\]\.desc$/.test(h.path) ? "" : h.kept) || (/^bosses\[/.test(h.path) ? "" : fallback(spec, h.path)), max.get(h.path) ?? 240);
    if (next === h.text || !setText(spec, h.path, next)) continue;
    changes.push(`${h.path}: "${h.text}" -> "${next}" (the fight has no such shield or helpers any more)`);
  }
  if (empty.size) {
    forEachActionList(spec, (list, path) => {
      for (let i = list.length - 1; i >= 0; i--) if (empty.has(`${path}[${i}]`)) list.splice(i, 1);
    });
    spec.rules = spec.rules.filter((r) => r.do.length > 0);
  }
  return changes;
}
