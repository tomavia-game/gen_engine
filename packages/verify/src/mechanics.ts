import { holdOf, splitSentences, type BuiltWorld, type GameSpec, type Item } from "@gen/spec";
import { nameForms } from "./promises";
import { namesPhrase, readableText, startsWithVerb } from "./text";
import { forEachActionList } from "./view";
import { itemRead } from "./uses";
import { flagUses } from "./dialogue";
import { openEnemies } from "./open/presence";
import { carrierHits } from "./carriers";
import { gateHits } from "./gatewords";

type Spec = GameSpec;

export type MechanicKind = "gift" | "source" | "kill" | "ability" | "guard" | "enemy" | "effect" | "buy" | "set" | "dead" | "absent" | "carrier" | "gate";

export interface MechanicHit {
  kind: MechanicKind;
  path: string;
  text: string;
  sentence: string;
  why: string;
  certain: boolean;
  claim?: string;
  replace?: string;
  clause?: string;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = (spec: Spec, text: string, list: readonly { id: string; name: string }[]) =>
  list.filter((x) => x.name.trim().length >= 3 && nameForms(x.name).some((f) => namesPhrase(text, f)));
const the = (name: string) => (/^the\s/i.test(name) ? `the${name.slice(3)}` : /['’]s\b/.test(name) || /^[A-Z][a-z]+$/.test(name) ? name : `the ${name}`);
const theCap = (name: string) => { const t = the(name); return t.charAt(0).toUpperCase() + t.slice(1); };
const regionName = (spec: Spec, id: string) => spec.regions.find((r) => r.id === id)?.name ?? "";
const placeName = (spec: Spec, id: string) => spec.regions.find((r) => r.id === id)?.name ?? spec.regions.flatMap((r) => r.landmarks).find((l) => l.id === id)?.name ?? "";

const TITLES = new Set(["doc", "doctor", "old", "young", "captain", "sergeant", "officer", "mama", "papa", "uncle", "aunt", "granny", "grandpa", "mister", "miss", "lady", "lord", "sir", "madam", "father", "mother", "brother", "sister", "keeper", "master", "chief", "boss", "big", "little", "the"]);

function people(spec: Spec, text: string): Spec["npcs"] {
  const first = (n: string) => { const w = n.trim().split(/\s+/); return w.length > 1 && w[0]!.length >= 4 && !TITLES.has(w[0]!.toLowerCase()) ? w[0]! : ""; };
  return spec.npcs.filter((n) => {
    if (n.name.trim().length < 3) return false;
    if (namesPhrase(text, n.name)) return true;
    const f = first(n.name);
    return !!f && spec.npcs.filter((m) => first(m.name) === f).length === 1 && new RegExp(`\\b${esc(f)}\\b(?!\\s+[A-Z])`).test(text);
  });
}

function speakerOf(spec: Spec, path: string): string {
  let m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.text$/.exec(path);
  if (m) {
    const d = spec.dialogues[Number(m[1])];
    const n = d?.nodes[Number(m[2])];
    if (!d || !n || n.who === "player" || n.who === "narrator") return "";
    return spec.npcs.find((x) => x.id === n.who)?.id ?? spec.npcs.find((x) => x.dialogue === d.id)?.id ?? "";
  }
  if ((m = /^npcs\[(\d+)\]\.barks\[\d+\]\.text$/.exec(path))) return spec.npcs[Number(m[1])]?.id ?? "";
  if ((m = /^(.*)\[(\d+)\]\.text$/.exec(path))) {
    const list = getList(spec, m[1]!);
    const a = list?.[Number(m[2])];
    if (a && a.do === "call") return a.ref;
  }
  return "";
}

function getList(spec: Spec, path: string): { do: string; ref: string }[] | undefined {
  let found: { do: string; ref: string }[] | undefined;
  forEachActionList(spec, (arr, p) => { if (p === path) found = arr as { do: string; ref: string }[]; });
  return found;
}

export interface Source {
  kind: "start" | "chest" | "giver" | "shop" | "drop" | "craft" | "reward" | "world";
  who: string;
  where: string[];
  price?: number;
  soft?: boolean;
}

const gives = (a: { do: string; ref: string }, item: string) => (a.do === "give_item" || a.do === "spawn_item") && a.ref === item;

export function sourcesOf(spec: Spec, item: string): Source[] {
  const out: Source[] = [];
  const it = spec.items.find((i) => i.id === item);
  const npcAt = (id: string) => { const n = spec.npcs.find((x) => x.id === id); return n ? [n.region, n.at].filter(Boolean) : []; };
  if (spec.player.items.some((x) => x.item === item)) out.push({ kind: "start", who: "", where: [] });
  if (it?.kind === "weapon" && it.ref && [spec.player.primary, spec.player.secondary, spec.player.special].includes(it.ref)) out.push({ kind: "start", who: "", where: [] });
  for (const r of spec.regions) for (const b of r.beats) if ((b.beat === "treasure" || b.beat === "secret") && b.ref === item) out.push({ kind: "chest", who: "", where: [r.id] });
  for (const o of spec.objects) if (o.item === item) out.push({ kind: "chest", who: "", where: [o.region, o.at].filter(Boolean) });
  for (const n of spec.npcs) for (const e of n.shop) if (e.item === item) out.push({ kind: "shop", who: n.id, where: npcAt(n.id), price: e.price });
  for (const d of spec.dialogues) {
    const owner = spec.npcs.find((n) => n.dialogue === d.id);
    if (d.nodes.some((n) => [...n.do, ...n.choices.flatMap((c) => c.do)].some((a) => gives(a, item)))) out.push({ kind: "giver", who: owner?.id ?? "", where: owner ? npcAt(owner.id) : [] });
  }
  for (const q of spec.quests) {
    const all = [...q.rewards, ...q.stages.flatMap((s) => [...s.then, ...(s.begin ?? [])])];
    if (!all.some((a) => gives(a, item))) continue;
    const giver = q.mission?.giver || q.stages.map((s) => s.objective).find((o) => o.type === "talk" && spec.npcs.some((n) => n.id === o.ref))?.ref || "";
    const spawnAt = all.filter((a) => a.do === "spawn_item" && a.ref === item).map((a) => (a as { at?: string }).at ?? "").filter(Boolean);
    const foes = q.stages.filter((s) => s.objective.type === "defeat" || s.objective.type === "chase").map((s) => s.objective.ref);
    const goes = q.stages.flatMap((s) => [s.objective.ref, s.objective.to]).flatMap((x) => [x, ...(spec.regions.find((r) => r.id === x)?.landmarks.map((l) => l.id) ?? [])]);
    out.push({ kind: giver ? "giver" : "reward", who: giver, where: [...(giver ? npcAt(giver) : []), ...spawnAt, ...goes].filter((x) => placeName(spec, x)) });
    for (const f of foes) out.push({ kind: "drop", who: f, where: [], soft: true });
  }
  for (const r of spec.rules) {
    if (!r.do.some((a) => gives(a, item))) continue;
    const who = r.on === "flag_set" ? flagSetter(spec, r.ref) : r.on === "dialogue_ended" ? spec.npcs.find((n) => n.dialogue === r.ref)?.id ?? "" : r.on === "interact" ? spec.npcs.find((n) => n.id === r.ref)?.id ?? "" : "";
    out.push({ kind: who ? "giver" : "reward", who, where: r.on === "enter_region" || r.on === "enter_landmark" ? [r.ref] : who ? npcAt(who) : [] });
  }
  for (const b of spec.bosses) if (b.drops.some((d) => d.item === item)) out.push({ kind: "drop", who: b.id, where: spec.regions.filter((r) => r.boss === b.id).map((r) => r.id) });
  for (const e of spec.enemies) if (e.drops.some((d) => d.item === item && d.chance > 0)) out.push({ kind: "drop", who: e.id, where: spec.regions.filter((r) => r.enemies.some((m) => m.enemy === e.id)).map((r) => r.id) });
  for (const c of spec.creatures ?? []) if (c.drops.some((d) => d.item === item) || c.gives === item) out.push({ kind: "drop", who: c.id, where: c.regions });
  for (const r of spec.recipes ?? []) if (r.item === item) out.push({ kind: "craft", who: "", where: [] });
  for (const b of spec.blocks ?? []) if (b.drops.some((d) => d.item === item)) out.push({ kind: "world", who: "", where: [] });
  if (spec.open?.explore?.loot?.includes(item) || spec.open?.explore?.collectible === item) out.push({ kind: "world", who: "", where: [] });
  for (const b of spec.behaviors) for (const s of b.states) for (const st of [...s.enter, ...s.tick]) if (st.do === "give_item" && st.ref === item) out.push({ kind: "world", who: "", where: [] });
  return out;
}

function flagSetter(spec: Spec, flag: string): string {
  const who = new Set<string>();
  for (const d of spec.dialogues) if (d.nodes.some((n) => [...n.do, ...n.choices.flatMap((c) => c.do)].some((a) => a.do === "set_flag" && a.ref === flag))) {
    const npc = spec.npcs.find((n) => n.dialogue === d.id);
    if (npc) who.add(npc.id);
  }
  return who.size === 1 ? [...who][0]! : "";
}

export function sourceLine(spec: Spec, item: string): string {
  const src = sourcesOf(spec, item).filter((s) => !s.soft);
  if (src.some((s) => s.kind === "start")) return "You start with it.";
  const one = <T>(xs: T[]) => (xs.length === 1 ? xs[0] : undefined);
  const npcName = (id: string) => spec.npcs.find((n) => n.id === id)?.name ?? "";
  const shop = one(src.filter((s) => s.kind === "shop" && (s.price ?? 0) > 0));
  const giver = one(src.filter((s) => s.kind === "giver" && s.who));
  const chests = src.filter((s) => s.kind === "chest");
  const where = (s: Source) => { const r = s.where.map((w) => regionName(spec, w)).find(Boolean); return r ? ` in ${r.replace(/^The /, "the ")}` : ""; };
  if (src.length === 1 && giver) return `${npcName(giver.who)} gives it to you${where(giver)}.`;
  if (src.length === 1 && shop) return `Buy it from ${npcName(shop.who)}${where(shop)}.`;
  const chestRegions = [...new Set(chests.flatMap((c) => c.where.map((w) => regionName(spec, w)).filter(Boolean).slice(0, 1)))];
  if (chests.length === src.length && chestRegions.length === 1) return `Find it in a chest in ${chestRegions[0]!.replace(/^The /, "the ")}.`;
  const boss = one(src.filter((s) => s.kind === "drop" && spec.bosses.some((b) => b.id === s.who)));
  if (src.length === 1 && boss) return `${theCap(spec.bosses.find((b) => b.id === boss.who)!.name)} drops it.`;
  return "";
}

const NEG = /\b(?:not|never|no one|nobody|nothing|cannot|without|no longer)\b|n['’]t\b/i;
const LEAD_WORDS = new Set(["now", "then", "so", "first", "next", "finally", "just", "quickly", "please", "go", "come", "you", "you'll", "must", "need", "needs", "have", "has", "to", "should", "can", "will", "i", "we", "want", "help", "me", "us", "try", "time", "also", "still", "and", "get", "got", "gotta", "let's", "lets"]);
const CONDITIONAL = /^(?:if|when|once|after|before|while|until|as soon as)\b[^,]*,\s*/i;

function clauseStart(sent: string, at: number): number {
  const head = sent.slice(0, at);
  let start = 0;
  for (const m of head.matchAll(/[,;:—–]|\b(?:and|then|but|or)\b/gi)) start = m.index! + m[0].length;
  return start;
}

const before = (sent: string, at: number) => sent.slice(clauseStart(sent, at), at).trim();

const negatedAt = (sent: string, at: number) => NEG.test(before(sent, at));

const isQuestion = (sent: string) => /\?["”’')\]]*\s*$/.test(sent.trim());

function playerAct(sent: string, at: number, strict: boolean): boolean {
  const lead = before(sent, at).toLowerCase().replace(/[’]/g, "'").split(/\s+/).filter(Boolean);
  if (!lead.every((w) => LEAD_WORDS.has(w.replace(/[,.!]+$/, "")))) return false;
  if (negatedAt(sent, at)) return false;
  if (!strict) return true;
  const start = clauseStart(sent, at);
  if (sent.slice(0, start).replace(/[,;:—–\s]/g, "") === "") return true;
  const body = sent.replace(CONDITIONAL, "");
  if (body.length < sent.length && start <= sent.length - body.length) return true;
  return startsWithVerb(body, true) || /^(?:you|now|then|first|next|so)\b/i.test(body);
}

function namedAsWritten(text: string, name: string): RegExpExecArray | null {
  const n = name.trim().replace(/^the\s+/i, "");
  if (!n) return null;
  return new RegExp(`(?<![A-Za-z'’])(?:[Tt]he\\s+)?${esc(n)}(?:e?s)?(?![A-Za-z])`).exec(text);
}

function allNames(spec: Spec): string[] {
  return [
    ...spec.regions.flatMap((r) => [r.name, ...r.landmarks.map((l) => l.name)]),
    ...spec.npcs.map((n) => n.name), ...spec.bosses.map((b) => b.name), ...spec.items.map((i) => i.name),
    ...spec.objects.map((o) => o.name), ...(spec.factions ?? []).map((f) => f.name), ...(spec.vehicles ?? []).map((v) => v.name),
    ...(spec.creatures ?? []).map((c) => c.name), ...(spec.jobs ?? []).map((j) => j.name), ...(spec.properties ?? []).map((p) => p.name),
  ].filter((n) => n && n.trim().length >= 3);
}

function maskLonger(sent: string, longer: readonly RegExp[]): string {
  return longer.reduce((out, re) => out.replace(re, "□"), sent);
}

function longerNames(name: string, names: readonly string[]): RegExp[] {
  return names.filter((l) => l.trim().length > name.trim().length && namesPhrase(l, name)).sort((a, b) => b.length - a.length)
    .map((l) => new RegExp(`(?:the\\s+)?${esc(l.trim().replace(/^the\s+/i, ""))}`, "gi"));
}

function itemAtStart(spec: Spec, rest: string): { item: Item; end: number } | undefined {
  const lead = /^\s*(?:(?:the|a|an|my|your|our|this|these|that|those|some|one|two|three|four|five|\d+|old|spare|little|last|own)\s+)*/i.exec(rest)![0].length;
  const tail = rest.slice(lead);
  let best: { item: Item; end: number } | undefined;
  for (const it of spec.items) {
    if (it.name.trim().length < 3) continue;
    for (const f of nameForms(it.name)) {
      const m = new RegExp(`^(?:the\\s+)?${esc(f.replace(/^the\s+/i, ""))}(?:e?s)?(?![A-Za-z])`, "i").exec(tail);
      if (m && (!best || lead + m[0].length > best.end)) best = { item: it, end: lead + m[0].length };
    }
  }
  return best;
}

const GIFT = /(?:^|[,;:—–]\s*|\b(?:now|then|so|here|and)\s*,?\s+)(?:take|have)\s+(?=(?:this|these|my)\b)|\bhere,?\s+(?:take|have)\s+|\b(?:i|i'll|i will|i'd|i can|i'm going to|i am going to|we|we'll|we will)\s+(?:give|hand)\s+you\s+|\bhere(?:'s|’s| is| are)\s+(?=(?:a|an|your|my|some|the)\b)/gi;

export function givenBy(spec: Spec, npc: string): Set<string> {
  const out = new Set<string>();
  const n = spec.npcs.find((x) => x.id === npc);
  const carried = (ref: string) => spec.items.filter((i) => (i.kind === "upgrade" || i.kind === "ability") && i.ref === ref).map((i) => i.id);
  const add = (acts: readonly { do: string; ref: string }[]) => {
    for (const a of acts) {
      if (a.do === "give_item" || a.do === "spawn_item" || a.do === "give_vehicle") out.add(a.ref);
      else if (a.do === "grant_upgrade" || a.do === "grant_ability") for (const id of carried(a.ref)) out.add(id);
    }
  };
  const d = n ? spec.dialogues.find((x) => x.id === n.dialogue) : undefined;
  if (d) for (const nd of d.nodes) { add(nd.do); for (const c of nd.choices) add(c.do); }
  for (const q of spec.quests) {
    const about = q.mission?.giver === npc || (!q.mission && q.stages.some((s) => (s.objective.type === "talk" && s.objective.ref === npc) || (s.objective.type === "deliver" && s.objective.to === npc)));
    if (about) { add(q.rewards); for (const s of q.stages) { add(s.then); add(s.begin ?? []); } }
    else {
      const theirs = (s: (typeof q.stages)[number]) => (s.objective.type === "talk" && s.objective.ref === npc) || (s.objective.type === "deliver" && s.objective.to === npc);
      for (const s of q.stages) if (theirs(s)) add(s.then);
      const last = q.stages[q.stages.length - 1];
      if (last && theirs(last)) add(q.rewards);
    }
  }
  for (const r of spec.rules) if ((r.on === "dialogue_ended" && d && r.ref === d.id) || (r.on === "interact" && r.ref === npc) || (r.on === "flag_set" && flagSetter(spec, r.ref) === npc)) add(r.do);
  for (const e of n?.shop ?? []) if (e.price === 0) out.add(e.item);
  return out;
}

function giftHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  for (const s of readableText(spec)) {
    const who = speakerOf(spec, s.path);
    if (!who) continue;
    const given = givenBy(spec, who);
    const dm = /^dialogues\[(\d+)\]\./.exec(s.path);
    const own = dm ? spec.dialogues[Number(dm[1])] : undefined;
    if (own) for (const nd of own.nodes) for (const a of [...nd.do, ...nd.choices.flatMap((c) => c.do)]) {
      if (a.do === "give_item" || a.do === "spawn_item" || a.do === "give_vehicle") given.add(a.ref);
      else if (a.do === "grant_upgrade" || a.do === "grant_ability") for (const i of spec.items) if ((i.kind === "upgrade" || i.kind === "ability") && i.ref === a.ref) given.add(i.id);
    }
    const qm = /^quests\[(\d+)\]\./.exec(s.path);
    const q = qm ? spec.quests[Number(qm[1])] : undefined;
    if (q) for (const a of [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])]) if (a.do === "give_item" || a.do === "spawn_item" || a.do === "give_vehicle") given.add(a.ref);
    const name = spec.npcs.find((n) => n.id === who)?.name ?? who;
    for (const sent of splitSentences(s.text)) {
      if (isQuestion(sent)) continue;
      for (const m of sent.matchAll(GIFT)) {
        const at = m.index! + m[0].length;
        if (negatedAt(sent, m.index! + m[0].search(/\S/))) continue;
        const obj = itemAtStart(spec, sent.slice(at));
        if (!obj || obj.item.kind === "currency" || obj.item.id === spec.progression.currency) continue;
        if (given.has(obj.item.id)) continue;
        const it = obj.item;
        const line = sourceLine(spec, it.id);
        const rest = sent.slice(at + obj.end).trim();
        const whole = sent.slice(0, m.index!).replace(/^(?:now|then|so|here|and|oh|look)\W*/i, "").trim() === "" && /^(?:now|too|as well)?\s*[.!]*["”’]?$/i.test(rest);
        out.push({ kind: "gift", certain: whole, path: s.path, text: s.text, sentence: sent, claim: sent, why: `${name} hands over ${it.name}, but nothing of ${name}'s gives it${line ? ` (${line.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase())})` : ""}` });
        break;
      }
    }
  }
  return out;
}

const ACQUIRE = /\b(?:(?:buy|find|get|take|grab|collect|earn|win|loot)s? (?:it|them|one|more|these|this)|(?:gives|hands) (?:it|them)|gives you (?:it|them|this|one)|a gift from|drops (?:it|them)|take (?:it|them) from|(?:it|they) comes? from)\b|^(?:(?:it|they)(?:'s| is| are| was| were)?\s+)?(?:bought|sold|found|dropped|given|won|earned|kept|hidden|looted)\b/i;

const clauses = (sent: string) => sent.split(/,|;|\s(?:or|and then|then|after|when|if|once|so|before|until|unless)\s|\sto (?!you\b)|\sfor (?!\d)/i).map((c) => c.trim()).filter(Boolean);

function agentOf(part: string, name: string): boolean {
  const n = esc(name.trim().replace(/^the\s+/i, ""));
  return new RegExp(`(?:^|\\b)(?:the\\s+)?${n}(?:['’]s)?\\s+(?:gives?|gave|sells?|sold|drops?|dropped|hands?|handed|pays?|paid|rewards?)\\b|\\bfrom\\s+(?:the\\s+)?${n}\\b`, "i").test(part);
}

function sourceHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  spec.items.forEach((it, ii) => {
    if (!it.desc.trim() || it.kind === "currency" || it.id === spec.progression.currency) return;
    const src = sourcesOf(spec, it.id);
    if (!src.length) return;
    const hard = src.filter((s) => !s.soft);
    const start = hard.some((s) => s.kind === "start");
    const startOnly = hard.length > 0 && hard.every((s) => s.kind === "start");
    const unknownPlace = hard.some((s) => s.kind === "world" || s.kind === "craft" || (s.kind === "reward" || s.kind === "drop") && !s.where.length);
    const unknownWho = hard.some((s) => s.kind === "world" || s.kind === "craft" || s.kind === "reward");
    const whoOk = new Set(src.map((s) => s.who).filter(Boolean));
    const factionOk = new Set((spec.factions ?? []).filter((f) => f.members.some((m) => whoOk.has(m)) || spec.npcs.some((n) => whoOk.has(n.id) && n.faction === f.id)).map((f) => f.id));
    const placesOk = new Set<string>();
    for (const s of src) for (const w of s.where) {
      placesOk.add(w);
      const r = spec.regions.find((x) => x.landmarks.some((l) => l.id === w));
      if (r) placesOk.add(r.id);
    }
    for (const s of src) if (s.who) { const n = spec.npcs.find((x) => x.id === s.who); if (n) { placesOk.add(n.region); if (n.at) placesOk.add(n.at); } }
    const landmark = (id: string) => spec.regions.some((r) => r.landmarks.some((l) => l.id === id));
    for (const s of src) if (s.where.length && !s.where.some(landmark) && !s.who) for (const r of spec.regions) if (s.where.includes(r.id)) for (const l of r.landmarks) placesOk.add(l.id);
    const path = `items[${ii}].desc`;
    for (const sent of splitSentences(it.desc)) {
      if (isQuestion(sent)) continue;
      const part = clauses(sent).find((c) => ACQUIRE.test(c) && !NEG.test(c));
      if (!part) continue;
      const replace = sourceLine(spec, it.id) || undefined;
      const giverNamed = people(spec, sent).filter((n) => !whoOk.has(n.id));
      if (startOnly && (/\b(?:gives|gave|a gift)\b[^.]*\bafter\b|\bafter your first\b/i.test(sent) || (/\b(?:gives (?:it|them)|gave (?:it|them)|a gift from)\b/i.test(sent) && giverNamed.length > 0))) {
        out.push({ kind: "source", certain: true, path, text: it.desc, sentence: sent, claim: part, why: `says ${it.name} is given later, but the player starts with it`, replace: "You start with it." });
        continue;
      }
      const realGiver = people(spec, sent).filter((n) => whoOk.has(n.id));
      if (start && !startOnly && realGiver.length && /\b(?:gives?|gave|hands?|a gift from)\b/i.test(part) && !/\b(?:each|every|again|more|out)\b/i.test(sent)) {
        out.push({ kind: "source", certain: false, path, text: it.desc, sentence: sent, claim: part, why: `says ${realGiver[0]!.name} gives ${it.name}, which is true, but the player already starts with it` });
        continue;
      }
      const wrongPeople = [
        ...people(spec, part).filter((n) => !whoOk.has(n.id)).map((n) => n.name),
        ...names(spec, part, spec.bosses).filter((b) => !whoOk.has(b.id)).map((b) => b.name),
        ...names(spec, part, spec.enemies).filter((e) => !whoOk.has(e.id)).map((e) => e.name),
      ];
      const wrongFactions = names(spec, part, spec.factions ?? []).filter((f) => !factionOk.has(f.id)).map((f) => f.name);
      const wrongWho = [...wrongPeople, ...wrongFactions];
      const places = [...spec.regions.map((r) => ({ id: r.id, name: r.name })), ...spec.regions.flatMap((r) => r.landmarks.map((l) => ({ id: l.id, name: l.name })))];
      const same = (a: string, b: string) => nameForms(a).some((f) => namesPhrase(b, f)) || nameForms(b).some((f) => namesPhrase(a, f));
      const okNames = places.filter((p) => placesOk.has(p.id)).map((p) => p.name);
      const wrongWhere = unknownPlace ? [] : names(spec, part, places).filter((p) => !placesOk.has(p.id) && !okNames.some((n) => same(n, p.name)) && !wrongWho.some((w) => namesPhrase(w, p.name) || namesPhrase(p.name, w))).map((p) => p.name);
      const noChest = /\b(?:in (?:a |the )?chests?|from chests)\b/i.test(part) && !src.some((s) => s.kind === "chest") && !unknownPlace;
      if (!wrongWho.length && !wrongWhere.length && !noChest) continue;
      const said = [...wrongWho, ...wrongWhere].map((n) => `"${n}"`).join(", ") || "a chest";
      const truth = start ? "the player starts with it" : replace ? replace.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase()) : "it does not come from there";
      const certain = !start && !unknownWho && !!replace && wrongPeople.length > 0 && !wrongWhere.length && wrongPeople.every((n) => agentOf(part, n));
      out.push({ kind: "source", certain, path, text: it.desc, sentence: sent, claim: part, why: `names ${said} as where ${it.name} comes from, but ${truth}`, ...(start ? { replace: "You start with it." } : replace ? { replace } : {}) });
    }
  });
  return out;
}

const KILL_SURE = "kill|defeat|slay|murder|take down|take out|finish off|gun down";
const KILL_MAYBE = "beat|fight|shoot";

function bossForms(spec: Spec): string {
  return spec.bosses.map((b) => [b.name, b.title, b.intro, b.defeat, b.look?.tags ?? "", ...b.phases.map((p) => p.bark)].join(" ")).join(" ");
}

function killHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  const fought = [...spec.bosses.map((b) => b.name), ...spec.enemies.map((e) => e.name)];
  const bossText = bossForms(spec);
  const first = (n: string) => { const w = n.trim().split(/\s+/); return w.length > 1 && w[0]!.length >= 4 && !TITLES.has(w[0]!.toLowerCase()) ? w[0]! : ""; };
  const targets = spec.npcs.filter((n) => n.name.trim().length >= 3 && !fought.some((f) => namesPhrase(f, n.name) || namesPhrase(n.name, f))
    && !namesPhrase(bossText, n.name) && !(first(n.name) && new RegExp(`\\b${esc(first(n.name))}\\b`).test(bossText)));
  if (!targets.length) return out;
  const paths = readableText(spec).filter((s) => /^(?:quests\[\d+\]\.(?:desc|stages\[\d+\]\.text)|text\.(?:goal|intro\[\d+\])|meta\.(?:tagline|synopsis)|dialogues\[\d+\]\.nodes\[\d+\]\.text)$/.test(s.path));
  for (const s of paths) for (const sent of splitSentences(s.text)) {
    if (isQuestion(sent)) continue;
    for (const n of targets) {
      const re = new RegExp(`\\b(${KILL_SURE}|${KILL_MAYBE})\\s+(?:the\\s+)?${esc(n.name.trim().replace(/^the\s+/i, ""))}(?![A-Za-z])(?!['’]s?\\b)`, "gi");
      let hit: RegExpExecArray | null = null;
      for (const m of sent.matchAll(re)) {
        if (/^beat$/i.test(m[1]!) && /^\s+(?:to|at|in)\b/i.test(sent.slice(m.index! + m[0].length))) continue;
        if (playerAct(sent, m.index!, false)) { hit = m as RegExpExecArray; break; }
      }
      if (!hit) continue;
      const verb = hit[1]!.toLowerCase();
      const certain = new RegExp(`^(?:${KILL_SURE})$`).test(verb) && playerAct(sent, hit.index, true) && !(spec.open && n.faction);
      const clause = new RegExp(`,?\\s*(?:and|then)\\s+${esc(hit[0])}[^,.;]*?(?=\\s+(?:to|so|for)\\s|[,.;]|$)`, "i").exec(sent)?.[0];
      out.push({ kind: "kill", certain, path: s.path, text: s.text, sentence: sent, claim: hit[0], why: `asks to ${hit[0].trim().replace(/^\w+/, (w) => w.toLowerCase())}, but ${n.name} is never fought: no boss or enemy is ${n.name}`, ...(clause ? { clause } : {}) });
      break;
    }
  }
  return out;
}

function unusedAbility(spec: Spec, a: string): boolean {
  const gated = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate), ...spec.quests.flatMap((q) => q.mission?.requires ?? [])]
    .some((g) => !!g && g.kind === "ability" && g.ref === a);
  if (gated) return false;
  if (spec.open && a === "climb") return (spec.open.explore?.roofs ?? 0) === 0;
  return false;
}

const LEARN_SURE = "you(?:'ll|’ll| will)?\\s+(?:get|gain|learn|earn|unlock|receive|pick up)|(?:teach(?:es)?|show(?:s)?)\\s+you(?:\\s+how)?(?:\\s+to)?|you(?:'ll|’ll| will)?\\s+learn\\s+(?:how\\s+)?to";
const LEARN_MAYBE = "you can now|(?:^|[,;:]\\s*)learn\\s+(?:how\\s+)?to";
const LEARN_OBJECT = "(?:(?:the|a|an|your|new|how\\s+to)\\s+)*";
const SKILL_WORD = "(?:\\s+(?:skill|ability|move|power|trick|technique))?";

function abilityHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  const abilities = new Set<string>([...spec.player.abilities, ...spec.items.filter((i) => i.kind === "ability" && i.ref).map((i) => i.ref)]);
  forEachActionList(spec, (arr) => (arr as { do: string; ref: string }[]).forEach((a) => { if (a.do === "grant_ability") abilities.add(a.ref); }));
  for (const s of readableText(spec)) {
    if (/^items\[\d+\]\.desc$/.test(s.path) || /^upgrades\[/.test(s.path)) continue;
    for (const sent of splitSentences(s.text)) {
      if (isQuestion(sent)) continue;
      for (const a of abilities) {
        const start = (spec.player.abilities as readonly string[]).includes(a);
        if (!start && !unusedAbility(spec, a)) continue;
        const word = a.replace(/_/g, " ");
        const obj = `${LEARN_OBJECT}${esc(word)}(?:s|ing)?(?![A-Za-z])${SKILL_WORD}`;
        const sure = new RegExp(`\\b(?:${LEARN_SURE})\\s+${obj}`, "i").exec(sent);
        const maybe = sure ? null : new RegExp(`(?:\\b|^)(?:${LEARN_MAYBE})\\s+${obj}`, "i").exec(sent);
        const m = sure ?? maybe;
        if (!m || negatedAt(sent, m.index + m[0].search(/\S/))) continue;
        if (/\b(?:if|unless|whether)\s*$/i.test(before(sent, m.index + m[0].search(/\S/)))) continue;
        const cut = /,?\s*and you (?:get|gain|learn|earn|unlock|receive)\b[^.;]*|,?\s*and (?:you )?learn(?:s)? (?:how )?to\b[^.;]*/i.exec(sent);
        const clause = cut && cut.index > 0 ? cut[0] : undefined;
        out.push({ kind: "ability", certain: !!sure && start, path: s.path, text: s.text, sentence: sent, claim: m[0].trim(), why: start ? `promises ${word}, but the player starts with it` : `teaches ${word}, but nothing in the game needs it`, ...(clause ? { clause } : {}) });
        break;
      }
    }
  }
  return out;
}

const LOSS = /\b(?:went dark|goes dark|go dark|go out|goes out|went out|fell|falls|smashed|destroyed|burn(?:ed|t|s)? down|keep\b[^.]{0,40}\b(?:safe|lit|alive)|guard|guards|guarding|protect|protects|protecting|defend|defends|defending)\b/i;
const GUARD_ORDER = /^(?:guard|protect|defend|keep)\b/i;

function undefended(spec: Spec): { id: string; name: string }[] {
  const defended = new Set(spec.quests.flatMap((q) => q.stages).filter((s) => s.objective.type === "defend").map((s) => s.objective.ref));
  if (spec.objects.some((o) => o.type === "pylon" && defended.has(o.id))) return [];
  if (holdOf(spec)) return [];
  const byRule = new Set(spec.rules.filter((r) => r.do.some((a) => a.do === "lose")).map((r) => r.ref));
  const bosses = JSON.stringify(spec.bosses);
  const staged = new Set(spec.quests.flatMap((q) => q.stages.map((s) => s.objective.ref)));
  const breakable = (id: string) => bosses.includes(`"${id}"`) || staged.has(id) || [...staged].some((r) => r && id.startsWith(r)) || spec.rules.some((r) => r.ref === id);
  return spec.objects.filter((o) => o.type === "pylon" && !defended.has(o.id) && !byRule.has(o.id) && !breakable(o.id) && o.name.trim().length >= 3).map((o) => ({ id: o.id, name: o.name }));
}

function guardHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  const objs = undefended(spec);
  if (!objs.length) return out;
  const forms = [...new Set(objs.flatMap((o) => [o.name, o.name.replace(/^(?:north|south|east|west|left|right|first|second|third|upper|lower|old|new)\s+/i, "")]))].filter((n) => n.split(/\s+/).length >= 1 && n.length >= 4);
  const paths = readableText(spec).filter((s) => /^(?:lose\.text|text\.goal|text\.intro\[\d+\]|meta\.tagline|meta\.synopsis|rules\[\d+\]\.do\[\d+\]\.text|dialogues\[\d+\]\.nodes\[\d+\]\.text|objects\[\d+\]\.text|quests\[\d+\]\.(?:desc|rewards\[\d+\]\.text))$/.test(s.path));
  for (const s of paths) for (const sent of splitSentences(s.text)) {
    const loss = LOSS.exec(sent);
    if (!loss || /^(?:smash|destroy|break|hit|wreck)\b/i.test(sent) || isQuestion(sent)) continue;
    if (negatedAt(sent, loss.index)) continue;
    const hit = forms.find((f) => nameForms(f).some((x) => namesPhrase(sent, x)));
    if (!hit) continue;
    const clause = /,?\s*and (?:keep|guard|protect|defend)\b[^.;]*/i.exec(sent)?.[0];
    const order = [...sent.matchAll(/\b(?:guard|protect|defend|keep)\b/gi)].some((m) => GUARD_ORDER.test(sent.slice(m.index!)) && playerAct(sent, m.index!, true) && nameForms(hit).some((x) => namesPhrase(sent.slice(m.index!, m.index! + 60), x)));
    const certain = order || s.path === "lose.text";
    out.push({ kind: "guard", certain, path: s.path, text: s.text, sentence: sent, claim: clause?.trim() ?? sent, why: `says the ${hit} can be lost or must be guarded, but no defend stage names them: losing one changes nothing and the game cannot be lost by them`, ...(clause && s.path !== "lose.text" ? { clause } : {}) });
  }
  return out;
}

const GAME_LOST = /\b(?:you (?:will |would |'ll )?lose\b|you have lost\b|(?:the )?(?:game|night|day|run|town|village|harvest|field|battle|war) is (?:lost|over)\b|game over\b|it is all over\b|all is lost\b)/i;

function lostGameHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  if (spec.rules.some((r) => r.do.some((a) => a.do === "lose"))) return out;
  const defended = new Set(spec.quests.flatMap((q) => q.stages).filter((s) => s.objective.type === "defend").map((s) => s.objective.ref));
  const missionOwned = new Set(spec.quests.flatMap((q) => q.stages.filter((st) => st.objective.type === "defend" && (!!q.mission || (st.fail?.length ?? 0) > 0)).map((st) => st.objective.ref)));
  const things = spec.objects.filter((o) => (o.type === "pylon" || defended.has(o.id)) && !missionOwned.has(o.id) && o.name.trim().length >= 3);
  if (!things.length) return out;
  const others = [...spec.objects.filter((o) => !things.includes(o)).map((o) => o.name), ...spec.enemies.map((x) => x.name), ...spec.bosses.map((x) => x.name), ...spec.npcs.map((x) => x.name)].join(" ").toLowerCase();
  const places = [...spec.regions.map((r) => r.name), ...spec.regions.flatMap((r) => r.landmarks.map((l) => l.name))].filter((n) => n.trim().length >= 3).sort((a, b) => b.length - a.length);
  const noPlaces = (sent: string) => places.reduce((t, n) => t.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " "), sent);
  const forms = new Set<string>();
  for (const o of things) {
    const bare = o.name.replace(/\s+\d+$/, "").trim();
    forms.add(o.name);
    forms.add(bare);
    const head = bare.split(/\s+/).pop() ?? "";
    if (head.length >= 5 && !new RegExp(`\\b${head.toLowerCase().replace(/[^a-z]/g, "")}`).test(others)) forms.add(head);
  }
  const named = [...forms].filter((f) => f.length >= 4);
  for (const s of readableText(spec)) for (const sent of splitSentences(s.text)) {
    const lost = GAME_LOST.exec(sent);
    if (!lost || isQuestion(sent) || negatedAt(sent, lost.index)) continue;
    if (/\b(?:mission|job|stage|task|contract|quest|round|step)\b[^.]{0,20}\b(?:lost|failed|fails|over)\b|\byou (?:will )?lose the (?:mission|job|stage|contract|round)\b/i.test(sent)) continue;
    const bare = noPlaces(sent);
    const hit = named.find((f) => nameForms(f).some((x) => namesPhrase(bare, x)));
    if (!hit) continue;
    out.push({ kind: "guard", certain: true, path: s.path, text: s.text, sentence: sent, claim: sent, why: `says the game is lost when the ${hit} falls, but nothing ends the game on it: no rule makes the player lose, and a defended ${hit} that would fall is restored and its stage starts again` });
  }
  return out;
}

export function presentEnemyKinds(spec: Spec): Set<string> {
  const used = new Set<string>();
  for (const r of spec.regions) for (const e of r.enemies) used.add(e.enemy);
  for (let i = 0; i < 3; i++) for (const e of spec.enemies) if (e.minion && used.has(e.id)) used.add(e.minion);
  for (const b of spec.bosses) for (const p of b.phases) for (const a of p.attacks) if (a.minion) used.add(a.minion);
  forEachActionList(spec, (arr) => (arr as { do: string; ref: string }[]).forEach((a) => { if (a.do === "spawn_enemy") used.add(a.ref); }));
  for (const e of openEnemies(spec)) used.add(e);
  for (const b of spec.behaviors) for (const s of b.states) for (const st of [...s.enter, ...s.tick]) if ((st as { do: string; ref?: string }).do === "spawn_enemy" && (st as { ref?: string }).ref) used.add((st as { ref: string }).ref);
  return used;
}

export function placedEnemyKinds(spec: Spec, world: BuiltWorld): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const a of Object.values(world.areas)) {
    const set = out.get(a.regionId) ?? new Set<string>();
    for (const s of a.spawns) if (s.kind === "enemy") set.add(s.ref);
    out.set(a.regionId, set);
  }
  for (const r of spec.regions) {
    const set = out.get(r.id) ?? new Set<string>();
    if (r.waves) for (const e of r.enemies) set.add(e.enemy);
    forEachActionList(spec, (arr, p) => (arr as { do: string; ref: string; at?: string }[]).forEach((a) => {
      if (a.do !== "spawn_enemy") return;
      const m = /^rules\[(\d+)\]/.exec(p);
      const rule = m ? spec.rules[Number(m[1])] : undefined;
      if (a.at === r.id || r.landmarks.some((l) => l.id === a.at) || (rule && rule.on === "enter_region" && rule.ref === r.id) || !a.at && !rule) set.add(a.ref);
    }));
    for (let i = 0; i < 3; i++) for (const e of spec.enemies) if (e.minion && set.has(e.id)) set.add(e.minion);
    for (const b of spec.bosses) if (r.boss === b.id) for (const p of b.phases) for (const a of p.attacks) if (a.minion) set.add(a.minion);
    out.set(r.id, set);
  }
  return out;
}

function regionOfLine(spec: Spec, path: string): string {
  let m = /^regions\[(\d+)\]\.intro$/.exec(path);
  if (m) return spec.regions[Number(m[1])]?.id ?? "";
  if ((m = /^rules\[(\d+)\]\.do\[\d+\]\.text$/.exec(path))) {
    const r = spec.rules[Number(m[1])];
    if (r?.on === "enter_region") return r.ref;
    if (r?.on === "enter_landmark") return spec.regions.find((x) => x.landmarks.some((l) => l.id === r.ref))?.id ?? "";
  }
  return "";
}

function listedEnemy(sent: string, name: string): string {
  const K = `(?:the |a |an )?(?:${nameForms(name).map(esc).sort((a, b) => b.length - a.length).join("|")})(?![A-Za-z'’])`;
  const end = new RegExp(`,? (?:and|or) (?:[a-z]+ ){0,3}${K}(?=[.!]?["”]?$)`).exec(sent);
  if (end && sent.slice(0, end.index).trim().split(/\s+/).length >= 2 && !/\b(?:between|both|either|neither)\b/i.test(sent)) return end[0];
  const subject = new RegExp(`^(?:The |An? )?[A-Z][\\w'’]*(?: [A-Z][\\w'’]*)*( or ${K})(?= [a-z])`).exec(sent);
  if (subject) return subject[1]!;
  const mid = new RegExp(`(?<=[a-z] (?:[A-Z][\\w'’]* )*[A-Z][\\w'’]*)( and ${K})(?=[,;])`).exec(sent);
  if (mid) return mid[1]!;
  const one = new RegExp(`, (?:[a-z]+ ){1,3}${K}(?=, and [a-z])`).exec(sent);
  if (one) return one[0];
  const lead = new RegExp(`(${K} and )(?:the )?[A-Z][\\w'’]*(?: [A-Z][\\w'’]*)*[.,;!]`).exec(sent);
  return lead ? lead[1]! : "";
}

function enemyHits(spec: Spec, world?: BuiltWorld): MechanicHit[] {
  const out: MechanicHit[] = [];
  const present = presentEnemyKinds(spec);
  const placed = world && !spec.open ? placedEnemyKinds(spec, world) : null;
  const anywhere = placed ? new Set([...placed.values()].flatMap((s) => [...s])) : null;
  const others = [...spec.npcs.map((n) => n.name), ...spec.bosses.map((b) => b.name), ...spec.items.map((i) => i.name)];
  const every = allNames(spec);
  const kinds = spec.enemies.filter((e) => e.name.trim().length >= 4 && !others.some((o) => namesPhrase(o, e.name)))
    .map((e) => ({ id: e.id, name: e.name, forms: nameForms(e.name), longer: longerNames(e.name, every) }));
  for (const s of readableText(spec)) {
    if (/^(?:enemies|bosses)\[/.test(s.path) || /^upgrades\[|^items\[\d+\]\.desc$/.test(s.path)) continue;
    const region = regionOfLine(spec, s.path);
    for (const sent of splitSentences(s.text)) {
      for (const e of kinds) {
        const masked = maskLonger(sent, e.longer);
        if (!e.forms.some((f) => namedAsWritten(masked, f))) continue;
        const nowhere = !present.has(e.id);
        const unplaced = !!(anywhere && !anywhere.has(e.id));
        const notHere = !!(placed && region && !placed.get(region)?.has(e.id));
        if (!nowhere && !unplaced && !notHere) continue;
        const where = notHere && !nowhere && !unplaced ? ` in ${regionName(spec, region)}` : "";
        const clause = nowhere ? listedEnemy(sent, e.name) : "";
        out.push({ kind: "enemy", certain: nowhere, path: s.path, text: s.text, sentence: sent, claim: e.name, ...(clause ? { clause } : {}), why: `names ${e.name}, but no ${e.name} appears${where || " anywhere in the game"}` });
        break;
      }
    }
  }
  return out;
}

const XP_CLAIM = /\b(?:fills?|gives?|grants?|adds?|earns?|raises?|boosts?|tops? up)\b[^.]{0,30}\b(?:level bar|experience|xp|exp bar)\b|\blevel bar\b/i;
const XP_USE = /\bto level up\b|\blevels? you up\b/i;
const XP_FROM_KILLS = /\b(?:kills?|defeat(?:ed|ing|s)?|enem(?:y|ies)|foes?|monsters?|slay|slain)\b/i;
const COOK = /\bcook (?:it|them|this|these)\b/i;

const SET_REWARD = /\b(?:collect|find|gather|bring|get|hold) (?:all|every|the (?:whole )?set|\d+|two|three|four|five|six|seven|eight|nine|ten)\b[^.!?]*\b(?:to (?:earn|get|win|unlock|receive|trade|buy)|trades?\b|rewards?\b|in exchange|for (?:a|an|the|extra|more) )/i;

function setHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  if (spec.open) return out;
  spec.items.forEach((it, ii) => {
    if (itemRead(spec, it.id)) return;
    for (const sent of splitSentences(it.desc)) {
      if (NEG.test(sent) || !SET_REWARD.test(sent)) continue;
      out.push({ kind: "set", certain: true, path: `items[${ii}].desc`, text: it.desc, sentence: sent, claim: sent, why: `promises a reward for collecting ${it.name}, but nothing in the game counts or takes it: no quest, gate, shop, rule or recipe reads it` });
    }
  });
  return out;
}

const NOT_A_NAME = new Set("i you he she it we they them him her me us then the a an and but or if when once now here there this that these those my your his our their all some no yes sir madam lord lady mr mrs ms miss dr capt captain chief boss doc north south east west day night morning dawn dusk god gods heaven hell earth sun moon dad mom mum mother father papa mama grandma grandpa home town".split(" "));
const NAME = "((?:[A-Z][a-z]{2,}(?:['’]s)?)(?:\\s+[A-Z][a-z]{2,}){0,2})";
const cap = (verbs: string) => verbs.split("|").map((v) => `[${v[0]!.toUpperCase()}${v[0]}]${v.slice(1)}`).join("|");
const ABSENT_FORMS: readonly RegExp[] = [
  new RegExp(`\\b(?:${cap("buy|get|take|collect|pick")})\\b[^.!?]{0,40}?\\bfrom\\s+${NAME}`),
  new RegExp(`\\b(?:${cap("talk|speak|go|bring|give|deliver|show|return|report")})\\b[^.!?]{0,40}?\\bto\\s+${NAME}`),
  new RegExp(`\\b(?:way to|to reach)\\s+${NAME}`),
  new RegExp(`(?<=[a-z,;]\\s)${NAME}\\s+(?:trades?|sells?|pays?|rewards?|buys?)\\b`),
  new RegExp(`^${NAME} the [a-z]+ (?:will|can|is|follows|sells|trades|waits)\\b`),
];

function absentHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  const bag = new Set<string>();
  const put = (t: string) => { for (const w of t.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/)) if (w) bag.add(w.replace(/['’]s$/, "")); };
  const walk = (o: unknown, key = ""): void => {
    if (Array.isArray(o)) for (const x of o) walk(x, key);
    else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, k);
    else if (typeof o === "string" && (key === "name" || key === "title")) put(o);
  };
  walk(spec);
  for (const t of [spec.meta.synopsis ?? "", spec.text.goal, ...spec.text.intro]) for (const m of t.matchAll(/\b(?:You are|You play|I am|I'm)\s+((?:[A-Z][a-z]+\s*){1,3})/g)) put(m[1]!);
  const known = (w: string) => bag.has(w) || bag.has(w.replace(/s$/, "")) || bag.has(w.replace(/es$/, "")) || bag.has(`${w}s`) || NOT_A_NAME.has(w);
  for (const s of readableText(spec)) for (const sent of splitSentences(s.text)) {
    if (isQuestion(sent)) continue;
    for (const [fi, re] of ABSENT_FORMS.entries()) {
      const m = re.exec(sent);
      if (!m) continue;
      const name = m[1]!.replace(/['’]s$/, "");
      const ws = name.toLowerCase().split(/\s+/).map((w) => w.replace(/['’]s$/, ""));
      if (ws.some(known)) continue;
      const im = /^items\[(\d+)\]\.desc$/.exec(s.path);
      const it = im ? spec.items[Number(im[1])] : undefined;
      const line = it && fi === 0 ? sourceLine(spec, it.id) : "";
      out.push({ kind: "absent", certain: fi !== 3, path: s.path, text: s.text, sentence: sent, claim: name, why: `names ${name}, but nobody and nothing in the game is called that`, ...(line ? { replace: line } : {}) });
      break;
    }
  }
  const gone = [...new Set(out.filter((h) => h.certain).map((h) => h.claim!))];
  if (gone.length) {
    const hit = new Set(out.map((h) => `${h.path}\u0000${h.sentence}`));
    for (const s of readableText(spec)) for (const sent of splitSentences(s.text)) {
      if (hit.has(`${s.path}\u0000${sent}`)) continue;
      const name = gone.find((g) => new RegExp(`(?<![A-Za-z])${esc(g)}(?:['’]s)?(?![A-Za-z])`).test(sent));
      if (!name) continue;
      out.push({ kind: "absent", certain: true, path: s.path, text: s.text, sentence: sent, claim: name, why: `names ${name}, but nobody and nothing in the game is called that` });
    }
  }
  return out;
}

const FUTURE = /\b(?:I|we|she|he|they|you)(?:['’]ll| will| shall)\b|\b[A-Z][a-z]+ will\b/;
const stem = (flag: string) => flag.split("_").slice(0, 2).join("_");

function deadHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  const u = flagUses(spec);
  const set = new Set(u.sets.map((x) => x.flag));
  const read = new Set(u.reads.map((x) => x.flag));
  const never = [...read].filter((f) => !set.has(f));
  if (!never.length) return out;
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => n.choices.forEach((c, ci) => {
    const mine = c.do.filter((a) => a.do === "set_flag" && a.ref && !read.has(a.ref)).map((a) => a.ref);
    for (const g of mine) {
      const waits = never.filter((f) => f !== g && (f.startsWith(g) || g.startsWith(f) || (stem(f) === stem(g) && stem(f).includes("_"))));
      if (!waits.length) continue;
      const f = waits[0]!;
      const rule = spec.rules.find((r) => (r.on === "flag_set" && r.ref === f) || JSON.stringify(r.if ?? []).includes(`"${f}"`));
      if (!rule) continue;
      const others = spec.dialogues.flatMap((x) => x.nodes.flatMap((y) => y.choices)).filter((x) => x !== c && x.do.some((a) => a.do === "set_flag" && (a.ref === g || never.some((w) => w !== f && stem(w) === stem(a.ref ?? "")))));
      const certain = waits.length === 1 && !others.length;
      const why = `promises a result of this choice, but nothing pays it: the choice sets ${g}, and the rule that would (${rule.id}) waits for ${f}, which nothing sets`;
      const label = `dialogues[${di}].nodes[${ni}].choices[${ci}].text`;
      const bracket = /\s*\(([^)]{4,})\)\s*$/.exec(c.text);
      if (bracket) out.push({ kind: "dead", certain, path: label, text: c.text, sentence: c.text, claim: bracket[1]!, why, clause: bracket[0] });
      const ri = d.nodes.findIndex((x) => x.id === c.next);
      const reply = ri >= 0 ? d.nodes[ri] : undefined;
      if (reply) for (const sent of splitSentences(reply.text)) {
        if (!FUTURE.test(sent) || isQuestion(sent) || NEG.test(sent)) continue;
        out.push({ kind: "dead", certain, path: `dialogues[${di}].nodes[${ri}].text`, text: reply.text, sentence: sent, claim: sent, why });
      }
    }
  })));
  return out;
}

function effectHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  const cooked = new Set((spec.recipes ?? []).flatMap((r) => [r.item, ...r.inputs.map((i) => i.item)]));
  const xpUpgrade = (it: Item) => it.kind === "upgrade" && spec.upgrades.some((u) => u.id === it.ref && u.stat === "xp_gain");
  spec.items.forEach((it, ii) => {
    for (const sent of splitSentences(it.desc)) {
      if (NEG.test(sent)) continue;
      if (XP_CLAIM.test(sent) && !xpUpgrade(it) && !XP_FROM_KILLS.test(sent)) out.push({ kind: "effect", certain: true, path: `items[${ii}].desc`, text: it.desc, sentence: sent, claim: sent, why: `says ${it.name} gives experience, but experience comes only from defeating enemies` });
      else if (COOK.test(sent) && !cooked.has(it.id)) out.push({ kind: "effect", certain: it.kind !== "note" || nameForms(it.name).some((f) => namesPhrase(sent, f)), path: `items[${ii}].desc`, text: it.desc, sentence: sent, claim: sent, why: `says ${it.name} can be cooked, but no recipe cooks it` });
    }
  });
  const xpItems = spec.items.filter((i) => i.name.trim().length >= 3 && !xpUpgrade(i));
  for (const s of readableText(spec)) {
    if (/^items\[\d+\]\.desc$|^upgrades\[/.test(s.path)) continue;
    for (const sent of splitSentences(s.text)) {
      if (!XP_USE.test(sent) || NEG.test(sent)) continue;
      const it = xpItems.find((x) => nameForms(x.name).some((f) => namesPhrase(sent, f)));
      if (!it) continue;
      const clause = new RegExp(`,?\\s*and (?:grab|collect|gather|pick up|get)\\b[^.;]*${esc(it.name)}[^.;]*to level up`, "i").exec(sent)?.[0];
      out.push({ kind: "effect", certain: false, path: s.path, text: s.text, sentence: sent, claim: clause?.trim() ?? sent, why: `says ${it.name} levels you up, but experience comes only from defeating enemies`, ...(clause ? { clause } : {}) });
    }
  }
  return out;
}

const BUY = /\b(?:buy|buys|bought|purchase|purchased)\b/i;

function buyHits(spec: Spec): MechanicHit[] {
  const out: MechanicHit[] = [];
  const sold = new Set(spec.npcs.flatMap((n) => n.shop.filter((e) => e.price > 0).map((e) => e.item)));
  const things = spec.items.filter((i) => i.kind !== "currency" && i.id !== spec.progression.currency);
  const props = (spec.properties ?? []).map((p) => p.name);
  for (const s of readableText(spec)) {
    if (/^upgrades\[/.test(s.path)) continue;
    const qm = /^quests\[(\d+)\]\./.exec(s.path);
    const q = qm ? spec.quests[Number(qm[1])] : undefined;
    const own = (/^items\[(\d+)\]\.desc$/.exec(s.path) ?? [])[1];
    for (const sent of splitSentences(s.text)) {
      if (!BUY.test(sent) || isQuestion(sent) || props.some((p) => namesPhrase(sent, p))) continue;
      let it: Item | undefined;
      let at = -1;
      for (const m of sent.matchAll(/\b(?:buy|bought|purchase)\b/gi)) {
        const obj = itemAtStart(spec, sent.slice(m.index! + m[0].length));
        const pron = own !== undefined && /^\s+(?:it|them|more|one)\b/i.test(sent.slice(m.index! + m[0].length));
        const found = obj && things.includes(obj.item) ? obj.item : pron ? spec.items[Number(own)] : undefined;
        if (found) { it = found; at = m.index!; break; }
      }
      if (!it || it.kind === "currency") continue;
      if (negatedAt(sent, at)) continue;
      const freeHere = !!q && !q.stages.some((st) => st.objective.type === "buy") && [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])].some((a) => a.do === "give_item" && a.ref === it!.id);
      if (sold.has(it.id) && !freeHere) continue;
      const replace = own !== undefined ? sourceLine(spec, it.id) || undefined : undefined;
      const certain = !sold.has(it.id) && playerAct(sent, at, true);
      out.push({ kind: "buy", certain, path: s.path, text: s.text, sentence: sent, claim: sent.slice(at).replace(/[,.;!].*$/, ""), why: freeHere ? `says to buy ${it.name}, but this ${spec.open ? "mission" : "quest"} gives it for free${sold.has(it.id) ? " (it is also sold)" : ""}` : `says to buy ${it.name}, but nobody sells it`, ...(replace ? { replace } : {}) });
    }
  }
  return out;
}

export function worldEnemyHits(spec: Spec, world: BuiltWorld): MechanicHit[] {
  if (spec.open) return [];
  const without = new Set(enemyHits(spec).map((h) => `${h.path}\u0000${h.sentence}`));
  const placed = enemyHits(spec, world).filter((h) => !without.has(`${h.path}\u0000${h.sentence}`));
  const said = new Set(mechanicPromiseHits(spec).map((h) => `${h.path}\u0000${h.sentence}`));
  return [...placed, ...carrierHits(spec, world).filter((h) => !said.has(`${h.path}\u0000${h.sentence}`) && !placed.some((x) => x.path === h.path && x.sentence === h.sentence))];
}

export function mechanicPromiseHits(spec: Spec, world?: BuiltWorld): MechanicHit[] {
  const all = [...giftHits(spec), ...sourceHits(spec), ...killHits(spec), ...abilityHits(spec), ...guardHits(spec), ...lostGameHits(spec), ...enemyHits(spec, world), ...setHits(spec), ...deadHits(spec), ...absentHits(spec), ...effectHits(spec), ...buyHits(spec), ...carrierHits(spec, world), ...gateHits(spec)];
  const seen = new Set<string>();
  return all.filter((h) => { const k = `${h.path}\u0000${h.sentence}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

export function mechanicMessage(h: MechanicHit): { message: string; hint: string } {
  const fix = h.replace ? `Rewrite it as "${h.replace}".` : h.clause ? `Cut "${h.clause.trim()}" from the sentence.` : "Drop the sentence, or make the game do what it says.";
  return {
    message: `"${h.sentence.slice(0, 120)}" ${h.why}.`,
    hint: h.certain ? fix : `Check it: the line may mean something else. If it is false: ${fix.charAt(0).toLowerCase()}${fix.slice(1)}`,
  };
}
