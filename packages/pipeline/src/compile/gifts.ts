import type { GameSpec } from "@gen/spec";
import { buildModel, createStaticCheck, doubledGifts, paidBy, payPlace, repeatedHandouts, type Gift } from "@gen/verify";
import { objectUsed } from "@gen/verify/chests";
import { regionOrder } from "./solver";

type Spec = GameSpec;
type Action = Spec["rules"][number]["do"][number];
type Fix = (msg: string) => void;

const ONE_BY_ONE = 4;
const check = createStaticCheck({ gifts: false, maxStates: 4_000 });

const errors = (spec: Spec) => check(structuredClone(spec)).issues.filter((i) => i.severity === "error").map((i) => i.code).sort();
const noWorse = (before: string[], after: string[]) => {
  const left = [...before];
  return after.every((c) => { const i = left.indexOf(c); if (i < 0) return false; left.splice(i, 1); return true; });
};

function listAt(spec: Spec, path: string): { list: Action[] | Spec["player"]["items"]; at: number } | null {
  const m = /^(.*)\[(\d+)\]$/.exec(path);
  if (!m) return null;
  let v: unknown = spec;
  for (const key of m[1]!.split(/[.[\]]+/).filter(Boolean)) v = (v as Record<string, unknown>)?.[key];
  return Array.isArray(v) ? { list: v, at: Number(m[2]) } : null;
}

function dropPaths(spec: Spec, paths: string[]): void {
  const found = paths.map((p) => listAt(spec, p)).filter((x) => x !== null);
  for (const { list, at } of found.sort((a, b) => b.at - a.at)) list.splice(at, 1);
  spec.rules = spec.rules.filter((r) => r.do.length > 0);
}

function teachAfter(spec: Spec, g: Gift): boolean {
  const ability = spec.items.find((i) => i.id === g.item && i.kind === "ability")?.ref;
  if (!ability || (spec.player.abilities as string[]).includes(ability)) return true;
  const place = payPlace(buildModel(spec), g.quest, g.stage);
  if (!place) return false;
  const order = regionOrder(spec);
  const early = (r: string) => order.indexOf(r) >= 0 && order.indexOf(r) < order.indexOf(place.region);
  const isTeach = (b: Spec["regions"][number]["beats"][number]) => b.beat === "teach" && b.ref === ability;
  let moved = false;
  for (const r of spec.regions) if (early(r.id)) {
    const n = r.beats.length;
    r.beats = r.beats.filter((b) => !isTeach(b));
    moved ||= r.beats.length < n;
  }
  const region = spec.regions.find((r) => r.id === place.region)!;
  const last = region.beats.findIndex((b) => b.beat === "exit" || b.beat === "boss");
  const at = place.beat >= 0 ? place.beat : (last < 0 ? region.beats.length : last) - 1;
  const paidAt = region.beats[at];
  const before = region.beats.filter((b, i) => i < at && isTeach(b));
  region.beats = region.beats.filter((b) => !before.includes(b));
  if ((moved || before.length) && !region.beats.some(isTeach)) region.beats.splice(region.beats.indexOf(paidAt!) + 1, 0, { beat: "teach", ref: ability });
  return true;
}

function onlyPaid(spec: Spec, g: Gift): Spec | null {
  if (g.placed.some((s) => s.type === "object" && objectUsed(spec, s.object))) return null;
  const next = structuredClone(spec);
  if (!teachAfter(next, g)) return null;
  const objects = new Set(g.placed.flatMap((s) => (s.type === "object" ? [s.object] : [])));
  next.objects = next.objects.filter((o) => !objects.has(o.id));
  for (const r of next.regions) r.beats = r.beats.filter((b) => !(b.beat === "treasure" && b.ref === g.item));
  const keep = g.payers.find((p) => p.startsWith("quests")) ?? g.payers[0]!;
  dropPaths(next, g.payers.filter((p) => p !== keep));
  return next;
}

function takeOut(spec: Spec, only?: string, tried = new Set<string>()): { next: Spec; said: string[] } {
  let next = spec;
  const said: string[] = [];
  for (;;) {
    const g = doubledGifts(next, { early: false }).find((x) => !tried.has(x.item) && (!only || x.item === only));
    if (!g) return { next, said };
    tried.add(g.item);
    const one = onlyPaid(next, g);
    if (!one) continue;
    next = one;
    said.push(`item ${g.item}: "${next.quests[g.quest]!.stages[g.stage]!.text}" pays it; ${g.placed.length === 1 ? "the chest that also held it was" : "the chests that also held it were"} taken out${g.payers.length > 1 ? ", and it is paid once" : ""}`);
  }
}

interface Known { errors?: string[] }

const known = (spec: Spec, k: Known) => (k.errors ??= errors(spec));

function keepPaid(spec: Spec, fix: Fix, k: Known): void {
  const take = ({ next, said }: ReturnType<typeof takeOut>) => {
    Object.assign(spec, { objects: next.objects, regions: next.regions, rules: next.rules, dialogues: next.dialogues, quests: next.quests });
    said.forEach(fix);
  };
  const all = takeOut(spec);
  if (!all.said.length) return;
  const kept = errors(all.next);
  if (noWorse(known(spec, k), kept)) { k.errors = kept; return take(all); }
  if (all.said.length === 1) return;
  for (const { item } of doubledGifts(spec, { early: false }).slice(0, ONE_BY_ONE)) {
    const one = takeOut(spec, item);
    if (!one.said.length) continue;
    const after = errors(one.next);
    if (!noWorse(known(spec, k), after)) continue;
    k.errors = after;
    take(one);
  }
}

function otherUse(spec: Spec, item: string): boolean {
  const receives = (id: string) => spec.quests.some((q) => q.stages.some((st) => st.objective.type === "deliver" && st.objective.to === id && st.objective.ref === item));
  return spec.regions.some((r) => r.connections.some((c) => c.gate?.ref === item))
    || spec.objects.some((o) => (o.gate?.ref === item && !receives(o.id)) || (o.type === "altar" && o.item === item))
    || JSON.stringify([spec.rules, spec.quests, spec.dialogues]).includes(`"do":"take_item","ref":"${item}"`);
}

function oneHandout(spec: Spec, item: string): { next: Spec; line: string } | null {
  const h = repeatedHandouts(spec).find((x) => x.item === item);
  if (!h || otherUse(spec, h.item)) return null;
  const full = h.handouts.filter((x) => x.n >= h.need).map((x) => x.path);
  const asks = spec.quests.map((q) => q.stages.findIndex((st) => st.objective.type === "deliver" && st.objective.ref === h.item));
  if (asks.filter((k) => k >= 0).length !== 1) return null;
  const quest = asks.findIndex((k) => k >= 0);
  const byStage = full.find((p) => { const m = /^quests\[(\d+)\]\.stages\[(\d+)\]\.then/.exec(p); return !!m && Number(m[1]) === quest && Number(m[2]) < asks[quest]!; });
  const atStart = full.find((p) => { const m = /^rules\[(\d+)\]/.exec(p); const r = m && spec.rules[Number(m[1])]; return !!r && r.on === "game_start" && !r.if.length; });
  const keep = byStage ?? full.find((p) => p.startsWith("player.")) ?? atStart;
  if (!keep) return null;
  const next = structuredClone(spec);
  dropPaths(next, h.handouts.map((x) => x.path).filter((p) => p !== keep));
  return { next, line: `item ${h.item}: handed out ${h.handouts.length} times for ${h.need} needed; now once, at ${keep}` };
}

function handOutOnce(spec: Spec, fix: Fix, k: Known): void {
  const take = (next: Spec, lines: string[], now: string[]) => {
    Object.assign(spec, { player: next.player, rules: next.rules, quests: next.quests, dialogues: next.dialogues });
    lines.forEach(fix);
    k.errors = now;
  };
  let next = spec;
  const lines: string[] = [];
  const items: string[] = [];
  for (const { item } of repeatedHandouts(spec)) {
    const one = oneHandout(next, item);
    if (!one) continue;
    next = one.next;
    lines.push(one.line);
    items.push(item);
  }
  if (!items.length) return;
  const all = errors(next);
  if (noWorse(known(spec, k), all)) return take(next, lines, all);
  if (items.length === 1) return;
  for (const item of items.slice(0, ONE_BY_ONE)) {
    const one = oneHandout(spec, item);
    if (!one) continue;
    const now = errors(one.next);
    if (noWorse(known(spec, k), now)) take(one.next, [one.line], now);
  }
}

function settlePayingAltars(spec: Spec, fix: Fix): void {
  for (const o of spec.objects) {
    if (o.type !== "altar") continue;
    const steps = spec.quests.flatMap((q, quest) => q.stages.flatMap((st, stage) => (st.objective.type === "deliver" && st.objective.to === o.id ? [{ q, st, quest, stage }] : [])));
    if (!steps.length || steps.some((s) => s.st.objective.ref === o.item)) continue;
    const g = o.gate;
    if (g?.kind === "items" && steps.every((s) => s.q.auto && s.st.objective.ref === g.ref && g.n <= Math.max(1, s.st.objective.n))) delete o.gate;
    if (!o.item) continue;
    const sources = buildModel(spec).itemSources.get(o.item) ?? [];
    const paid = sources.some((s) => {
      const by = s.type === "action" ? paidBy(spec, s.path) : null;
      return !!by && steps.some((x) => x.quest === by.quest && x.stage === by.stage);
    });
    if (sources.length && !paid) continue;
    const item = o.item;
    if (!sources.length) steps[0]!.st.then.push({ do: "give_item", ref: item, n: 1, at: "", text: "" });
    o.item = "";
    fix(`object ${o.id}: it asked for ${item}, which the delivery to it pays; it asks only for the delivery now`);
  }
}

export function settleGifts(spec: Spec, fix: Fix): void {
  if (spec.open) return;
  settlePayingAltars(spec, fix);
  const k: Known = {};
  keepPaid(spec, fix, k);
  handOutOnce(spec, fix, k);
}
