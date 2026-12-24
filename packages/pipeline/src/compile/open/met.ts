/**
 * Mission stages that are already met when they begin (stream K, Milestone 2). In an open world a mission stage
 * asks for its act after it begins (docs/OPENWORLD.md, "What counts in a mission stage"), but some kinds count
 * state, and models write stages whose state the mission itself has just made true. Such a stage passes in the
 * step it begins and the player never plays it (`playtest.open_stage_unplayed`). Compile settles the shapes the
 * stored open worlds showed, each only where it is certain from the spec on every path through the story:
 *
 * - a reach of the place the stage before ends at (a talk with someone standing at X, a defeat of foes the stage
 *   sent to X, a drive to X, a reach of a landmark in district X, then "reach X"), or, for a first stage, of the
 *   place the mission is taken at;
 * - a talk with the person the stage before handed something to: handing it over was that conversation (the sim
 *   hands items over when the player talks to them);
 * - a collect of an item the player surely holds and cannot lose: a quest item, key or weapon handed over by
 *   this mission's earlier stages, by the missions it requires or at the start, that nothing takes, spends,
 *   crafts, feeds or opens a lock with before the stage;
 * - a defeat of a boss that an earlier stage of the mission, or a mission it requires, already defeats (the finale's
 *   last fight stays: it is the finale);
 * - a clear of a district that an earlier stage, or a mission it requires, already clears.
 *
 * Three shapes are made real instead of dropped:
 * - a clear of a district where the world places no foes (no boss, no gang or raider camp) passed as soon as the
 *   player had been there: it becomes a defeat of the foes the stage (or an earlier stage of the mission) sends
 *   there, else a reach of the district (dropped then if the player is already there);
 * - an escort or tail of a person to the place they stand at passed at once: it becomes a walk there;
 * - a collect of an item a chest at the same place also holds passed when the player had opened the chest
 *   before: the stage puts the item down there, so the chest holds nothing (when nothing else needs the item).
 *
 * One shape of #281 (study round D, `last-ferry`): a talk with someone directly followed by a delivery to the same
 * person (who offers no choice) of items collected before the talk: talking hands over what a later stage of the
 * quest asks for (the sim's early hand-ins), so the delivery passed the moment it began. The talk is dropped: the
 * delivery is that walk and that conversation, and its timer counts the walk. (The other shape, an escape from a
 * crew its own stage sends out of sight, is left as written: made a played fight or a run home, a later mission's
 * playtest of that game got stuck; see docs/study/ROOT-CAUSES.md, #281.)
 *
 * Every change is a fix line; the drops use `dropStage` (begin actions to the stage after, completion actions
 * to the stage before, rules renumbered). A mission's only stage is never dropped. Games whose stages are all
 * acts are left exactly as they are.
 */
import type { Action, GameSpec, Quest, QuestStage } from "@gen/spec";
import { clip } from "../../util/text";
import { giveRuleFor, sharedTail } from "./altars";
import { dropStage } from "./stagedrop";

type Fix = (m: string) => void;

/** Item kinds the player keeps until something takes them: no shop buys them, nothing eats, places or spends them. */
const KEPT = new Set(["quest", "key", "weapon"]);

interface Facts {
  spec: GameSpec;
  /** Region of each landmark. */
  lmRegion: Map<string, string>;
  /** Missions each mission requires, transitively (all done before it is offered). */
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

/** A landmark with its district, or a district alone. */
function placeIds(f: Facts, id: string): string[] {
  if (!id) return [];
  const r = f.lmRegion.get(id);
  if (r) return [id, r];
  return f.spec.regions.some((x) => x.id === id) ? [id] : [];
}

/**
 * Where a person stands when stage `upTo` of `q` is done, if certain: their landmark and district, unless they may
 * have been moved by then (escorted or tailed, recruited, or a companion who can be asked along), in this mission
 * up to that stage or in a mission it requires. Later missions do not move them before this one.
 */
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

/** The landmark a begin action of the stage puts `ref` down at. */
const spawnAt = (st: QuestStage, kind: string, ref: string) => (st.begin ?? []).find((a) => a.do === kind && a.ref === ref && a.at)?.at ?? "";

/**
 * Places the player is surely at when stage `si` of `q` is done (`si` -1: where the mission is taken). Only
 * stages that end where something stands: a reach, a talk or hand-over with someone who stays at their place,
 * a drive, steal or race to a place, an escort (its district), foes or an item the stage put down at a place,
 * a boss in its district, targets or a switch standing at one place, a cleared district.
 */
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
      // The person arrives at the place with the player a few steps ahead: the district is certain.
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

/* ------------------------------------------------------------------ items */

/** n of `item` handed over by give_item among these actions. */
const given = (acts: readonly Action[], item: string) => acts.reduce((n, a) => n + (a.do === "give_item" && a.ref === item ? Math.max(1, a.n) : 0), 0);

/** What the stages of `q` in [from, to) hand over (their begin and completion actions). */
const givenIn = (q: Quest, item: string, from: number, to: number) => q.stages.slice(Math.max(0, from), Math.max(0, to)).reduce((n, st) => n + given(actionsOf(st), item), 0);

/** Does an action list take the item away or hand it over? */
const takes = (acts: readonly Action[], item: string) => acts.some((a) => a.do === "take_item" && a.ref === item);

/** Is the item used up by something the player can do at any time (a recipe, an animal's food, a lock), or taken by a conversation or a rule? */
function usedAnywhere(s: GameSpec, item: string): boolean {
  if ((s.recipes ?? []).some((r) => r.inputs.some((x) => x.item === item))) return true;
  if ((s.creatures ?? []).some((c) => c.food === item)) return true;
  const gates = [...s.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...s.objects.map((x) => x.gate)];
  if (gates.some((g) => g && g.kind === "key" && g.ref === item)) return true;
  if (s.dialogues.some((d) => d.nodes.some((n) => takes(n.do, item) || n.choices.some((c) => takes(c.do, item))))) return true;
  return s.rules.some((r) => takes(r.do, item));
}

/** Does a stage use the item up: hand it over, take it, make something of it, place or feed it? */
function stageUses(s: GameSpec, st: QuestStage, item: string): boolean {
  const o = st.objective;
  if (o.type === "deliver" && o.ref === item) return true;
  if (o.type === "build" && (o.ref === item || s.items.find((i) => i.id === item)?.ref === o.ref)) return true;
  return takes(actionsOf(st), item);
}

/**
 * The fewest of `item` the player can hold when stage `si` of `q` begins, or 0 when it is not certain: what the
 * mission's earlier stages handed over (and the stage's own begin), plus what the missions it requires and the
 * start gave when nothing else in the game takes the item; an earlier collect of the item counts what was held
 * then, plus what was handed over after it.
 */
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
  // What came before the mission counts only when no other mission can take it away in between.
  const others = s.quests.filter((x) => x !== q);
  if (others.some((x) => takes(x.rewards, item) || x.stages.some((st) => stageUses(s, st, item)))) return best;
  const before = [...(f.before.get(q.id) ?? [])].map((id) => s.quests.find((x) => x.id === id)).filter((x): x is Quest => !!x);
  const all = (x: Quest) => given(x.rewards, item) + givenIn(x, item, 0, x.stages.length);
  const start = s.player.items.filter((x) => x.item === item).reduce((n, x) => n + x.n, 0);
  best = Math.max(best, start + before.reduce((n, x) => n + all(x), 0) + here(0));
  for (const a of before) {
    a.stages.forEach((st, j) => {
      if (st.objective.type !== "collect" || st.objective.ref !== item) return;
      // Held when that stage passed, plus what that mission and the missions after it (that this one requires) gave since.
      const later = before.filter((d) => f.before.get(d.id)?.has(a.id)).reduce((n, d) => n + all(d), 0);
      best = Math.max(best, st.objective.n + given(st.then, item) + givenIn(a, item, j + 1, a.stages.length) + given(a.rewards, item) + later + here(0));
    });
  }
  return best;
}

/* ------------------------------------------------------------- conversions */

/** Can the world place foes in this district (a boss, a gang's or raiders' camp)? Unknown counts as yes. */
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

/** May `npc` be following the player when stage `si` of `q` begins: recruited before it, or a companion who can be asked along by then? */
function followsBy(f: Facts, q: Quest, si: number, npc: string): boolean {
  const s = f.spec;
  const before = f.before.get(q.id) ?? new Set<string>();
  const recruits = (acts: readonly Action[]) => acts.some((a) => a.do === "recruit" && a.ref === npc);
  if (q.stages.slice(0, si).some((st) => recruits(actionsOf(st))) || recruits(q.stages[si]?.begin ?? [])) return true;
  if (s.quests.some((x) => before.has(x.id) && (recruits(x.rewards) || x.stages.some((st) => recruits(actionsOf(st)))))) return true;
  return (s.open?.life?.companions ?? []).some((c) => c.npc === npc && !!c.after && before.has(c.after));
}

const lmName = (s: GameSpec, id: string) => s.regions.flatMap((r) => r.landmarks).find((l) => l.id === id)?.name || s.regions.find((r) => r.id === id)?.name || id;

/** Stages that pass at once as written but can be made acts: clears of empty districts, escorts and tails to where the person stands. */
function convert(f: Facts, q: Quest, fix: Fix): void {
  const s = f.spec;
  q.stages.forEach((st, si) => {
    const o = st.objective;
    if (o.type === "clear" && !placesFoes(s, o.ref)) {
      // Foes this stage sends, else foes an earlier stage of the mission sent into the district (the sim's claimFoes).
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
      // Taken somewhere else by another stage, the person may still be there: then the stage is a real walk back.
      if (s.quests.some((x) => x.stages.some((y) => (y.objective.type === "escort" || y.objective.type === "tail") && y.objective.ref === o.ref && y.objective.to !== o.to))) return;
      // Following the player (recruited by now, or a companion who may have been asked along), the person comes
      // from wherever the player is: the escort is real.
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

/** Did a collect of at least `n` of `item` come before stage `si` of `q` (earlier in it, or in a mission it requires)? */
function collectedBefore(f: Facts, q: Quest, si: number, item: string, n: number): boolean {
  const got = (st: QuestStage) => st.objective.type === "collect" && st.objective.ref === item && st.objective.n >= n;
  if (q.stages.slice(0, si).some(got)) return true;
  return [...(f.before.get(q.id) ?? [])].some((id) => f.spec.quests.find((x) => x.id === id)?.stages.some(got));
}

/**
 * A talk with someone followed at once by a delivery to the same person: the talk hands the items over (the sim
 * takes them for a later deliver stage of the quest), so the delivery passed the moment it began. The talk is
 * dropped, unless the person's dialogue offers a choice (that talk is where the player chooses).
 */
function talkThenDeliver(f: Facts, q: Quest, fix: Fix): void {
  const s = f.spec;
  for (let si = q.stages.length - 2; si >= 0; si--) {
    if (q.stages.length < 2) return;
    const o = q.stages[si]!.objective;
    const next = q.stages[si + 1]!.objective;
    if (o.type !== "talk" || next.type !== "deliver" || next.to !== o.ref || !s.npcs.some((n) => n.id === o.ref) || offersChoice(s, o.ref)) continue;
    // Only when the items were gathered before the talk (a collect of them earlier in the mission or in a mission it
    // requires): "talk to the smith, then bring him 5 ore" asks for a search after the talk and keeps both.
    if (!collectedBefore(f, q, si, next.ref, Math.max(1, next.n))) continue;
    dropStage(q, si, { rules: s.rules, fix });
    fix(`mission ${q.id} stage ${si + 1}: talk ${o.ref} handed over the ${next.ref} the next stage asks ${o.ref} for, so that delivery passed the moment it began; the talk is dropped (the delivery is the walk and the conversation)`);
  }
}

/**
 * A collect stage whose item a chest at the stage's own place also holds: opened before, the chest made the stage
 * pass the moment it began. When nothing but this mission's stages from this one on needs the item, the chest
 * holds nothing and the stage's own put-down is the item's one source.
 */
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

/* ------------------------------------------------------------------ drops */

/** Does this person's dialogue have a node with choices? */
function offersChoice(s: GameSpec, npc: string): boolean {
  const id = s.npcs.find((n) => n.id === npc)?.dialogue;
  return !!s.dialogues.find((d) => d.id === id)?.nodes.some((n) => n.choices.length > 0);
}

/** Why stage `si` of `q` is already met when it begins, or "". */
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
      // Not when the person's dialogue offers a choice: that talk is where the player chooses (an ending's choice
      // is met by it, verify's open.ending_unreachable), and the hand-over does not ask it (Milestone 2 review, M1).
      if (prev?.objective.type === "deliver" && prev.objective.to === o.ref && s.npcs.some((n) => n.id === o.ref) && !offersChoice(s, o.ref)) return `handing ${prev.objective.ref} to ${o.ref} in the stage before was that conversation`;
      return "";
    case "collect": {
      const n = surelyHeld(f, q, si, o.ref);
      return n >= Math.max(1, o.n) ? `the player already holds ${n} ${o.ref}, handed over before it and kept` : "";
    }
    case "defeat": {
      if (!s.bosses.some((b) => b.id === o.ref)) return "";
      // The finale's last fight is the finale: it stays even when the boss fell earlier.
      if (q.mission?.kind === "finale" && si === q.stages.length - 1) return "";
      if (q.stages.slice(0, si).some((x) => x.objective.type === "defeat" && x.objective.ref === o.ref)) return `an earlier stage already defeats ${o.ref}`;
      const lair = s.regions.find((r) => r.boss === o.ref)?.id ?? "";
      for (const id of f.before.get(q.id) ?? []) {
        const a = s.quests.find((x) => x.id === id);
        if (!a) continue;
        if (a.stages.some((x) => x.objective.type === "defeat" && x.objective.ref === o.ref)) return `mission ${a.id}, which comes before, defeats ${o.ref}`;
        // A clear of the boss's district needs the boss down unless a later stage of that mission fights him (clearSpares).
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

/** Drop the first stage of `q` met when it begins; true when one was dropped. */
function dropOne(f: Facts, q: Quest, fix: Fix): boolean {
  if (q.stages.length < 2) return false;
  for (let si = 0; si < q.stages.length; si++) {
    const why = metBecause(f, q, si);
    if (!why) continue;
    const st = q.stages[si]!;
    const o = st.objective;
    // A held item is not put down a second time.
    const spare = (a: Action) => o.type === "collect" && a.do === "spawn_item" && a.ref === o.ref;
    if ((st.begin ?? []).some(spare)) fix(`mission ${q.id} stage ${si + 1}: its spare ${o.ref} is not put down`);
    dropStage(q, si, { rules: f.spec.rules, fix, keepBegin: (a) => !spare(a) });
    fix(`mission ${q.id} stage ${si + 1}: ${o.type} ${o.ref || o.to} was met before it began (${why}); dropped`);
    return true;
  }
  return false;
}

/** Settle every mission's stages that are met when they begin (see the file comment). */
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
