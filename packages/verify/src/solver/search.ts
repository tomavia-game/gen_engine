import type { Action, Cond, Gate, Objective, Recipe } from "@gen/spec";
import { shapeBranches, shapeEager } from "./shape";
import { INF, type Model } from "./model";
import { GIVING_OBJECTS } from "../supply";
import { isFactRule } from "../facts";
import { isReadRule } from "../reading";
import { S } from "./state";
import { repPoints, rewardMoney, type OpenModel } from "../open/model";
import { discoverMet } from "../open/explore";
import { feels, giftReady, helpWorth, minded, moveFeeling, peopleModel, refuses, type People } from "./people";

export const CAP = 99;
const MAX_DEPTH = 40;

export interface Node {
  s: S;
  parent: number;
  label: string;
  succ: number[];
}

export interface Union {
  regions: Set<string>;
  items: Map<string, number>;
  abilities: Set<string>;
  flags: Set<string>;
  bosses: Set<string>;
  opened: Set<string>;
  quests: Map<string, number>;
  rules: Set<number>;
  pos: Map<string, number>;
  talked: Set<string>;
  interacted: Set<string>;
  enemies: Set<string>;
  teachEarly: Set<string>;
  tools: Map<string, number>;
  vehicleKinds: Set<string>;
  rep: Map<string, number>;
  recipes: Set<string>;
  mines: Set<string>;
}

export interface SearchResult {
  nodes: Node[];
  complete: boolean;
  winning: number[];
  union: Union;
  ms: number;
}

type Trigger = { on: string; ref?: string; n?: number; region?: string };

const ANY_REF = new Set(["enemy_defeated", "property_bought", "job_done", "tamed", "discovered", "scarred", "regard_reached"]);

const STAGE_TRIGGERS: Partial<Record<Objective["type"], string>> = { buy: "property_bought", job: "job_done", tame: "tamed", discover: "discovered" };

const compare = (a: number, op: string, b: number): boolean => {
  switch (op) {
    case "eq": case "is": return a === b;
    case "ne": case "not": return a !== b;
    case "lt": return a < b;
    case "le": return a <= b;
    case "gt": return a > b;
    case "ge": return a >= b;
    default: return a === b;
  }
};

const CONVO_PLAYED: ReadonlySet<string> = new Set(["defeat", "survive", "defend", "clear"]);

export class Engine {
  private depth = 0;
  readonly union: Union = {
    regions: new Set(), items: new Map(), abilities: new Set(), flags: new Set(), bosses: new Set(), opened: new Set(),
    quests: new Map(), rules: new Set(), pos: new Map(), talked: new Set(), interacted: new Set(), enemies: new Set(),
    teachEarly: new Set(), tools: new Map(), vehicleKinds: new Set(), rep: new Map(), recipes: new Set(), mines: new Set(),
  };
  private readonly o?: OpenModel;
  private readonly people: People | null;
  private readonly countedItems = new Set<string>();
  private readonly currency: string;
  private readonly regionFoes = new Map<string, string[]>();
  private readonly bossMinions = new Map<string, string[]>();
  private readonly objectsById: Map<string, Model["objects"][number]>;
  private readonly farmable: boolean;
  private readonly teach: { region: string; idx: number; ability: string; key: string }[] = [];

  constructor(readonly m: Model, readonly paced = false) {
    const spec = m.spec;
    for (const q of spec.quests) for (const st of q.stages) {
      if (st.objective.type === "collect" || st.objective.type === "deliver") this.countedItems.add(st.objective.ref);
    }
    const conds = (cs: Cond[]) => cs.forEach((c) => { if (c.test === "has_item") this.countedItems.add(c.ref); });
    for (const d of spec.dialogues) { d.starts.forEach((s) => conds(s.if)); d.nodes.forEach((n) => n.choices.forEach((c) => conds(c.if))); }
    spec.rules.forEach((r) => conds(r.if));
    for (const g of m.gates.values()) if (g.gate.kind === "items") this.countedItems.add(g.gate.ref);
    this.currency = spec.progression.currency;
    this.people = peopleModel(spec);
    this.objectsById = new Map(m.objects.map((o) => [o.value.id, o]));
    for (const r of spec.regions) this.regionFoes.set(r.id, r.enemies.map((e) => e.enemy));
    this.o = m.open;
    if (this.o) for (const [r, foes] of this.o.districtFoes) this.regionFoes.set(r, [...(this.regionFoes.get(r) ?? []), ...foes]);
    for (const b of spec.bosses) this.bossMinions.set(b.id, b.phases.flatMap((p) => p.attacks.map((a) => a.minion).filter(Boolean)));
    this.farmable = m.rulesOn.has("enemy_defeated") || spec.enemies.some((e) => e.drops.length > 0);
    for (const r of spec.regions) r.beats.forEach((b, i) => {
      if (b.beat !== "teach" || !b.ref || !m.abilitySources.has(b.ref) || spec.player.abilities.includes(b.ref as never)) return;
      const earlier = r.beats.slice(0, i).filter((x) => x.beat === "treasure" && m.ix.items.get(x.ref)?.kind === "ability" && m.ix.items.get(x.ref)?.ref === b.ref).map((x) => x.ref);
      if (!earlier.length) this.teach.push({ region: r.id, idx: i, ability: b.ref, key: `${r.id}:${i}` });
    });
  }

  winCondition(s: S): boolean {
    const w = this.m.spec.win;
    switch (w.kind) {
      case "quest": { const q = this.m.ix.quests.get(w.ref); return !!q && s.quests.get(q.id) === q.stages.length; }
      case "boss": return s.bosses.has(w.ref);
      case "flag": return s.flags.has(w.ref);
      case "survive": return true;
    }
  }

  terminal(s: S): boolean {
    return s.lost || (s.won !== 0 && this.m.spec.win.kind !== "survive");
  }

  canDamage(s: S): boolean {
    if (this.m.startCanDamage) return true;
    for (const [id, n] of s.items) {
      if (n <= 0) continue;
      const it = this.m.ix.items.get(id);
      if (it?.kind === "weapon" && this.m.damagingWeapons.has(it.ref)) return true;
    }
    return this.m.spec.meta.view === "side" && (s.abilities.has("stomp") || s.abilities.has("ground_pound"));
  }

  gateMet(g: Gate, id: string, s: S): boolean {
    if (s.opened.has(id)) return true;
    switch (g.kind) {
      case "key": return false;
      case "items": return s.count(g.ref) >= Math.max(1, g.n);
      case "ability": return s.abilities.has(g.ref);
      case "flag": return s.flags.has(g.ref);
      case "quest": { const q = this.m.ix.quests.get(g.ref); return !!q && s.quests.get(q.id) === q.stages.length; }
      case "boss": return s.bosses.has(g.ref);
      case "clear": return this.canDamage(s);
      case "tool": return !!this.o && this.toolTier(s, g.ref) >= Math.max(1, g.n);
      case "rep": return !!this.o && this.repOf(s, g.ref) >= g.n;
      case "vehicle": return !!this.o && this.vehicleKinds(s).has(g.ref);
      default: return false;
    }
  }

  isOpen(id: string | undefined, s: S): boolean {
    if (!id) return true;
    const g = this.m.gates.get(id);
    return !g || this.gateMet(g.gate, id, s);
  }

  positions(s: S): Map<string, number> {
    const P = new Map<string, number>();
    for (const r of s.regions) {
      let pos = Math.max(0, (this.m.beatCount.get(r) ?? 1) - 1);
      for (const b of this.m.blockers.get(r) ?? []) {
        const passed = b.kind === "gate" ? this.isOpen(b.gateId, s) : b.kind === "boss" ? s.bosses.has(b.boss) : this.canDamage(s);
        if (!passed) { pos = b.idx; break; }
      }
      P.set(r, pos);
    }
    return P;
  }

  private at(P: Map<string, number>, region: string, pos: number): boolean {
    const p = P.get(region);
    return p !== undefined && p >= pos;
  }

  objectReady(s: S, P: Map<string, number>, id: string): boolean {
    const o = this.objectsById.get(id);
    if (!o || !this.at(P, o.region, o.pos)) return false;
    if (o.value.hidden && this.m.revealable.has(id) && !s.revealed.has(id)) return false;
    return this.isOpen(this.m.objectGate.get(id), s);
  }

  enemies(s: S, P: Map<string, number>): Set<string> {
    const out = new Set<string>();
    const addAll = (ids: readonly string[]) => { for (const id of ids) for (const e of this.minionClosure(id)) out.add(e); };
    for (const r of s.regions) addAll(this.regionFoes.get(r) ?? []);
    for (const id of s.spawned) addAll([id]);
    if (this.o?.wanted) addAll(this.o.lawFoes);
    for (const [, b] of this.m.bossAt) if (this.at(P, b.region, b.pos)) addAll(this.bossMinions.get(b.value.id) ?? []);
    return out;
  }

  private readonly closureCache = new Map<string, string[]>();
  private minionClosure(id: string): string[] {
    let c = this.closureCache.get(id);
    if (!c) {
      c = [];
      for (let cur = this.m.ix.enemies.get(id); cur && !c.includes(cur.id); cur = cur.minion ? this.m.ix.enemies.get(cur.minion) : undefined) c.push(cur.id);
      this.closureCache.set(id, c);
    }
    return c;
  }

  cond(c: Cond, s: S, region?: string): boolean {
    switch (c.test) {
      case "flag": return c.op === "not" ? !s.flags.has(c.ref) : s.flags.has(c.ref);
      case "var": return compare(s.vars.get(c.ref) ?? 0, c.op, c.n);
      case "has_item": {
        const n = s.count(c.ref);
        if (c.op === "is") return n >= Math.max(1, c.n);
        if (c.op === "not") return n < Math.max(1, c.n);
        return compare(n, c.op, c.n);
      }
      case "quest": {
        const q = this.m.ix.quests.get(c.ref);
        const st = s.quests.get(c.ref);
        const done = !!q && st === q.stages.length;
        const state = st === undefined ? "inactive" : done ? "done" : "active";
        if (c.op === "inactive" || c.op === "active" || c.op === "done") return state === c.op;
        return c.op === "not" ? !done : done;
      }
      case "in_region": {
        const inside = region ? region === c.ref : s.regions.has(c.ref);
        return c.op === "not" ? !inside : inside;
      }
      case "has_ability": return c.op === "not" ? !s.abilities.has(c.ref) : s.abilities.has(c.ref);
      case "hp_pct": case "chance": return true;
      case "scarred": return c.op === "not" ? !s.scars.has(c.ref) : s.scars.has(c.ref);
      case "regard": return compare(feels(s, c.ref), c.op, c.n);
      case "rep": return compare(this.repOf(s, c.ref), c.op, c.n);
      case "knows_recipe": { const known = this.known(s, c.ref); return c.op === "not" ? !known : known; }
      case "in_vehicle": return c.op === "not" || (c.ref ? this.vehicleMatches(s, c.ref) : this.vehicleIds(s).size > 0);
      default: return true;
    }
  }

  conds(cs: Cond[], s: S, region?: string): boolean {
    return cs.every((c) => this.cond(c, s, region));
  }

  fire(s: S, t: Trigger): S[] {
    const idxs = this.m.rulesOn.get(t.on);
    if (!idxs || this.depth > MAX_DEPTH) return [s];
    this.depth++;
    let states = [s];
    for (const i of idxs) {
      const r = this.m.rules[i]!;
      if (isFactRule(this.m.spec, r) || isReadRule(this.m.spec, r)) continue;
      if (ANY_REF.has(t.on) ? r.ref && r.ref !== t.ref : r.ref !== (t.ref ?? r.ref)) continue;
      if (t.on === "regard_reached" && r.n !== t.n) continue;
      if ((t.on === "boss_phase" || t.on === "quest_stage" || t.on === "wave_cleared" || t.on === "act_began") && r.n && r.n !== t.n) continue;
      states = states.flatMap((x) => {
        if (this.terminal(x)) return [x];
        if (r.once && x.fired.has(r.id)) return [x];
        if (!this.conds(r.if, x, t.region)) return [x];
        const other = r.if.some(counted) ? [x.clone()] : [];
        if (r.once) x.fired.add(r.id);
        this.union.rules.add(i);
        return [...this.run(x, r.do, t.region), ...other];
      });
    }
    this.depth--;
    return states;
  }

  run(s: S, actions: Action[], region?: string): S[] {
    let states = [s];
    for (const a of actions) states = states.flatMap((x) => (this.terminal(x) ? [x] : this.act(x, a, region)));
    return states;
  }

  give(s: S, item: string, n: number): S[] {
    const cur = s.count(item);
    if (cur >= INF / 2) return [s];
    s.items.set(item, n >= INF / 2 ? INF : Math.min(CAP, cur + n));
    const it = this.m.ix.items.get(item);
    if (it?.kind === "ability" && it.ref) s.abilities.add(it.ref);
    if (it?.kind === "blueprint" && it.ref && this.o) s.recipes.add(it.ref);
    return this.fire(s, { on: "item_collected", ref: item });
  }

  take(s: S, item: string, n: number): void {
    const cur = s.count(item);
    if (cur >= INF / 2) return;
    s.items.set(item, Math.max(0, cur - n));
  }

  enter(s: S, region: string): S[] {
    if (s.regions.has(region) || !this.m.ix.regions.has(region)) return [s];
    s.regions.add(region);
    return this.fire(s, { on: "enter_region", ref: region, region });
  }

  startQuest(s: S, q: string): S[] {
    const quest = this.m.ix.quests.get(q);
    if (s.quests.has(q) || !quest) return [s];
    s.quests.set(q, 0);
    const begin = quest.stages[0]!.begin;
    return (begin ? this.run(s, begin) : [s]).flatMap((x) => this.fire(x, { on: "quest_started", ref: q }));
  }

  completeStage(s: S, qid: string): S[] {
    const q = this.m.ix.quests.get(qid)!;
    const k = s.quests.get(qid)!;
    if (k >= q.stages.length) return [s];
    s.quests.set(qid, k + 1);
    let states = this.o ? this.stageYield(s, q.stages[k]!.objective) : [s];
    states = states.flatMap((x) => this.run(x, q.stages[k]!.then));
    const o = q.stages[k]!.objective;
    const done = this.o ? STAGE_TRIGGERS[o.type] : undefined;
    if (done) states = states.flatMap((x) => this.fire(x, { on: done, ref: o.ref }));
    states = states.flatMap((x) => this.fire(x, { on: "quest_stage", ref: qid, n: k + 1 }));
    if (k + 1 < q.stages.length) {
      const begin = q.stages[k + 1]!.begin;
      return begin ? states.flatMap((x) => (this.terminal(x) ? [x] : this.run(x, begin))) : states;
    }
    return states.flatMap((x) => this.run(x, q.rewards))
      .flatMap((x) => (q.mission && this.o ? this.missionRewards(x, qid) : [x]))
      .flatMap((x) => this.questHelped(x, qid))
      .flatMap((x) => this.fire(x, { on: "quest_done", ref: qid }))
      .flatMap((x) => (q.mission?.act ? this.actBegan(x) : [x]))
      .flatMap((x) => (q.next ? this.startQuest(x, q.next) : [x]));
  }

  actBegan(s: S): S[] {
    const acts = this.m.spec.open?.story?.acts.length ?? 0;
    if (!acts) return [s];
    let cur = acts + 1;
    for (const q of this.m.spec.quests) {
      const m = q.mission;
      if (!m?.act || (m.kind !== "story" && m.kind !== "finale")) continue;
      if ((s.quests.get(q.id) ?? -1) < q.stages.length) cur = Math.min(cur, m.act);
    }
    if (cur > acts || s.used.has(`act:${cur}`)) return [s];
    s.used.add(`act:${cur}`);
    return this.fire(s, { on: "act_began", n: cur });
  }

  act(s: S, a: Action, region?: string): S[] {
    const n = Math.max(1, a.n);
    switch (a.do) {
      case "set_flag":
        if (s.flags.has(a.ref)) return [s];
        s.flags.add(a.ref);
        return this.fire(s, { on: "flag_set", ref: a.ref });
      case "clear_flag": s.flags.delete(a.ref); return [s];
      case "set_var": case "add_var": {
        const v = a.do === "set_var" ? a.n : (s.vars.get(a.ref) ?? 0) + a.n;
        s.vars.set(a.ref, Math.max(-999, Math.min(999, v)));
        return [s];
      }
      case "give_item": case "spawn_item": return this.m.ix.items.has(a.ref) ? this.give(s, a.ref, n) : [s];
      case "take_item": this.take(s, a.ref, n); return [s];
      case "spawn_enemy": if (this.m.ix.enemies.has(a.ref)) s.spawned.add(a.ref); return [s];
      case "open": { const g = this.m.objectGate.get(a.ref); if (g) s.opened.add(g); return [s]; }
      case "close": { const g = this.m.objectGate.get(a.ref); if (g) s.opened.delete(g); return [s]; }
      case "reveal": s.revealed.add(a.ref); return [s];
      case "start_quest": return this.startQuest(s, a.ref);
      case "advance_quest": {
        const q = this.m.ix.quests.get(a.ref);
        const k = s.quests.get(a.ref);
        return q && k !== undefined && k < q.stages.length ? this.completeStage(s, a.ref) : [s];
      }
      case "start_dialogue": return this.dialogue(s, a.ref);
      case "teleport": return this.enter(s, a.ref);
      case "grant_ability": s.abilities.add(a.ref); return [s];
      case "give_money": return this.giveMoney(s, rewardMoney(a.n));
      case "add_rep": return this.addRep(s, a.ref, repPoints(a.n));
      case "give_vehicle": if (this.o?.vehicles.has(a.ref)) s.vehicles.add(a.ref); return [s];
      case "spawn_vehicle":
        if (this.o?.vehicles.has(a.ref)) s.spawnedVehicles.add(a.ref);
        if (a.text && this.m.ix.enemies.has(a.text)) s.spawned.add(a.text);
        return [s];
      case "unlock_recipe": if (this.o?.recipes.has(a.ref)) s.recipes.add(a.ref); return [s];
      case "scar":
        if (s.scars.has(a.ref) || !this.m.spec.scars?.some((x) => x.id === a.ref)) return [s];
        s.scars.add(a.ref);
        return this.fire(s, { on: "scarred", ref: a.ref });
      case "regard": return this.feel(s, a.ref, a.n);
      case "win": return this.settleStages(s).map((x) => { x.won = this.winCondition(x) ? 1 : 2; return x; });
      case "lose": s.lost = true; return [s];
      default: void region; return [s];
    }
  }

  private feel(s: S, npc: string, by: number): S[] {
    if (!this.people?.tracked.has(npc)) return [s];
    let states = [s];
    for (const n of moveFeeling(s, npc, by)) states = states.flatMap((x) => this.fire(x, { on: "regard_reached", ref: npc, n }));
    return states;
  }

  private helped(s: S, npc: string, times = 1): S[] {
    return times && this.people && minded(this.people, npc, "help") ? this.feel(s, npc, helpWorth * times) : [s];
  }

  private questHelped(s: S, qid: string): S[] {
    const who = this.people?.givers.get(qid);
    const brought = !!who && this.m.ix.quests.get(qid)!.stages.some((x) => x.objective.type === "deliver" && x.objective.to === who);
    return who && !brought ? this.helped(s, who) : [s];
  }

  private gift(s: S, npc: string): S[] {
    const ref = this.people ? giftReady(this.people, s, npc) : "";
    if (!ref) return [s];
    s.used.add(`gift:${npc}`);
    if (this.m.ix.items.has(ref)) return this.give(s, ref, 1);
    const g = this.m.objectGate.get(ref);
    if (g) s.opened.add(g);
    return [s];
  }

  private turnedAway(s: S, npc: string): boolean {
    return !!this.people && refuses(this.people, s, npc, this.m.spec);
  }

  private runConvo(s: S, actions: Action[], at: Map<string, number>): S[] {
    let states = [s];
    for (const a of actions) {
      states = states.flatMap((x) => {
        if (this.terminal(x)) return [x];
        if (a.do === "start_dialogue") return this.dialogue(x, a.ref, at);
        if (a.do !== "advance_quest") return this.act(x, a);
        const q = this.m.ix.quests.get(a.ref);
        const k = x.quests.get(a.ref);
        if (!q || k === undefined || k >= q.stages.length) return [x];
        if (k !== (at.get(a.ref) ?? 0)) return [x];
        if (CONVO_PLAYED.has(q.stages[k]!.objective.type)) return [x];
        return this.completeStage(x, a.ref);
      });
    }
    return states;
  }

  private settleStages(s: S, depth = 0): S[] {
    if (depth > 16 || this.terminal(s)) return [s];
    const P = this.positions(s);
    for (const { q, o } of this.activeStages(s)) if (this.stateMet(o, s, P, q)) return this.completeStage(s, q).flatMap((x) => this.settleStages(x, depth + 1));
    return [s];
  }

  private endingLandmarks: Set<string> | null = null;
  private endsGame(ref: string): boolean {
    if (!this.endingLandmarks) {
      const ends = (acts: Action[]) => acts.some((a) => a.do === "win" || a.do === "lose");
      const endingFlags = new Set(this.m.spec.rules.filter((r) => r.on === "flag_set" && ends(r.do)).map((r) => r.ref));
      this.endingLandmarks = new Set(this.m.spec.rules
        .filter((r) => r.on === "enter_landmark" && (ends(r.do) || r.do.some((a) => a.do === "set_flag" && endingFlags.has(a.ref))))
        .map((r) => r.ref));
    }
    return this.endingLandmarks.has(ref);
  }

  dialogue(s: S, id: string, opened?: Map<string, number>): S[] {
    const d = this.m.ix.dialogues.get(id);
    if (!d || this.depth > MAX_DEPTH) return [s];
    const at = opened ?? new Map([...s.quests].filter(([q, k]) => k < (this.m.ix.quests.get(q)?.stages.length ?? 0)));
    const holding = d.starts.filter((st) => this.conds(st.if, s));
    const sure = holding.findIndex((st) => !st.if.some(counted));
    const starts = sure < 0 ? holding : holding.slice(0, sure + 1);
    if (!starts.length) return [s];
    const nodes = new Map(d.nodes.map((x) => [x.id, x] as const));
    const end = (x: S) => this.fire(x, { on: "dialogue_ended", ref: id });
    this.depth++;
    const walk = (x: S, nodeId: string, seen: Set<string>): S[] => {
      const node = nodes.get(nodeId);
      if (!node || seen.has(nodeId) || this.terminal(x)) return end(x);
      const seen2 = new Set(seen).add(nodeId);
      return this.runConvo(x, node.do, at).flatMap((y) => {
        if (this.terminal(y)) return [y];
        if (!node.choices.length) return walk(y, node.next, seen2);
        const open = node.choices.filter((c) => this.conds(c.if, y));
        if (!open.length) return end(y);
        return open.flatMap((c, i) => {
          const z = i === open.length - 1 ? y : y.clone();
          return this.runConvo(z, c.do, at).flatMap((w) => walk(w, c.next, seen2));
        });
      });
    };
    const out = starts.flatMap((st, i) => walk(i === starts.length - 1 ? s : s.clone(), st.node, new Set()));
    this.depth--;
    return out;
  }

  stateMet(o: Objective, s: S, P: Map<string, number>, q = ""): boolean {
    switch (o.type) {
      case "reach": {
        if (s.regions.has(o.ref)) return true;
        const l = this.m.landmarkAt.get(o.ref);
        return !!l && this.at(P, l.region, l.pos);
      }
      case "defeat":
        if (this.m.ix.bosses.has(o.ref)) return s.bosses.has(o.ref);
        return this.canDamage(s) && this.enemies(s, P).has(o.ref);
      case "collect": return s.count(o.ref) + (q ? this.handedLater(s, q, o.ref) : 0) >= o.n;
      case "deliver":
        if (q && this.handed(s, q, s.quests.get(q)!) >= o.n) return true;
        return !!this.o && this.openMet(o, s, P);
      case "survive": return true;
      case "choice": return s.flags.has(o.ref);
      case "clear": {
        const r = this.m.ix.regions.get(o.ref);
        return !!r && s.regions.has(o.ref) && this.canDamage(s) && r.enemies.length > 0;
      }
      case "defend": return this.objectReady(s, P, o.ref);
      default: return !!this.o && this.openMet(o, s, P);
    }
  }

  toolTier(s: S, kind: string): number {
    let best = 0;
    for (const [id, t] of this.o!.tools) if (t.kind === kind && t.tier > best && s.count(id) > 0) best = t.tier;
    return best;
  }

  repOf(s: S, faction: string): number {
    return s.rep.get(faction) ?? this.o?.repStart.get(faction) ?? 0;
  }

  known(s: S, recipe: string): boolean {
    const r = this.o?.recipes.get(recipe);
    return !!r && (r.known || s.recipes.has(recipe));
  }

  vehicleIds(s: S, ownedOnly = false): Set<string> {
    const o = this.o!;
    const out = new Set<string>(s.vehicles);
    for (const [item, v] of o.vehicleItems) if (s.count(item) > 0) out.add(v);
    if (ownedOnly || !s.abilities.has("hotwire")) return out;
    for (const r of s.regions) for (const v of o.ambientVehicles.get(r) ?? []) out.add(v);
    for (const v of s.spawnedVehicles) out.add(v);
    return out;
  }

  vehicleKinds(s: S): Set<string> {
    const out = new Set<string>();
    for (const id of this.vehicleIds(s)) { const v = this.o!.vehicles.get(id); if (v) out.add(v.kind); }
    return out;
  }

  vehicleMatches(s: S, ref: string): boolean {
    for (const id of this.vehicleIds(s)) if (id === ref || this.o!.vehicles.get(id)?.kind === ref) return true;
    return false;
  }

  vehiclePresent(s: S, ref: string): boolean {
    const match = (id: string) => id === ref || this.o!.vehicles.get(id)?.kind === ref;
    for (const v of s.spawnedVehicles) if (match(v)) return true;
    for (const r of s.regions) for (const v of this.o!.ambientVehicles.get(r) ?? []) if (match(v)) return true;
    return [...this.vehicleIds(s, true)].some(match);
  }

  hasRanged(s: S): boolean {
    const p = this.m.spec.player;
    const ranged = (w: string) => { const k = this.m.ix.weapons.get(w)?.kind ?? ""; return k.startsWith("ranged") || k === "thrown_bomb" || k === "boomerang" || k === "auto_shot"; };
    if ([p.primary, p.secondary, p.special].some(ranged)) return true;
    for (const [id, n] of s.items) if (n > 0) { const it = this.m.ix.items.get(id); if (it?.kind === "weapon" && ranged(it.ref)) return true; }
    return false;
  }

  mineOk(s: S, mine: { regions: string[]; tool: string; tier: number }): boolean {
    return mine.regions.some((r) => s.regions.has(r)) && (mine.tier <= 0 || this.toolTier(s, mine.tool) >= mine.tier);
  }

  minable(s: S, item: string): boolean {
    return this.o!.mines.some((m) => m.drops.some((d) => d.item === item) && this.mineOk(s, m));
  }

  stationOk(s: S, station: string): boolean {
    if (!station) return true;
    const b = this.o!.blocks.get(station);
    if (!b) return false;
    if (b.item && s.count(b.item) > 0) return true;
    return this.o!.mines.some((m) => m.block === station && m.regions.some((r) => s.regions.has(r)));
  }

  craftable(s: S, r: Recipe): boolean {
    return this.known(s, r.id) && this.stationOk(s, r.station) && r.inputs.every((x) => s.count(x.item) >= x.n);
  }

  private landmarkReached(P: Map<string, number>, id: string): boolean {
    const l = this.m.landmarkAt.get(id);
    return !!l && this.at(P, l.region, l.pos);
  }

  openMet(o: Objective, s: S, P: Map<string, number>): boolean {
    const om = this.o!;
    switch (o.type) {
      case "escape": return !!o.ref || om.wanted;
      case "chase": {
        if (!this.canDamage(s) || (!this.vehicleIds(s).size && !this.hasRanged(s))) return false;
        return om.vehicles.has(o.ref) ? this.vehiclePresent(s, o.ref) : this.enemies(s, P).has(o.ref);
      }
      case "race": return this.vehicleIds(s).size > 0 && this.landmarkReached(P, o.ref) && this.landmarkReached(P, o.to);
      case "drive": return (o.ref ? this.vehicleMatches(s, o.ref) : this.vehicleIds(s).size > 0) && this.landmarkReached(P, o.to);
      case "escort": case "tail": {
        const n = this.m.npcs.find((x) => x.value.id === o.ref);
        return !!n && this.at(P, n.region, n.pos) && this.landmarkReached(P, o.to);
      }
      case "steal": return this.vehicleMatches(s, o.ref) && this.landmarkReached(P, o.to);
      case "destroy": {
        if (!this.canDamage(s)) return false;
        if (om.vehicles.has(o.ref)) return this.vehiclePresent(s, o.ref);
        return this.m.objects.some((x) => (x.value.id === o.ref || x.value.id.startsWith(o.ref)) && this.objectReady(s, P, x.value.id));
      }
      case "gather": return this.minable(s, o.ref);
      case "craft": return (om.recipesFor.get(o.ref) ?? []).some((r) => this.craftable(s, r));
      case "tame": return (this.m.spec.creatures ?? []).some((c) => (c.kind === "pet" || c.kind === "herd" || c.kind === "steed") && !!c.food && (!o.ref || c.id === o.ref)
        && (s.count(c.food) > 0 || this.minable(s, c.food) || (om.recipesFor.get(c.food) ?? []).some((r) => this.craftable(s, r))));
      case "build": {
        if (o.to && !this.landmarkReached(P, o.to)) return false;
        if (o.ref) { const b = om.blocks.get(o.ref); return !!b?.item && s.count(b.item) > 0; }
        return [...om.blocks.values()].some((b) => (b.kind === "built" || b.kind === "light" || b.kind === "station") && !!b.item && s.count(b.item) > 0);
      }
      case "discover": return discoverMet(this.m.spec, o, s.regions);
      case "job": {
        const job = this.m.spec.jobs?.find((j) => j.id === o.ref) ?? (o.ref ? undefined : this.m.spec.jobs?.[0]);
        if (!job) return false;
        if (["vigilante", "bounty", "rampage"].includes(job.kind) && !this.canDamage(s)) return false;
        if (job.at) return this.landmarkReached(P, job.at);
        return !job.vehicle || this.vehicleMatches(s, job.vehicle);
      }
      case "buy": {
        const p = this.m.spec.properties?.find((x) => x.id === o.ref);
        return !!p && this.landmarkReached(P, p.at);
      }
      default: return false;
    }
  }

  private stageYield(s: S, o: Objective): S[] {
    if (o.type === "gather" && this.m.ix.items.has(o.ref)) return this.give(s, o.ref, INF);
    if (o.type !== "craft" || !this.m.ix.items.has(o.ref)) return [s];
    const r = (this.o!.recipesFor.get(o.ref) ?? []).find((x) => this.craftable(s, x));
    if (!r) return [s];
    if (r.inputs.every((x) => s.count(x.item) >= INF / 2)) return this.give(s, o.ref, INF);
    const crafts = Math.max(1, Math.ceil(o.n / r.n));
    for (const x of r.inputs) this.take(s, x.item, x.n * crafts);
    return this.give(s, o.ref, r.n * crafts);
  }

  giveMoney(s: S, amount: number): S[] {
    const cur = this.o?.currency;
    if (!cur || !this.m.ix.items.has(cur) || amount === 0) return [s];
    const n = Math.ceil(Math.abs(amount) / this.o!.currencyValue);
    if (amount < 0) { this.take(s, cur, n); return [s]; }
    return this.give(s, cur, n);
  }

  addRep(s: S, faction: string, points: number): S[] {
    if (!this.o?.repStart.has(faction) || points === 0) return [s];
    const before = this.repOf(s, faction);
    const after = Math.max(-100, Math.min(100, before + points));
    s.rep.set(faction, after);
    let states = [s];
    for (const i of this.m.rulesOn.get("rep_reached") ?? []) {
      const r = this.m.rules[i]!;
      if (r.ref !== faction) continue;
      const crossed = (before < r.n && after >= r.n) || (before > r.n && after <= r.n);
      if (crossed) states = states.flatMap((x) => this.fire(x, { on: "rep_reached", ref: faction }));
    }
    return states;
  }

  private missionRewards(s: S, qid: string): S[] {
    const m = this.m.ix.quests.get(qid)!.mission!;
    let states = this.giveMoney(s, rewardMoney(m.reward));
    if (m.repeat && m.reward > 0 && this.o!.currency && this.m.ix.items.has(this.o!.currency)) states = states.flatMap((x) => this.give(x, this.o!.currency, INF));
    for (const r of m.rep) states = states.flatMap((x) => this.addRep(x, r.faction, repPoints(r.n)));
    return states;
  }

  activeMissions(s: S): string[] {
    const out: string[] = [];
    for (const [id, k] of s.quests) {
      const q = this.m.ix.quests.get(id);
      if (q?.mission && k < q.stages.length) out.push(id);
    }
    return out;
  }

  offered(s: S, P: Map<string, number>, qid: string): boolean {
    const info = this.o!.missions.get(qid);
    if (!info || s.quests.has(qid)) return false;
    if (!info.mission.requires.every((g, i) => this.gateMet(g, `req:${qid}:${i}`, s))) return false;
    return this.giverReached(P, qid);
  }

  giverReached(P: Map<string, number>, qid: string): boolean {
    const m = this.o!.missions.get(qid)!.mission;
    if (m.giver) {
      const n = this.m.npcs.find((x) => x.value.id === m.giver);
      return !!n && this.at(P, n.region, n.pos);
    }
    return !!m.at && this.landmarkReached(P, m.at);
  }

  private eagerOpen(s: S): ((x: S) => S[]) | null {
    const o = this.o!;
    const want = this.paced ? this.relevant(s) : null;
    for (const mine of o.mines) {
      if (!this.mineOk(s, mine)) continue;
      const short = mine.drops.find((d) => this.m.ix.items.has(d.item) && s.count(d.item) < INF / 2 && (!want || want.has(d.item)));
      if (short) {
        return (x) => {
          let st = this.give(x, short.item, INF);
          if (!x.used.has(`bm:${mine.block}`)) {
            x.used.add(`bm:${mine.block}`);
            st = st.flatMap((y) => this.fire(y, { on: "block_mined", ref: mine.block }));
          }
          return st;
        };
      }
    }
    for (const r of o.recipes.values()) {
      if (!this.m.ix.items.has(r.item) || s.count(r.item) >= INF / 2 || !this.craftable(s, r) || (want && !want.has(r.item))) continue;
      if (!r.inputs.every((x) => s.count(x.item) >= INF / 2)) continue;
      return (x) => this.give(x, r.item, INF).flatMap((y) => this.fire(y, { on: "crafted", ref: r.item }));
    }
    for (const i of this.m.rulesOn.get("vehicle_entered") ?? []) {
      const r = this.m.rules[i]!;
      if (s.used.has(`ve:${i}`) || !(r.ref ? this.vehicleMatches(s, r.ref) : this.vehicleIds(s).size > 0)) continue;
      return (x) => { x.used.add(`ve:${i}`); return this.fire(x, { on: "vehicle_entered", ref: r.ref }); };
    }
    for (const i of this.m.rulesOn.get("block_placed") ?? []) {
      const r = this.m.rules[i]!;
      if (s.used.has(`bp:${i}`)) continue;
      const items = r.ref ? [o.blocks.get(r.ref)?.item ?? ""] : [...o.blocks.values()].map((b) => b.item);
      if (!items.some((it) => it && s.count(it) > 0)) continue;
      return (x) => { x.used.add(`bp:${i}`); return this.fire(x, { on: "block_placed", ref: r.ref }); };
    }
    return null;
  }

  private readonly relevantCache = new Map<string, Set<string>>();

  relevant(s: S): Set<string> {
    const o = this.o!;
    const stages = this.activeStages(s);
    const key = stages.map(({ q }) => `${q}:${s.quests.get(q)}`).sort().join(",");
    const hit = this.relevantCache.get(key);
    if (hit) return hit;
    const out = new Set<string>();
    const toolsFor = (kind: string, tier: number) => {
      const best = [...o.tools].filter(([, t]) => t.kind === kind && t.tier >= tier).sort((a, b) => a[1].tier - b[1].tier)[0];
      if (best) add(best[0]);
    };
    const add = (item: string): void => {
      if (out.has(item)) return;
      out.add(item);
      for (const r of o.recipesFor.get(item) ?? []) {
        for (const x of r.inputs) add(x.item);
        const b = r.station ? o.blocks.get(r.station) : undefined;
        if (b?.item) add(b.item);
      }
      for (const mine of o.mines) if (mine.tier > 0 && mine.drops.some((d) => d.item === item)) toolsFor(mine.tool, mine.tier);
    };
    for (const { o: obj } of stages) {
      if (obj.type === "gather" || obj.type === "craft" || obj.type === "collect" || obj.type === "deliver") add(obj.ref);
      if (obj.type === "build") { const b = o.blocks.get(obj.ref); if (b?.item) add(b.item); }
      const place = obj.type === "reach" ? (this.m.ix.regions.has(obj.ref) ? obj.ref : this.m.landmarkAt.get(obj.ref)?.region) : this.m.landmarkAt.get(obj.to)?.region;
      if (place) for (const c of this.m.conns) if (c.to === place && c.gateId) { const g = this.m.gates.get(c.gateId)!.gate; if (g.kind === "tool") toolsFor(g.ref, g.n); }
    }
    this.relevantCache.set(key, out);
    return out;
  }

  private branchesOpen(s: S, P: Map<string, number>, out: { label: string; run: (x: S) => S[] }[]): void {
    const o = this.o!;
    for (const id of o.missions.keys()) {
      if (this.offered(s, P, id)) out.push({ label: `accept mission ${id}`, run: (x) => this.startQuest(x, id) });
    }
    const want = this.paced ? this.relevant(s) : null;
    for (const r of o.recipes.values()) {
      if (!this.m.ix.items.has(r.item) || s.count(r.item) >= CAP || !this.craftable(s, r) || (want && !want.has(r.item))) continue;
      if (r.inputs.every((x) => s.count(x.item) >= INF / 2)) continue;
      out.push({
        label: `craft ${r.item} (${r.id})`,
        run: (x) => { for (const i of r.inputs) this.take(x, i.item, i.n); return this.give(x, r.item, r.n).flatMap((y) => this.fire(y, { on: "crafted", ref: r.item })); },
      });
    }
  }

  private activeStages(s: S): { q: string; o: Objective }[] {
    const out: { q: string; o: Objective }[] = [];
    for (const [id, k] of s.quests) {
      const q = this.m.ix.quests.get(id);
      if (q && k < q.stages.length) out.push({ q: id, o: q.stages[k]!.objective });
    }
    return out;
  }

  private eager(s: S): ((x: S) => S[]) | null {
    if (this.terminal(s)) return null;
    const m = this.m;
    if (this.o && s.won === 0) {
      const P = this.positions(s);
      for (const { q, o } of this.activeStages(s)) if (this.stateMet(o, s, P, q)) return (x) => this.completeStage(x, q);
    }
    if (s.won === 0 && m.spec.win.kind !== "survive" && this.winCondition(s)) return (x) => { x.won = 1; return [x]; };
    if (s.won === 0 && m.spec.win.kind === "survive") return (x) => { x.won = 1; return [x]; };
    const P = this.positions(s);

    for (const { q, o } of this.activeStages(s)) if (this.stateMet(o, s, P, q)) return (x) => this.completeStage(x, q);
    if (this.o) { const step = this.eagerOpen(s); if (step) return step; }
    const told = shapeEager(this, s);
    if (told) return told;

    for (const c of m.conns) {
      if (s.regions.has(c.to) || !m.ix.regions.has(c.to) || !this.at(P, c.from, c.pos)) continue;
      if (this.isOpen(c.gateId, s)) return (x) => this.enter(x, c.to);
    }

    for (const [item, ids] of m.keyGates) {
      const have = s.count(item);
      if (!have) continue;
      const shut = ids.filter((id) => !s.opened.has(id));
      if (!shut.length) continue;
      if (have < INF / 2 && (this.countedItems.has(item) || have < shut.length)) continue;
      const g = shut.map((id) => m.gates.get(id)!).find((g) => this.at(P, g.region, g.pos));
      if (g) return (x) => { x.opened.add(g.id); this.take(x, item, 1); return [x]; };
    }

    for (const t of m.treasures) {
      if (!s.used.has(t.key) && this.at(P, t.region, t.pos)) return (x) => { x.used.add(t.key); return this.give(x, t.item, 1); };
    }
    for (const o of m.objects) {
      const ob = o.value;
      if (!ob.item || !GIVING_OBJECTS.has(ob.type) || !m.ix.items.has(ob.item) || s.used.has(`i:${ob.id}`)) continue;
      if (this.objectReady(s, P, ob.id)) return (x) => { x.used.add(`i:${ob.id}`); return this.give(x, ob.item, 1); };
    }

    for (const [item, regions] of m.scatter) {
      if (s.count(item) < INF / 2 && m.ix.items.has(item) && [...regions].some((r) => s.regions.has(r))) return (x) => this.give(x, item, INF);
    }
    if (this.farmable && this.canDamage(s)) {
      for (const id of this.enemies(s, P)) {
        for (const d of m.ix.enemies.get(id)!.drops) {
          if (d.chance > 0 && m.ix.items.has(d.item) && s.count(d.item) < INF / 2) return (x) => this.give(x, d.item, INF);
        }
        if (m.rulesOn.has("enemy_defeated") && !s.used.has(`ed:${id}`)) {
          return (x) => { x.used.add(`ed:${id}`); return this.fire(x, { on: "enemy_defeated", ref: id }); };
        }
      }
    }
    for (const n of m.npcs) {
      if (!n.value.shop.length || !this.at(P, n.region, n.pos) || this.turnedAway(s, n.value.id)) continue;
      const rich = !!this.currency && s.count(this.currency) >= INF / 2;
      for (const e of n.value.shop) {
        if (!m.ix.items.has(e.item) || s.count(e.item) >= INF / 2) continue;
        if ((e.price === 0 || rich) && (!this.paced || this.relevant(s).has(e.item))) return (x) => this.give(x, e.item, INF);
      }
    }
    for (const i of m.rulesOn.get("enter_landmark") ?? []) {
      const r = m.rules[i]!;
      const l = m.landmarkAt.get(r.ref);
      if (l && !s.used.has(`lm:${r.ref}`) && !this.endsGame(r.ref) && this.at(P, l.region, l.pos)) {
        return (x) => { x.used.add(`lm:${r.ref}`); return this.fire(x, { on: "enter_landmark", ref: r.ref, region: l.region }); };
      }
    }
    if (m.rulesOn.has("wave_cleared") && this.canDamage(s)) {
      for (const r of m.spec.regions) {
        const wi = r.beats.findIndex((b) => b.beat === "waves");
        if (wi < 0 || !r.waves || s.used.has(`wv:${r.id}`) || !this.at(P, r.id, wi)) continue;
        const count = r.waves.count;
        return (x) => {
          x.used.add(`wv:${r.id}`);
          let st = [x];
          for (let k = 1; k <= count; k++) st = st.flatMap((y) => this.fire(y, { on: "wave_cleared", n: k, region: r.id }));
          return st;
        };
      }
    }
    for (const i of m.rulesOn.get("var_reached") ?? []) {
      const r = m.rules[i]!;
      if (!s.used.has(`vr:${i}`) && (s.vars.get(r.ref) ?? 0) >= r.n) {
        return (x) => { x.used.add(`vr:${i}`); return this.fire(x, { on: "var_reached", ref: r.ref }); };
      }
    }
    return null;
  }

  closure(s: S): S[] {
    const out: S[] = [];
    const work = [s];
    let guard = 0;
    while (work.length) {
      const x = work.pop()!;
      if (this.teach.length) this.checkTeach(x);
      const step = ++guard < 10_000 ? this.eager(x) : null;
      if (!step) { out.push(x); continue; }
      work.push(...step(x));
    }
    return out;
  }

  branches(s: S): { label: string; run: (x: S) => S[] }[] {
    if (this.terminal(s)) return [];
    const m = this.m;
    const P = this.positions(s);
    const out: { label: string; run: (x: S) => S[] }[] = [];

    for (const [item, ids] of m.keyGates) {
      if (!s.count(item)) continue;
      for (const id of ids) {
        const g = m.gates.get(id)!;
        if (s.opened.has(id) || !this.at(P, g.region, g.pos)) continue;
        out.push({ label: `use ${item} on the ${g.label}`, run: (x) => { x.opened.add(id); this.take(x, item, 1); return [x]; } });
      }
    }

    for (const n of m.npcs) {
      if (!this.at(P, n.region, n.pos)) continue;
      const npc = n.value;
      if (this.people?.wrongable.has(npc.id) && feels(s, npc.id) > -3 && this.canDamage(s)) out.push({ label: `wrong ${npc.id}`, run: (x) => this.feel(x, npc.id, -6) });
      if (this.turnedAway(s, npc.id)) continue;
      out.push({ label: `talk to ${npc.id}`, run: (x) => this.talk(x, npc.id) });
      if (this.currency && s.count(this.currency) < INF / 2) {
        for (const e of npc.shop) {
          if (e.price > 0 && s.count(this.currency) >= e.price && s.count(e.item) < CAP && m.ix.items.has(e.item)) {
            out.push({ label: `buy ${e.item} from ${npc.id}`, run: (x) => { this.take(x, this.currency, e.price); return this.give(x, e.item, 1); } });
          }
        }
      }
    }

    for (const i of m.rulesOn.get("enter_landmark") ?? []) {
      const r = m.rules[i]!;
      const l = m.landmarkAt.get(r.ref);
      if (!l || s.used.has(`lm:${r.ref}`) || !this.endsGame(r.ref) || !this.at(P, l.region, l.pos)) continue;
      if (out.some((b) => b.label === `enter landmark ${r.ref}`)) continue;
      out.push({ label: `enter landmark ${r.ref}`, run: (x) => { x.used.add(`lm:${r.ref}`); return this.fire(x, { on: "enter_landmark", ref: r.ref, region: l.region }); } });
    }

    const active = this.activeStages(s);
    for (const o of m.objects) {
      const ob = o.value;
      if (!m.interactable(ob) || !this.objectReady(s, P, ob.id)) continue;
      const relevant = !!ob.flag || (m.rulesOn.get("interact") ?? []).some((i) => m.rules[i]!.ref === ob.id)
        || active.some(({ o: obj }) => objectiveTargets(obj, ob.id));
      if (relevant) out.push({ label: `use ${ob.type} ${ob.id}`, run: (x) => this.interact(x, ob.id) });
    }

    out.push(...shapeBranches(this, s));
    if (this.o) this.branchesOpen(s, P, out);
    if (this.canDamage(s)) {
      for (const [id, b] of m.bossAt) {
        if (s.bosses.has(id) || !this.at(P, b.region, b.pos)) continue;
        if (this.paced && !this.bossDue(s, id)) continue;
        out.push({ label: `defeat boss ${id}`, run: (x) => this.fightBoss(x, id) });
      }
    }

    const occasions = ["timer", "at_time", "player_hp_below", "player_died", "object_destroyed"];
    if (m.spec.signature) occasions.push("power_used");
    if (this.o) {
      occasions.push("time_of_day", "night_began", "day_began");
      if (this.o.wanted) occasions.push("crime", "wanted_changed");
      if (this.canDamage(s) && (s.spawnedVehicles.size || this.vehicleIds(s).size)) occasions.push("vehicle_wrecked");
      if (this.activeStages(s).some(({ q }) => { const st = m.ix.quests.get(q)!.stages[s.quests.get(q)!]!; return !!st.fail?.length || !!st.timer; })) occasions.push("mission_failed");
    }
    for (const on of occasions) {
      for (const i of m.rulesOn.get(on) ?? []) {
        const r = m.rules[i]!;
        if (isFactRule(m.spec, r) || isReadRule(m.spec, r)) continue;
        if (r.once && s.fired.has(r.id)) continue;
        if (!this.conds(r.if, s)) continue;
        out.push({
          label: `rule ${r.id} fires (${on})`,
          run: (x) => {
            if (r.once) x.fired.add(r.id);
            this.union.rules.add(i);
            return this.run(x, r.do);
          },
        });
      }
    }
    return out;
  }

  talk(s: S, npcId: string): S[] {
    this.union.talked.add(npcId);
    const npc = this.m.ix.npcs.get(npcId)!;
    const talked = (o: Objective) => o.type === "talk" && o.ref === npcId;
    const handIn = (o: Objective) => o.type === "deliver" && o.to === npcId;
    const at = new Map([...s.quests].filter(([q, k]) => k < (this.m.ix.quests.get(q)?.stages.length ?? 0)));
    const met = this.gift(s, npcId).flatMap((x) => this.helped(x, npcId, this.handIn(x, npcId))).flatMap((x) => this.completeAt(x, talked, handIn)).flatMap((x) => this.gift(x, npcId));
    if (!npc.dialogue) return met;
    return met
      .flatMap((x) => (this.terminal(x) ? [x] : this.dialogue(x, npc.dialogue!, at)))
      .flatMap((x) => this.completeAt(x, talked, handIn));
  }

  interact(s: S, objId: string): S[] {
    this.union.interacted.add(objId);
    const ob = this.m.ix.objects.get(objId)!;
    let states = [s];
    if (ob.flag) {
      states = states.flatMap((x) => {
        if (ob.type === "switch" && x.flags.has(ob.flag)) { x.flags.delete(ob.flag); return [x]; }
        if (x.flags.has(ob.flag)) return [x];
        x.flags.add(ob.flag);
        return this.fire(x, { on: "flag_set", ref: ob.flag });
      });
    }
    states = states.flatMap((x) => (ob.type === "altar" && this.handIn(x, objId), this.completeAt(x,
      (o) => (o.type === "activate" && objectiveTargets(o, objId)) || (o.type === "defend" && o.ref === objId),
      (o) => o.type === "deliver" && o.to === objId)));
    return states.flatMap((x) => this.fire(x, { on: "interact", ref: objId, region: ob.region }));
  }

  private completeAt(s: S, plain: (o: Objective) => boolean, deliver: (o: Objective) => boolean): S[] {
    for (const { q, o } of this.activeStages(s)) {
      if (plain(o) || (deliver(o) && this.handed(s, q, s.quests.get(q)!) >= o.n)) {
        return this.completeStage(s, q).flatMap((x) => this.completeAt(x, plain, deliver));
      }
    }
    return [s];
  }

  private handed(s: S, q: string, k: number): number {
    return s.got.get(`${q}#${k}`) ?? 0;
  }

  private handIn(s: S, to: string): number {
    let first = 0;
    for (const [id, k] of s.quests) {
      const q = this.m.ix.quests.get(id);
      if (!q) continue;
      for (let i = k; i < q.stages.length; i++) {
        const o = q.stages[i]!.objective;
        if (o.type !== "deliver" || o.to !== to) continue;
        const need = o.n - this.handed(s, id, i);
        const have = s.count(o.ref);
        if (need <= 0 || have <= 0) continue;
        const got = Math.min(need, have);
        if (!s.got.has(`${id}#${i}`)) first++;
        this.take(s, o.ref, got);
        s.got.set(`${id}#${i}`, this.handed(s, id, i) + got);
      }
    }
    return first;
  }

  private handedLater(s: S, q: string, item: string): number {
    const def = this.m.ix.quests.get(q);
    const k = s.quests.get(q);
    if (!def || k === undefined) return 0;
    let n = 0;
    for (let i = k + 1; i < def.stages.length; i++) {
      const o = def.stages[i]!.objective;
      if (o.type === "deliver" && o.ref === item) n += this.handed(s, q, i);
    }
    return n;
  }

  private bossMissions: Map<string, string[]> | null = null;

  private bossDue(s: S, id: string): boolean {
    if (!this.bossMissions) {
      this.bossMissions = new Map();
      for (const q of this.m.spec.quests) {
        if (!q.mission) continue;
        for (const st of q.stages) {
          const o = st.objective;
          if (o.type !== "defeat" || !this.m.ix.bosses.has(o.ref)) continue;
          const list = this.bossMissions.get(o.ref) ?? [];
          if (!list.includes(q.id)) list.push(q.id);
          this.bossMissions.set(o.ref, list);
        }
      }
    }
    const qs = this.bossMissions.get(id);
    if (!qs?.length) return true;
    return qs.some((q) => { const k = s.quests.get(q); return k !== undefined && k < (this.m.ix.quests.get(q)?.stages.length ?? 0); });
  }

  fightBoss(s: S, id: string): S[] {
    const b = this.m.ix.bosses.get(id)!;
    const where = this.m.bossAt.get(id)?.region;
    let states = [s];
    b.phases.forEach((_, i) => { states = states.flatMap((x) => this.fire(x, { on: "boss_phase", ref: id, n: i + 1, region: where })); });
    return states.flatMap((x) => {
      if (this.terminal(x)) return [x];
      x.bosses.add(id);
      let st = [x];
      for (const d of b.drops) if (d.chance > 0 && this.m.ix.items.has(d.item)) st = st.flatMap((y) => this.give(y, d.item, 1));
      return st.flatMap((y) => this.fire(y, { on: "boss_defeated", ref: id, region: where }));
    });
  }

  record(s: S): void {
    const u = this.union;
    const P = this.positions(s);
    for (const r of s.regions) u.regions.add(r);
    for (const [k, v] of s.items) u.items.set(k, Math.max(u.items.get(k) ?? 0, v));
    for (const a of s.abilities) u.abilities.add(a);
    for (const f of s.flags) u.flags.add(f);
    for (const b of s.bosses) u.bosses.add(b);
    for (const g of s.opened) u.opened.add(g);
    for (const [q, k] of s.quests) u.quests.set(q, Math.max(u.quests.get(q) ?? -1, k));
    for (const [r, p] of P) u.pos.set(r, Math.max(u.pos.get(r) ?? 0, p));
    if (this.canDamage(s)) for (const e of this.enemies(s, P)) u.enemies.add(e);
    this.checkTeach(s, P);
    if (this.o) {
      for (const t of this.o.tools.values()) u.tools.set(t.kind, Math.max(u.tools.get(t.kind) ?? 0, this.toolTier(s, t.kind)));
      for (const k of this.vehicleKinds(s)) u.vehicleKinds.add(k);
      for (const f of this.o.repStart.keys()) u.rep.set(f, Math.max(u.rep.get(f) ?? -100, this.repOf(s, f)));
      for (const r of this.o.recipes.values()) if (this.craftable(s, r)) u.recipes.add(r.id);
      for (const mine of this.o.mines) if (this.mineOk(s, mine)) u.mines.add(mine.block);
    }
  }

  private checkTeach(s: S, P = this.positions(s)): void {
    for (const t of this.teach) {
      if (!this.at(P, t.region, t.idx) || s.abilities.has(t.ability) || this.union.teachEarly.has(t.key)) continue;
      this.union.teachEarly.add(t.key);
    }
  }
}

const counted = (c: Cond) => c.test === "tally";

export function objectiveTargets(o: Objective, objId: string): boolean {
  if (o.type === "activate") return o.ref === objId || (!!o.ref && objId.startsWith(o.ref));
  if (o.type === "defend") return o.ref === objId;
  if (o.type === "deliver") return o.to === objId;
  return false;
}

export function search(m: Model, maxStates = 20_000, opts: { paced?: boolean; until?: (u: Union) => boolean } = {}): SearchResult {
  const t0 = performance.now();
  const e = new Engine(m, !!opts.paced && !!m.open);
  const states = initialStates(m, e).flatMap((x) => e.closure(x));

  const nodes: Node[] = [];
  const byKey = new Map<string, number>();
  const add = (s: S, parent: number, label: string): number => {
    const k = s.key();
    const known = byKey.get(k);
    if (known !== undefined) return known;
    if (nodes.length >= maxStates) return -1;
    const id = nodes.length;
    nodes.push({ s, parent, label, succ: [] });
    byKey.set(k, id);
    return id;
  };
  for (const s of states) add(s, -1, "start");

  let complete = true;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!;
    e.record(node.s);
    if (opts.until?.(e.union)) { complete = false; break; }
    for (const b of e.branches(node.s)) {
      for (const next of b.run(node.s.clone()).flatMap((x) => e.closure(x))) {
        const id = add(next, i, b.label);
        if (id < 0) { complete = false; continue; }
        if (id !== i && !node.succ.includes(id)) node.succ.push(id);
      }
    }
  }
  const winning = nodes.flatMap((n, i) => (n.s.won !== 0 ? [i] : []));
  return { nodes, complete, winning, union: e.union, ms: performance.now() - t0 };
}

export function initialStates(m: Model, e: Engine): S[] {
  const spec = m.spec;
  const init = new S();
  if (m.ix.regions.has(spec.start)) init.regions.add(spec.start);
  for (const a of spec.player.abilities) init.abilities.add(a);
  if (m.open) {
    if (m.open.vehicles.has(m.open.startVehicle)) init.vehicles.add(m.open.startVehicle);
    for (const [f, v] of m.open.repStart) init.rep.set(f, v);
  }
  let states = [init];
  for (const it of spec.player.items) if (m.ix.items.has(it.item)) states = states.flatMap((x) => e.give(x, it.item, it.n));
  for (const q of spec.quests) if (q.auto) states = states.flatMap((x) => e.startQuest(x, q.id));
  states = states.flatMap((x) => e.fire(x, { on: "game_start" }));
  states = states.flatMap((x) => e.actBegan(x));
  if (m.ix.regions.has(spec.start)) states = states.flatMap((x) => e.fire(x, { on: "enter_region", ref: spec.start, region: spec.start }));
  return states;
}

export function trace(nodes: Node[], i: number): string[] {
  const out: string[] = [];
  for (let n = i; n >= 0 && nodes[n]!.parent >= 0; n = nodes[n]!.parent) out.push(nodes[n]!.label);
  return out.reverse();
}
