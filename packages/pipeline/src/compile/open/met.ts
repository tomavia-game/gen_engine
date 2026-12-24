import type { Action, GameSpec, Quest, QuestStage } from "@gen/spec";
import { clip } from "../../util/text";
import { giveRuleFor, sharedTail } from "./altars";
import { dropStage } from "./stagedrop";

type Fix = (m: string) => void;

const KEPT = new Set(["quest", "key", "weapon"]);

interface Facts {
  spec: GameSpec;
  lmRegion: Map<string, string>;
  before: Map<string, Set<string>>;
}

function facts(spec: GameSpec): Facts {
  const lmRegion = new Map<string, string>();
  for (const r of spec.regions) for (const l of r.landmarks) lmRegion.set(l.id, r.id);
  const direct = new Map(spec.quests.map((q) => [q.id, (q.mission?.requires ?? []).filter((g) => g.kind === "quest").map((g) => g.ref)]));
  const before = new Map<string, Set<string>>();
  const walk = (id: string, seen: Set<string>): Set<string> => {
    const have = before.get(id);
    if (have) return have;
    const out = new Set<string>();
    seen.add(id);
    for (const d of direct.get(id) ?? []) {
      if (seen.has(d)) continue;
      out.add(d);
      for (const x of walk(d, seen)) out.add(x);
    }
    seen.delete(id);
    before.set(id, out);
    return out;
  };
  for (const q of spec.quests) walk(q.id, new Set());
  return { spec, lmRegion, before };
}

const actionsOf = (st: QuestStage): Action[] => [...(st.begin ?? []), ...st.then];

function placeIds(f: Facts, id: string): string[] {
  if (!id) return [];
  const r = f.lmRegion.get(id);
  if (r) return [id, r];
  return f.spec.regions.some((x) => x.id === id) ? [id] : [];
}

function personPlace(f: Facts, q: Quest, upTo: number, npc: string): string[] {
  const s = f.spec;
  const moves = (st: QuestStage) => ((st.objective.type === "escort" || st.objective.type === "tail") && st.objective.ref === npc) || actionsOf(st).some((a) => a.do === "recruit" && a.ref === npc);
  const before = f.before.get(q.id) ?? new Set<string>();
  if (q.stages.slice(0, upTo + 1).some(moves)) return [];
  if (s.quests.some((x) => before.has(x.id) && (x.stages.some(moves) || x.rewards.some((a) => a.do === "recruit" && a.ref === npc)))) return [];
  if ((s.open?.life?.companions ?? []).some((c) => c.npc === npc && !!c.after && before.has(c.after))) return [];
  const n = s.npcs.find((x) => x.id === npc);
  return n ? [...(n.at ? [n.at] : []), n.region].filter(Boolean) : [];
}

const spawnAt = (st: QuestStage, kind: string, ref: string) => (st.begin ?? []).find((a) => a.do === kind && a.ref === ref && a.at)?.at ?? "";

function endsAt(f: Facts, q: Quest, si: number): Set<string> {
  const s = f.spec;
  if (si < 0) {
    const m = q.mission!;
    return new Set(m.giver ? personPlace(f, q, -1, m.giver) : placeIds(f, m.at));
  }
  const st = q.stages[si]!;
  const o = st.objective;
  const out: string[] = [];
  switch (o.type) {
    case "reach":
      out.push(...placeIds(f, o.ref));
      break;
    case "talk":
      out.push(...personPlace(f, q, si, o.ref));
      break;
    case "deliver": {
      const obj = s.objects.find((x) => x.id === o.to);
      if (obj) out.push(...placeIds(f, obj.at || obj.region));
      else out.push(...personPlace(f, q, si, o.to));
      break;
    }
    case "drive":
    case "steal":
    case "race":
      out.push(...placeIds(f, o.to));
      break;
    case "escort": {
      const r = f.lmRegion.get(o.to) ?? (s.regions.some((x) => x.id === o.to) ? o.to : "");
      if (r) out.push(r);
      break;
    }
    case "defeat": {
      const boss = s.regions.find((r) => r.boss === o.ref);
      if (s.bosses.some((b) => b.id === o.ref)) {
        if (boss) out.push(boss.id);
      } else out.push(...placeIds(f, spawnAt(st, "spawn_enemy", o.ref)));
      break;
    }
    case "collect":
      out.push(...placeIds(f, spawnAt(st, "spawn_item", o.ref)));
      break;
    case "destroy":
    case "activate": {
      const targets = s.objects.filter((x) => x.id === o.ref || (o.type === "destroy" && x.id.startsWith(`${o.ref}_`)));
      const at = targets[0]?.at ?? "";
      if (targets.length && at && targets.every((x) => x.at === at)) out.push(...placeIds(f, at));
      break;
    }
    case "clear":
      out.push(...placeIds(f, o.ref));
      break;
    default:
      break;
  }
  return new Set(out);
}

const given = (acts: readonly Action[], item: string) => acts.reduce((n, a) => n + (a.do === "give_item" && a.ref === item ? Math.max(1, a.n) : 0), 0);

const givenIn = (q: Quest, item: string, from: number, to: number) => q.stages.slice(Math.max(0, from), Math.max(0, to)).reduce((n, st) => n + given(actionsOf(st), item), 0);

const takes = (acts: readonly Action[], item: string) => acts.some((a) => a.do === "take_item" && a.ref === item);

function usedAnywhere(s: GameSpec, item: string): boolean {
  if ((s.recipes ?? []).some((r) => r.inputs.some((x) => x.item === item))) return true;
  if ((s.creatures ?? []).some((c) => c.food === item)) return true;
  const gates = [...s.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...s.objects.map((x) => x.gate)];
  if (gates.some((g) => g && g.kind === "key" && g.ref === item)) return true;
  if (s.dialogues.some((d) => d.nodes.some((n) => takes(n.do, item) || n.choices.some((c) => takes(c.do, item))))) return true;
  return s.rules.some((r) => takes(r.do, item));
}

function stageUses(s: GameSpec, st: QuestStage, item: string): boolean {
  const o = st.objective;
  if (o.type === "deliver" && o.ref === item) return true;
  if (o.type === "build" && (o.ref === item || s.items.find((i) => i.id === item)?.ref === o.ref)) return true;
  return takes(actionsOf(st), item);
}

function surelyHeld(f: Facts, q: Quest, si: number, item: string): number {
  const s = f.spec;
  const it = s.items.find((x) => x.id === item);
  if (!it || !KEPT.has(it.kind) || item === s.progression.currency || usedAnywhere(s, item)) return 0;
  if (q.stages.slice(0, si).some((st) => stageUses(s, st, item))) return 0;
  const here = (from: number) => givenIn(q, item, from, si) + given(q.stages[si]!.begin ?? [], item);
  let best = here(0);
  for (let j = 0; j < si; j++) {
    const o = q.stages[j]!.objective;
    if (o.type === "collect" && o.ref === item) best = Math.max(best, o.n + given(q.stages[j]!.then, item) + here(j + 1));
  }
  const others = s.quests.filter((x) => x !== q);
  if (others.some((x) => takes(x.rewards, item) || x.stages.some((st) => stageUses(s, st, item)))) return best;
  const before = [...(f.before.get(q.id) ?? [])].map((id) => s.quests.find((x) => x.id === id)).filter((x): x is Quest => !!x);
  const all = (x: Quest) => given(x.rewards, item) + givenIn(x, item, 0, x.stages.length);
  const start = s.player.items.filter((x) => x.item === item).reduce((n, x) => n + x.n, 0);
  best = Math.max(best, start + before.reduce((n, x) => n + all(x), 0) + here(0));
  for (const a of before) {
    a.stages.forEach((st, j) => {
      if (st.objective.type !== "collect" || st.objective.ref !== item) return;
      const later = before.filter((d) => f.before.get(d.id)?.has(a.id)).reduce((n, d) => n + all(d), 0);
      best = Math.max(best, st.objective.n + given(st.then, item) + givenIn(a, item, j + 1, a.stages.length) + given(a.rewards, item) + later + here(0));
    });
  }
  return best;
}

function placesFoes(s: GameSpec, region: string): boolean {
  const r = s.regions.find((x) => x.id === region);
  if (!r || r.layout !== "top_open" || r.boss) return true;
  const members = new Set(s.enemies.map((e) => e.id));
  for (const f of s.factions ?? []) {
    if ((f.kind !== "gang" && f.kind !== "raiders") || !f.members.some((m) => members.has(m))) continue;
    if (f.turf.length ? f.turf.includes(region) : f.kind === "raiders" && !(r.district?.safe || r.difficulty < 2)) return true;
  }
  return false;
}

function followsBy(f: Facts, q: Quest, si: number, npc: string): boolean {
  const s = f.spec;
  const before = f.before.get(q.id) ?? new Set<string>();
  const recruits = (acts: readonly Action[]) => acts.some((a) => a.do === "recruit" && a.ref === npc);
  if (q.stages.slice(0, si).some((st) => recruits(actionsOf(st))) || recruits(q.stages[si]?.begin ?? [])) return true;
  if (s.quests.some((x) => before.has(x.id) && (recruits(x.rewards) || x.stages.some((st) => recruits(actionsOf(st)))))) return true;
  return (s.open?.life?.companions ?? []).some((c) => c.npc === npc && !!c.after && before.has(c.after));
}

const lmName = (s: GameSpec, id: string) => s.regions.flatMap((r) => r.landmarks).find((l) => l.id === id)?.name || s.regions.find((r) => r.id === id)?.name || id;

function convert(f: Facts, q: Quest, fix: Fix): void {
  const s = f.spec;
  q.stages.forEach((st, si) => {
    const o = st.objective;
    if (o.type === "clear" && !placesFoes(s, o.ref)) {
      const own = (st.begin ?? []).find((a) => a.do === "spawn_enemy" && a.ref);
      const sent = own ?? q.stages.slice(0, si).reverse().flatMap((x) => (x.begin ?? []).filter((a) => a.do === "spawn_enemy" && a.ref && f.lmRegion.get(a.at) === o.ref))[0];
      if (sent) {
        st.objective = { type: "defeat", ref: sent.ref, to: "", n: Math.max(1, sent.n) };
        fix(`mission ${q.id} stage ${si + 1}: clear ${o.ref}, where the world places no foes, passed once the player had been there; it is a defeat of the ${Math.max(1, sent.n)} ${sent.ref} ${own ? "it sends" : "sent there"}`);
      } else {
        st.objective = { type: "reach", ref: o.ref, to: "", n: 1 };
        st.text = clip(`Go to ${lmName(s, o.ref)}`, 80);
        fix(`mission ${q.id} stage ${si + 1}: clear ${o.ref}, where the world places no foes, passed once the player had been there; it is a reach of ${o.ref}`);
      }
      return;
    }
    if ((o.type === "escort" || o.type === "tail") && o.to) {
      const n = s.npcs.find((x) => x.id === o.ref);
      if (!n || !n.at || n.at !== o.to) return;
      if (o.type === "tail" && (st.begin ?? []).some((a) => a.do === "spawn_vehicle")) return;
      if (s.quests.some((x) => x.stages.some((y) => (y.objective.type === "escort" || y.objective.type === "tail") && y.objective.ref === o.ref && y.objective.to !== o.to))) return;
      if (followsBy(f, q, si, o.ref)) return;
      const was = o.type;
      st.objective = { type: "reach", ref: o.to, to: "", n: 1 };
      st.text = clip(`Go to ${lmName(s, o.to)}`, 80);
      const fails = (st.fail ?? []).filter((x) => x.kind !== "npc_dies" || x.ref !== n.id);
      if (fails.length) st.fail = fails;
      else delete st.fail;
      fix(`mission ${q.id} stage ${si + 1}: ${was} ${o.ref} to ${o.to}, where ${o.ref} stands, passed at once; it is a walk to ${o.to}`);
    }
  });
}

function collectedBefore(f: Facts, q: Quest, si: number, item: string, n: number): boolean {
  const got = (st: QuestStage) => st.objective.type === "collect" && st.objective.ref === item && st.objective.n >= n;
  if (q.stages.slice(0, si).some(got)) return true;
  return [...(f.before.get(q.id) ?? [])].some((id) => f.spec.quests.find((x) => x.id === id)?.stages.some(got));
}

function talkThenDeliver(f: Facts, q: Quest, fix: Fix): void {
  const s = f.spec;
  for (let si = q.stages.length - 2; si >= 0; si--) {
    if (q.stages.length < 2) return;
    const o = q.stages[si]!.objective;
    const next = q.stages[si + 1]!.objective;
    if (o.type !== "talk" || next.type !== "deliver" || next.to !== o.ref || !s.npcs.some((n) => n.id === o.ref) || offersChoice(s, o.ref)) continue;
    if (!collectedBefore(f, q, si, next.ref, Math.max(1, next.n))) continue;
    dropStage(q, si, { rules: s.rules, fix });
    fix(`mission ${q.id} stage ${si + 1}: talk ${o.ref} handed over the ${next.ref} the next stage asks ${o.ref} for, so that delivery passed the moment it began; the talk is dropped (the delivery is the walk and the conversation)`);
  }
}

function emptyChests(f: Facts, q: Quest, fix: Fix): void {
  const s = f.spec;
  q.stages.forEach((st, si) => {
    const o = st.objective;
    const at = o.type === "collect" ? spawnAt(st, "spawn_item", o.ref) : "";
    if (!at) return;
    const chests = s.objects.filter((x) => x.item === o.ref);
    if (!chests.length || chests.some((x) => x.type !== "chest" || x.at !== at)) return;
    const item = o.ref;
    const names = (acts: readonly Action[]) => acts.some((a) => a.ref === item);
    if (s.player.items.some((x) => x.item === item) || usedAnywhere(s, item)) return;
    const gates = [...s.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...s.objects.map((x) => x.gate)];
    if (gates.some((g) => g?.ref === item) || (s.recipes ?? []).some((r) => r.item === item)) return;
    if (s.npcs.some((n) => n.shop.some((x) => x.item === item)) || [...s.enemies, ...s.bosses].some((e) => (e.drops ?? []).some((d) => d.item === item))) return;
    if ((s.blocks ?? []).some((b) => b.drops.some((d) => d.item === item))) return;
    if (s.dialogues.some((d) => d.nodes.some((n) => names(n.do) || n.choices.some((c) => names(c.do))))) return;
    if (s.rules.some((r) => names(r.do))) return;
    for (const x of s.quests) {
      const from = x === q ? si : x.stages.length;
      if (x !== q && names(x.rewards)) return;
      for (let j = 0; j < from; j++) {
        const y = x.stages[j]!;
        if (y.objective.ref === item || y.objective.to === item || names(actionsOf(y))) return;
      }
    }
    for (const c of chests) {
      c.item = "";
      fix(`object ${c.id}: held ${item}, which mission ${q.id} stage ${si + 1} puts down at ${at} for the player to collect; opened earlier, it passed the stage before it began, so the chest holds nothing`);
    }
  });
}

const ONE_USE = new Set(["altar", "switch", "torch"]);

type WorldObject = GameSpec["objects"][number];

const storyKind = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";

function givenBy(s: GameSpec, o: WorldObject): string {
  for (const r of s.rules) if (r.on === "interact" && r.ref === o.id) for (const a of r.do) if (a.do === "give_item") return a.ref;
  return "";
}

const askedToUse = (s: GameSpec, id: string) => s.quests.some((q) => q.stages.some((st) => (st.objective.type === "activate" && st.objective.ref === id) || (st.objective.type === "deliver" && st.objective.to === id)));

function ownObject(s: GameSpec, o: WorldObject, at: string, region: string): WorldObject {
  const old = lmName(s, o.at || o.region);
  const place = lmName(s, at);
  const own = o.name.startsWith(old) ? o.name.slice(old.length).trim() : o.name;
  const base = `${at}_${own.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || o.type}`.slice(0, 40).replace(/_$/, "");
  let id = base;
  for (let n = 2; s.objects.some((x) => x.id === id); n++) id = `${base.slice(0, 37)}_${n}`;
  const { gate: _gate, ...rest } = structuredClone(o);
  const made: WorldObject = { ...rest, id, name: clip(`${place} ${own}`.trim(), 40), at, region, item: "", flag: "", text: "", hidden: false };
  s.objects.push(made);
  const item = s.items.find((i) => i.id === givenBy(s, o));
  if (item) s.rules.push(giveRuleFor(s.rules, made, item));
  return made;
}

function useAnother(f: Facts, q: Quest, fix: Fix): void {
  const s = f.spec;
  q.stages.forEach((st, si) => {
    const o = s.objects.find((x) => x.id === st.objective.ref);
    if (st.objective.type !== "activate" || !o || !ONE_USE.has(o.type)) return;
    const uses = (x: QuestStage) => x.objective.type === "activate" && x.objective.ref === o.id;
    const by = q.stages.slice(0, si).some(uses) ? q : [...(f.before.get(q.id) ?? [])].map((id) => s.quests.find((x) => x.id === id)).find((x) => x?.stages.some(uses));
    if (!by) return;
    const at = [...endsAt(f, q, si - 1)].find((x) => f.lmRegion.has(x)) ?? "";
    if (!at || at === o.at) return;
    const spare = s.objects.find((x) => x !== o && x.type === o.type && x.at === at && !x.hidden && !x.gate && !!sharedTail(x.name, o.name) && !askedToUse(s, x.id));
    const next = spare ?? ownObject(s, o, at, f.lmRegion.get(at)!);
    st.objective = { ...st.objective, ref: next.id };
    if (st.text.includes(o.name) || st.text.includes(lmName(s, o.at || o.region))) st.text = clip(`Use the ${next.name}`, 80);
    fix(`mission ${q.id} stage ${si + 1}: ${o.id} is already used up in mission ${by.id}, so the stage was met when it began; it asks for ${next.id} at ${at}${spare ? "" : ", put there for it"}`);
  });
}

export function askForOwnObject(spec: GameSpec, q: Quest, si: number): string {
  const st = q.stages[si]!;
  const o = spec.objects.find((x) => x.id === st.objective.ref);
  if (st.objective.type !== "activate" || !o || !ONE_USE.has(o.type)) return "";
  const f = facts(spec);
  const at = [...endsAt(f, q, si - 1)].find((x) => f.lmRegion.has(x)) || o.at;
  if (!f.lmRegion.has(at)) return "";
  const made = ownObject(spec, o, at, f.lmRegion.get(at)!);
  st.objective = { ...st.objective, ref: made.id };
  st.text = clip(`Use the ${made.name}`, 80);
  return made.id;
}

function useTheGiver(f: Facts, q: Quest, fix: Fix): void {
  const s = f.spec;
  q.stages.forEach((st, si) => {
    const o = st.objective;
    const at = o.type === "collect" && o.n <= 1 ? spawnAt(st, "spawn_item", o.ref) : "";
    if (!at) return;
    const giver = s.objects.find((x) => x.type === "altar" && !x.item && !x.hidden && x.at === at && givenBy(s, x) === o.ref);
    if (!giver || askedToUse(s, giver.id)) return;
    const earlier = [...(f.before.get(q.id) ?? [])].map((id) => s.quests.find((x) => x.id === id)!).flatMap((x) => x.stages).concat(q.stages.slice(0, si));
    if (!earlier.some((x) => x.objective.type === "activate" && s.objects.some((y) => y.id === x.objective.ref && givenBy(s, y) === o.ref))) return;
    st.objective = { type: "activate", ref: giver.id, to: "", n: 1 };
    st.text = clip(`Use the ${giver.name}`, 80);
    st.begin = (st.begin ?? []).filter((a) => !(a.do === "spawn_item" && a.ref === o.ref));
    if (!st.begin.length) delete st.begin;
    fix(`mission ${q.id} stage ${si + 1}: collect ${o.ref} was met by one the player got before; it asks for ${giver.id}, which gives one at ${at}`);
  });
}

function offersChoice(s: GameSpec, npc: string): boolean {
  const id = s.npcs.find((n) => n.id === npc)?.dialogue;
  return !!s.dialogues.find((d) => d.id === id)?.nodes.some((n) => n.choices.length > 0);
}

function metBecause(f: Facts, q: Quest, si: number): string {
  const s = f.spec;
  const st = q.stages[si]!;
  const o = st.objective;
  const prev = si > 0 ? q.stages[si - 1]! : undefined;
  switch (o.type) {
    case "reach":
      if (endsAt(f, q, si - 1).has(o.ref)) return si === 0 ? `the mission is taken at ${o.ref}` : `the stage before ends at ${o.ref}`;
      return "";
    case "talk":
      if (prev?.objective.type === "deliver" && prev.objective.to === o.ref && s.npcs.some((n) => n.id === o.ref) && !offersChoice(s, o.ref)) return `handing ${prev.objective.ref} to ${o.ref} in the stage before was that conversation`;
      return "";
    case "collect": {
      const n = surelyHeld(f, q, si, o.ref);
      return n >= Math.max(1, o.n) ? `the player already holds ${n} ${o.ref}, handed over before it and kept` : "";
    }
    case "defeat": {
      if (!s.bosses.some((b) => b.id === o.ref)) return "";
      if (q.mission?.kind === "finale" && si === q.stages.length - 1) return "";
      if (q.stages.slice(0, si).some((x) => x.objective.type === "defeat" && x.objective.ref === o.ref)) return `an earlier stage already defeats ${o.ref}`;
      const lair = s.regions.find((r) => r.boss === o.ref)?.id ?? "";
      for (const id of f.before.get(q.id) ?? []) {
        const a = s.quests.find((x) => x.id === id);
        if (!a) continue;
        if (a.stages.some((x) => x.objective.type === "defeat" && x.objective.ref === o.ref)) return `mission ${a.id}, which comes before, defeats ${o.ref}`;
        const k = a.stages.findIndex((x) => x.objective.type === "clear" && x.objective.ref === lair);
        if (lair && k >= 0) return `mission ${a.id}, which comes before, clears ${lair} with ${o.ref} in it`;
      }
      return "";
    }
    case "clear": {
      if (q.stages.slice(0, si).some((x) => x.objective.type === "clear" && x.objective.ref === o.ref)) return `an earlier stage already clears ${o.ref}`;
      for (const id of f.before.get(q.id) ?? []) {
        const a = s.quests.find((x) => x.id === id);
        if (a?.stages.some((x) => x.objective.type === "clear" && x.objective.ref === o.ref)) return `mission ${a.id}, which comes before, clears ${o.ref}`;
      }
      return "";
    }
    default:
      return "";
  }
}

function dropOne(f: Facts, q: Quest, fix: Fix): boolean {
  if (q.stages.length < 2) return false;
  for (let si = 0; si < q.stages.length; si++) {
    const why = metBecause(f, q, si);
    if (!why) continue;
    const st = q.stages[si]!;
    const o = st.objective;
    const spare = (a: Action) => o.type === "collect" && a.do === "spawn_item" && a.ref === o.ref;
    if ((st.begin ?? []).some(spare)) fix(`mission ${q.id} stage ${si + 1}: its spare ${o.ref} is not put down`);
    dropStage(q, si, { rules: f.spec.rules, fix, keepBegin: (a) => !spare(a) });
    fix(`mission ${q.id} stage ${si + 1}: ${o.type} ${o.ref || o.to} was met before it began (${why}); dropped`);
    return true;
  }
  return false;
}

export function settleMetStages(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const f = facts(spec);
  for (const q of spec.quests) {
    if (!q.mission) continue;
    convert(f, q, fix);
    talkThenDeliver(f, q, fix);
    emptyChests(f, q, fix);
    if (storyKind(q)) {
      useTheGiver(f, q, fix);
      useAnother(f, q, fix);
    }
    for (let guard = 0; guard < 8 && dropOne(f, q, fix); guard++);
  }
}
