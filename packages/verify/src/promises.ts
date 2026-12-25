import type { GameSpec, Item, Quest, QuestStage } from "@gen/spec";
import type { Ctx } from "./context";
import { obtainableAbilities } from "./checklist";
import { scatteredItems, staticSupply } from "./supply";
import { namesPhrase, readableText } from "./text";
import { mechanicMessage, mechanicPromiseHits } from "./mechanics";

type Spec = GameSpec;

const PROMISED_KINDS = new Set<Item["kind"]>(["ability", "key", "quest", "upgrade"]);

export function hasSource(spec: Spec, item: string, scattered = scatteredItems(spec)): boolean {
  return staticSupply(spec, item, scattered).sources > 0;
}

export const abilityPhrase = (id: string) => id.replace(/_/g, " ").trim();

export function unkeptAbilities(spec: Spec): string[] {
  const have = obtainableAbilities(spec);
  const promised = new Set<string>();
  for (const it of spec.items) if (it.kind === "ability" && it.ref) promised.add(it.ref);
  for (const c of spec.brief.checklist) if (c.check === "has_ability" && c.ref) promised.add(c.ref);
  return [...promised].filter((a) => !have.has(a)).sort();
}

export function unsourcedItems(spec: Spec): Item[] {
  const scattered = scatteredItems(spec);
  return spec.items.filter((it) => PROMISED_KINDS.has(it.kind) && !hasSource(spec, it.id, scattered));
}

export function unkeptNames(spec: Spec): string[] {
  const out = new Set<string>();
  for (const it of unsourcedItems(spec)) if (it.name.trim().length >= 3) out.add(it.name);
  for (const a of unkeptAbilities(spec)) if (abilityPhrase(a).length >= 3) out.add(abilityPhrase(a));
  return [...out];
}

export function unkeptPromiseHits(spec: Spec, names = unkeptNames(spec)): { path: string; text: string; names: string[] }[] {
  if (!names.length) return [];
  const own = new Set(unsourcedItems(spec).map((it) => `items[${spec.items.indexOf(it)}].desc`));
  const out: { path: string; text: string; names: string[] }[] = [];
  for (const s of readableText(spec)) {
    if (own.has(s.path)) continue;
    const hit = names.filter((n) => namesPhrase(s.text, n));
    if (hit.length) out.push({ path: s.path, text: s.text, names: hit });
  }
  return out;
}

export interface Condition {
  what: "stealth" | "timer" | "fishing";
  re: RegExp;
  clause: RegExp;
}

export const CONDITIONS: readonly Condition[] = [
  {
    what: "stealth",
    re: /\b(?:without (?:being|getting) (?:seen|spotted|noticed|caught|detected)|unseen|unnoticed|undetected|stay hidden|keep hidden|quietly|stealthily|silently|sneak(?:s|ing)?|on the quiet)\b/i,
    clause: /,?\s*\b(?:without (?:being|getting) (?:seen|spotted|noticed|caught|detected)|unseen|unnoticed|undetected|quietly|stealthily|silently|on the quiet)\b/gi,
  },
  {
    what: "timer",
    re: /\b(?:before (?:the )?(?:time|clock|timer) runs out|against the clock|beat the clock|within \d+ (?:seconds|minutes)|in under \d+ (?:seconds|minutes))\b/i,
    clause: /,?\s*\b(?:before (?:the )?(?:time|clock|timer) runs out|against the clock|within \d+ (?:seconds|minutes)|in under \d+ (?:seconds|minutes))\b/gi,
  },
  {
    what: "fishing",
    re: /\b(?:catch(?:es|ing)?|fish(?:ing)? for|reel(?:s|ing)? in|cast(?:ing)? (?:a|your) line)\b/i,
    clause: /$^/g,
  },
];

const TAUGHT = /\b(?:teach(?:es)?(?: you)?|learns?|lets? you|how) to (?:sneak|move quietly|stay hidden)\w*/gi;

export function sets(c: Condition, text: string): boolean {
  return c.re.test(text.replace(TAUGHT, " "));
}

function fishItems(spec: Spec): Set<string> {
  return new Set((spec.creatures ?? []).filter((c) => c.kind === "fish").flatMap((c) => c.drops.map((d) => d.item)));
}

export function keepsCondition(spec: Spec, st: QuestStage, what: Condition["what"]): boolean {
  const o = st.objective;
  const fails = st.fail ?? [];
  switch (what) {
    case "stealth": return o.type === "tail" || fails.some((f) => f.kind === "spotted");
    case "timer": return !!st.timer || fails.some((f) => f.kind === "time_out");
    case "fishing": {
      if (!["collect", "deliver", "gather"].includes(o.type) || !fishItems(spec).has(o.ref)) return true;
      return !(st.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === o.ref);
    }
  }
}

export interface ConditionHit {
  path: string;
  quest: number;
  stage: number;
  what: Condition["what"];
  text: string;
}

export function unkeptConditions(spec: Spec): ConditionHit[] {
  if (!spec.open) return [];
  const out: ConditionHit[] = [];
  spec.quests.forEach((q, qi) => {
    q.stages.forEach((st, si) => {
      for (const c of CONDITIONS) if (sets(c, st.text) && !keepsCondition(spec, st, c.what)) out.push({ path: `quests[${qi}].stages[${si}].text`, quest: qi, stage: si, what: c.what, text: st.text });
    });
    for (const c of CONDITIONS) {
      if (c.what === "fishing" || !q.desc || !sets(c, q.desc)) continue;
      if (!q.stages.some((st) => keepsCondition(spec, st, c.what))) out.push({ path: `quests[${qi}].desc`, quest: qi, stage: -1, what: c.what, text: q.desc });
    }
  });
  return out;
}

const THING_KINDS = new Set<Item["kind"]>(["tool", "weapon", "armor", "ability", "key", "quest", "upgrade", "blueprint", "vehicle"]);

export function stageRefs(spec: Spec, st: QuestStage): Set<string> {
  const out = new Set<string>();
  const o = st.objective;
  if (o.ref) out.add(o.ref);
  if (o.to) out.add(o.to);
  if (o.type === "craft") for (const r of spec.recipes ?? []) if (r.item === o.ref) { for (const i of r.inputs) out.add(i.item); if (r.station) out.add(r.station); }
  if (o.type === "build") for (const b of spec.blocks ?? []) if (b.id === o.ref && b.item) out.add(b.item);
  if (o.type === "gather") for (const b of spec.blocks ?? []) if (b.drops.some((d) => d.item === o.ref)) for (const it of spec.items) if (it.kind === "tool" && it.ref === b.tool) out.add(it.id);
  if (o.type === "reach" || o.type === "drive") {
    const to = o.type === "reach" ? o.ref : o.to;
    const region = spec.regions.find((r) => r.id === to || r.landmarks.some((l) => l.id === to))?.id ?? to;
    for (const r of spec.regions) for (const c of r.connections) {
      if (c.to !== region || !c.gate?.ref) continue;
      out.add(c.gate.ref);
      if (c.gate.kind === "tool") for (const it of spec.items) if (it.kind === "tool" && it.ref === c.gate.ref && it.n >= c.gate.n) out.add(it.id);
    }
  }
  for (const ob of spec.objects) if (ob.gate?.ref && (ob.id === o.ref || ob.at === o.ref || ob.at === o.to)) out.add(ob.gate.ref);
  addActions(spec, out, [...(st.begin ?? []), ...st.then]);
  for (const b of spec.blocks ?? []) if (b.item && out.has(b.id)) out.add(b.item);
  return out;
}

function addActions(spec: Spec, out: Set<string>, actions: readonly { do: string; ref: string; at?: string }[]): void {
  for (const a of actions) {
    if (a.ref) out.add(a.ref);
    if (a.at) out.add(a.at);
    if (a.do === "unlock_recipe") for (const r of spec.recipes ?? []) if (r.id === a.ref) out.add(r.item);
  }
}

export function questRefs(spec: Spec, q: Quest): Set<string> {
  const out = new Set<string>();
  for (const st of q.stages) for (const r of stageRefs(spec, st)) out.add(r);
  addActions(spec, out, q.rewards);
  for (const g of q.mission?.requires ?? []) if (g.ref) out.add(g.ref);
  return out;
}

const plural = (name: string) => (/s$/i.test(name) ? name : /(x|z|ch|sh)$/i.test(name) ? `${name}es` : `${name}s`);

const MATERIAL_FORMS: Record<string, string> = { wood: "wooden", wooden: "wood", gold: "golden", golden: "gold" };

export function nameForms(name: string): string[] {
  const out = [name, plural(name)];
  const m = /^(\S+)(\s.+)$/.exec(name.trim());
  const other = m ? MATERIAL_FORMS[m[1]!.toLowerCase()] : undefined;
  if (m && other) {
    const alt = `${/^[A-Z]/.test(m[1]!) ? other.charAt(0).toUpperCase() + other.slice(1) : other}${m[2]}`;
    out.push(alt, plural(alt));
  }
  return out;
}

export function itemsNamed(spec: Spec, text: string, kinds: ReadonlySet<Item["kind"]> = THING_KINDS): Item[] {
  let rest = ` ${text} `;
  const out: Item[] = [];
  const all = [...spec.items].filter((it) => it.name.trim().length >= 3).sort((a, b) => b.name.length - a.name.length);
  for (const it of all) {
    const forms = nameForms(it.name);
    const hit = forms.find((f) => namesPhrase(rest, f));
    if (!hit) continue;
    if (kinds.has(it.kind)) out.push(it);
    for (const f of forms.filter((x, i) => i % 2 === 0)) {
      const esc = f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      rest = rest.replace(new RegExp(`${esc}(?:e?s)?`, "gi"), " ");
    }
  }
  return out;
}

export interface StrayHit {
  path: string;
  quest: number;
  stage: number;
  items: string[];
  text: string;
}

export function strayItems(spec: Spec): StrayHit[] {
  if (!spec.open) return [];
  const out: StrayHit[] = [];
  spec.quests.forEach((q, qi) => {
    if (!q.mission) return;
    const all = questRefs(spec, q);
    const stray = (text: string, refs: Set<string>) => itemsNamed(spec, text).filter((it) => !refs.has(it.id)).map((it) => it.id);
    const d = q.desc ? stray(q.desc, all) : [];
    if (d.length) out.push({ path: `quests[${qi}].desc`, quest: qi, stage: -1, items: d, text: q.desc });
    q.stages.forEach((st, si) => {
      const s = stray(st.text, stageRefs(spec, st));
      if (s.length) out.push({ path: `quests[${qi}].stages[${si}].text`, quest: qi, stage: si, items: s, text: st.text });
    });
  });
  return out;
}

export function oneOff(spec: Spec, item: string): boolean {
  const it = spec.items.find((i) => i.id === item);
  if (!it) return false;
  if (it.kind === "tool" || it.kind === "weapon" || it.kind === "armor") return true;
  return it.kind === "block" && (spec.blocks ?? []).some((b) => b.id === it.ref && b.kind === "station");
}

export function consumed(spec: Spec, item: string): boolean {
  if ((spec.recipes ?? []).some((r) => r.inputs.some((i) => i.item === item))) return true;
  if (spec.quests.some((q) => q.stages.some((s) => s.objective.type === "deliver" && s.objective.ref === item))) return true;
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate), ...spec.quests.flatMap((q) => q.mission?.requires ?? [])];
  return gates.some((g) => !!g && g.kind === "items" && g.ref === item);
}

export interface RepeatedCraft {
  quest: number;
  stage: number;
  item: string;
  first: string;
}

export function storyOrder(spec: Spec): number[] {
  const story = spec.quests.map((q, i) => ({ q, i })).filter(({ q }) => q.mission?.kind === "story" || q.mission?.kind === "finale");
  const ids = new Set(story.map(({ q }) => q.id));
  const out: number[] = [];
  const placed = new Set<string>();
  for (let round = 0; round < story.length && out.length < story.length; round++) {
    for (const { q, i } of story) {
      if (placed.has(q.id)) continue;
      const needs = (q.mission?.requires ?? []).filter((r) => r.kind === "quest" && r.ref && ids.has(r.ref)).map((r) => r.ref!);
      if (needs.every((r) => placed.has(r))) (placed.add(q.id), out.push(i));
    }
  }
  for (const { q, i } of story) if (!placed.has(q.id)) out.push(i);
  return out;
}

export function repeatedCrafts(spec: Spec): RepeatedCraft[] {
  const out: RepeatedCraft[] = [];
  const made = new Map<string, string>();
  for (const qi of storyOrder(spec)) {
    const q = spec.quests[qi]!;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "craft" || o.n > 1 || !oneOff(spec, o.ref) || consumed(spec, o.ref)) return;
      const first = made.get(o.ref);
      if (first && first !== q.id) out.push({ quest: qi, stage: si, item: o.ref, first });
      else made.set(o.ref, q.id);
    });
  }
  return out;
}

const COUNTED = new Set(["collect", "deliver", "gather", "craft", "build", "defeat", "destroy", "tame"]);
const escRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function askedCounts(spec: Spec, id: string, quest?: Quest): number[] {
  const out = new Set<number>();
  for (const q of quest ? [quest] : spec.quests) for (const st of q.stages) if (COUNTED.has(st.objective.type) && st.objective.ref === id) out.add(Math.max(1, st.objective.n));
  if (!quest) for (const g of [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)]) if (g && g.kind === "items" && g.ref === id) out.add(g.n);
  return [...out];
}

export interface CountHit { path: string; text: string; name: string; said: number; asked: number }

export function quotedCountHits(spec: Spec): CountHit[] {
  const out: CountHit[] = [];
  const things = [
    ...spec.items.filter((i) => i.kind !== "currency" && i.id !== spec.progression.currency).map((i) => ({ id: i.id, name: i.name })),
    ...spec.enemies.map((e) => ({ id: e.id, name: e.name })),
  ].filter((x) => x.name.trim().length >= 3);
  const paths: { path: string; text: string; quest?: Quest }[] = [];
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => paths.push({ path: `dialogues[${di}].nodes[${ni}].text`, text: n.text })));
  spec.quests.forEach((q, qi) => paths.push({ path: `quests[${qi}].desc`, text: q.desc, quest: q }));
  spec.text.intro.forEach((t, i) => paths.push({ path: `text.intro[${i}]`, text: t }));
  for (const p of paths) {
    if (!/\d/.test(p.text)) continue;
    for (const t of things) {
      const own = askedCounts(spec, t.id, p.quest);
      const all = p.quest && !own.length ? askedCounts(spec, t.id) : own;
      if (all.length !== 1) continue;
      const asked = all[0]!;
      const re = new RegExp(`\\b(\\d+)\\s+(?:more\\s+)?(?:the\\s+)?${escRe(t.name.replace(/^the\s+/i, ""))}(?:e?s)?\\b`, "gi");
      for (const m of p.text.matchAll(re)) {
        const said = Number(m[1]);
        if (said !== asked && said <= 999) out.push({ path: p.path, text: p.text, name: t.name, said, asked });
      }
    }
  }
  return out;
}

const nameOf = (spec: Spec, id: string) => spec.items.find((i) => i.id === id)?.name ?? id;

export function checkPromises(ctx: Ctx): void {
  const spec = ctx.spec;
  for (const h of unkeptPromiseHits(spec)) {
    ctx.add("text.promise_unkept", h.path, `"${h.text.slice(0, 120)}" promises ${h.names.map((n) => `"${n}"`).join(", ")}, which the player can never get.`,
      "Place what grants it where the player can reach it, or drop the sentence that promises it.");
  }
  for (const h of mechanicPromiseHits(spec)) {
    const m = mechanicMessage(h);
    ctx.add("text.promise_unkept", h.path, m.message, m.hint);
  }
  for (const h of unkeptConditions(spec)) {
    const why = h.what === "stealth" ? "says to stay unseen, but nothing fails when the player is seen" : h.what === "timer" ? "says there is a time limit, but the stage has no timer" : "says to catch fish, but the stage puts the fish on the ground";
    ctx.add("text.condition_unkept", h.path, `"${h.text.slice(0, 120)}" ${why}.`, "Rewrite the line from what the stage asks, or give the stage the condition.");
  }
  for (const h of strayItems(spec)) {
    ctx.add("text.stray_item", h.path, `"${h.text.slice(0, 120)}" names ${h.items.map((i) => nameOf(spec, i)).join(", ")}, which ${h.stage < 0 ? "none of the mission's stages asks for" : "the stage does not ask for"}.`,
      "Name what the stages ask for, or rewrite the line from them.");
  }
  for (const h of quotedCountHits(spec)) {
    ctx.add("text.count_mismatch", h.path, `"${h.text.slice(0, 120)}" asks for ${h.said} ${h.name}, but the game asks for ${h.asked}.`,
      `Say ${h.asked}, or change the objective's count.`);
  }
  for (const r of repeatedCrafts(spec)) {
    const q = spec.quests[r.quest]!;
    ctx.add("open.craft_repeated", `quests[${r.quest}].stages[${r.stage}].objective`, `Mission ${q.id} asks the player to make ${nameOf(spec, r.item)} again; mission ${r.first} already did, and it is kept.`,
      "Ask for the next tier, or drop the stage.");
  }
}
