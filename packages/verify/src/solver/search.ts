/**
 * Abstract state search over the progression model.
 *
 * States hold regions reached, items, abilities, flags, variables, quest
 * stages, bosses defeated, gates opened and one-shot sources used. Events that
 * only add facts and cannot be regretted (entering an open region, picking up
 * treasure, quest stages whose condition already holds, farming renewable
 * drops) run eagerly inside `closure`. Events where order or choice matters
 * branch: using a key on a door, talking to an NPC (each dialogue path is a
 * branch), using an object, fighting a boss, buying with finite money, and
 * time- or health-based rule triggers.
 *
 * Approximations: `chance` and `hp_pct` conditions count as true; repeatable
 * rules fire once per abstract occasion; item counts cap at CAP (renewable
 * items are INF). The search stops at `maxStates` and says so.
 */
import type { Action, Cond, Gate, Objective } from "@gen/spec";
import { INF, type Model } from "./model";
import { GIVING_OBJECTS } from "../supply";
import { S } from "./state";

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
  /** Quest id to the highest stage index reached (stages.length = done). */
  quests: Map<string, number>;
  rules: Set<number>;
  pos: Map<string, number>;
  talked: Set<string>;
  interacted: Set<string>;
  enemies: Set<string>;
  /** Teach beats (by "region:index") reachable without their ability. */
  teachEarly: Set<string>;
}

export interface SearchResult {
  nodes: Node[];
  complete: boolean;
  /** Nodes where the game is won (by the condition or by an action). */
  winning: number[];
  union: Union;
  ms: number;
}

type Trigger = { on: string; ref?: string; n?: number; region?: string };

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

export class Engine {
  private depth = 0;
  readonly union: Union = {
    regions: new Set(), items: new Map(), abilities: new Set(), flags: new Set(), bosses: new Set(), opened: new Set(),
    quests: new Map(), rules: new Set(), pos: new Map(), talked: new Set(), interacted: new Set(), enemies: new Set(),
    teachEarly: new Set(),
  };
  /** Items whose count matters beyond "held": using them as keys must branch. */
  private readonly countedItems = new Set<string>();
  private readonly currency: string;
  private readonly regionFoes = new Map<string, string[]>();
  private readonly bossMinions = new Map<string, string[]>();
  private readonly objectsById: Map<string, Model["objects"][number]>;
  /** Some enemy drops something or some rule listens for enemy defeats. */
  private readonly farmable: boolean;
  private readonly teach: { region: string; idx: number; ability: string; key: string }[] = [];

  constructor(readonly m: Model) {
    const spec = m.spec;
    for (const q of spec.quests) for (const st of q.stages) {
      if (st.objective.type === "collect" || st.objective.type === "deliver") this.countedItems.add(st.objective.ref);
    }
    const conds = (cs: Cond[]) => cs.forEach((c) => { if (c.test === "has_item") this.countedItems.add(c.ref); });
    for (const d of spec.dialogues) { d.starts.forEach((s) => conds(s.if)); d.nodes.forEach((n) => n.choices.forEach((c) => conds(c.if))); }
    spec.rules.forEach((r) => conds(r.if));
    for (const g of m.gates.values()) if (g.gate.kind === "items") this.countedItems.add(g.gate.ref);
    this.currency = spec.progression.currency;
    this.objectsById = new Map(m.objects.map((o) => [o.value.id, o]));
    for (const r of spec.regions) this.regionFoes.set(r.id, r.enemies.map((e) => e.enemy));
    for (const b of spec.bosses) this.bossMinions.set(b.id, b.phases.flatMap((p) => p.attacks.map((a) => a.minion).filter(Boolean)));
    this.farmable = m.rulesOn.has("enemy_defeated") || spec.enemies.some((e) => e.drops.length > 0);
    for (const r of spec.regions) r.beats.forEach((b, i) => {
      if (b.beat !== "teach" || !b.ref || !m.abilitySources.has(b.ref) || spec.player.abilities.includes(b.ref as never)) return;
      const earlier = r.beats.slice(0, i).filter((x) => x.beat === "treasure" && m.ix.items.get(x.ref)?.kind === "ability" && m.ix.items.get(x.ref)?.ref === b.ref).map((x) => x.ref);
      if (!earlier.length) this.teach.push({ region: r.id, idx: i, ability: b.ref, key: `${r.id}:${i}` });
    });
  }

  /* ------------------------------------------------------------ queries */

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
      // Open-world gate kinds (tool, rep, vehicle): never met until V1 models them (docs/OPENWORLD.md).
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

  /** Enemies the player can meet in this state (region mixes, spawns, boss minions, and their minions). */
  enemies(s: S, P: Map<string, number>): Set<string> {
    const out = new Set<string>();
    const addAll = (ids: readonly string[]) => { for (const id of ids) for (const e of this.minionClosure(id)) out.add(e); };
    for (const r of s.regions) addAll(this.regionFoes.get(r) ?? []);
    for (const id of s.spawned) addAll([id]);
    for (const [, b] of this.m.bossAt) if (this.at(P, b.region, b.pos)) addAll(this.bossMinions.get(b.value.id) ?? []);
    return out;
  }

  private readonly closureCache = new Map<string, string[]>();
  /** An enemy plus the minions it brings, transitively; empty for unknown ids. */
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
      // Open-world conditions (wanted, hour, night, rep...): states the player can bring about; V1 refines them.
      default: return true;
    }
  }

  conds(cs: Cond[], s: S, region?: string): boolean {
    return cs.every((c) => this.cond(c, s, region));
  }

  /* ------------------------------------------------------------ effects */

  fire(s: S, t: Trigger): S[] {
    const idxs = this.m.rulesOn.get(t.on);
    if (!idxs || this.depth > MAX_DEPTH) return [s];
    this.depth++;
    let states = [s];
    for (const i of idxs) {
      const r = this.m.rules[i]!;
      if (t.on === "enemy_defeated" ? r.ref && r.ref !== t.ref : r.ref !== (t.ref ?? r.ref)) continue;
      if ((t.on === "boss_phase" || t.on === "quest_stage" || t.on === "wave_cleared") && r.n && r.n !== t.n) continue;
      states = states.flatMap((x) => {
        if (this.terminal(x)) return [x];
        if (r.once && x.fired.has(r.id)) return [x];
        if (!this.conds(r.if, x, t.region)) return [x];
        if (r.once) x.fired.add(r.id);
        this.union.rules.add(i);
        return this.run(x, r.do, t.region);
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
    if (s.quests.has(q) || !this.m.ix.quests.has(q)) return [s];
    s.quests.set(q, 0);
    return this.fire(s, { on: "quest_started", ref: q });
  }

  completeStage(s: S, qid: string): S[] {
    const q = this.m.ix.quests.get(qid)!;
    const k = s.quests.get(qid)!;
    if (k >= q.stages.length) return [s];
    s.quests.set(qid, k + 1);
    let states = this.run(s, q.stages[k]!.then);
    states = states.flatMap((x) => this.fire(x, { on: "quest_stage", ref: qid, n: k + 1 }));
    if (k + 1 < q.stages.length) return states;
    return states.flatMap((x) => this.run(x, q.rewards))
      .flatMap((x) => this.fire(x, { on: "quest_done", ref: qid }))
      .flatMap((x) => (q.next ? this.startQuest(x, q.next) : [x]));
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
      case "win": s.won = this.winCondition(s) ? 1 : 2; return [s];
      case "lose": s.lost = true; return [s];
      default: void region; return [s];
    }
  }

  dialogue(s: S, id: string): S[] {
    const d = this.m.ix.dialogues.get(id);
    if (!d || this.depth > MAX_DEPTH) return [s];
    const start = d.starts.find((st) => this.conds(st.if, s));
    if (!start) return [s];
    const nodes = new Map(d.nodes.map((x) => [x.id, x] as const));
    const end = (x: S) => this.fire(x, { on: "dialogue_ended", ref: id });
    this.depth++;
    const walk = (x: S, nodeId: string, seen: Set<string>): S[] => {
      const node = nodes.get(nodeId);
      if (!node || seen.has(nodeId) || this.terminal(x)) return end(x);
      const seen2 = new Set(seen).add(nodeId);
      return this.run(x, node.do).flatMap((y) => {
        if (this.terminal(y)) return [y];
        if (!node.choices.length) return walk(y, node.next, seen2);
        const open = node.choices.filter((c) => this.conds(c.if, y));
        if (!open.length) return end(y);
        return open.flatMap((c, i) => {
          const z = i === open.length - 1 ? y : y.clone();
          return this.run(z, c.do).flatMap((w) => walk(w, c.next, seen2));
        });
      });
    };
    // Clone before branching so sibling choices do not share mutations.
    const out = walk(s, start.node, new Set());
    this.depth--;
    return out;
  }

  /* ------------------------------------------------------- objectives */

  /** Objectives satisfied by the state itself (not by an action at a place). */
  stateMet(o: Objective, s: S, P: Map<string, number>): boolean {
    switch (o.type) {
      case "reach": {
        if (s.regions.has(o.ref)) return true;
        const l = this.m.landmarkAt.get(o.ref);
        return !!l && this.at(P, l.region, l.pos);
      }
      case "defeat":
        if (this.m.ix.bosses.has(o.ref)) return s.bosses.has(o.ref);
        return this.canDamage(s) && this.enemies(s, P).has(o.ref);
      case "collect": return s.count(o.ref) >= o.n;
      case "survive": return true;
      case "choice": return s.flags.has(o.ref);
      case "clear": {
        const r = this.m.ix.regions.get(o.ref);
        return !!r && s.regions.has(o.ref) && this.canDamage(s) && r.enemies.length > 0;
      }
      case "defend": return this.objectReady(s, P, o.ref);
      default: return false;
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

  /* ------------------------------------------------------------ closure */

  private eager(s: S): ((x: S) => S[]) | null {
    if (this.terminal(s)) return null;
    const m = this.m;
    if (s.won === 0 && m.spec.win.kind !== "survive" && this.winCondition(s)) return (x) => { x.won = 1; return [x]; };
    if (s.won === 0 && m.spec.win.kind === "survive") return (x) => { x.won = 1; return [x]; };
    const P = this.positions(s);

    for (const { q, o } of this.activeStages(s)) if (this.stateMet(o, s, P)) return (x) => this.completeStage(x, q);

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

    // Scattered copies: their number is the world stage's business; here they never run out.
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
      if (!n.value.shop.length || !this.at(P, n.region, n.pos)) continue;
      const rich = !!this.currency && s.count(this.currency) >= INF / 2;
      for (const e of n.value.shop) {
        if (!m.ix.items.has(e.item) || s.count(e.item) >= INF / 2) continue;
        if (e.price === 0 || rich) return (x) => this.give(x, e.item, INF);
      }
    }
    for (const i of m.rulesOn.get("enter_landmark") ?? []) {
      const r = m.rules[i]!;
      const l = m.landmarkAt.get(r.ref);
      if (l && !s.used.has(`lm:${r.ref}`) && this.at(P, l.region, l.pos)) {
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

  /* ------------------------------------------------------------ branches */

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
      out.push({ label: `talk to ${npc.id}`, run: (x) => this.talk(x, npc.id) });
      if (this.currency && s.count(this.currency) < INF / 2) {
        for (const e of npc.shop) {
          if (e.price > 0 && s.count(this.currency) >= e.price && s.count(e.item) < CAP && m.ix.items.has(e.item)) {
            out.push({ label: `buy ${e.item} from ${npc.id}`, run: (x) => { this.take(x, this.currency, e.price); return this.give(x, e.item, 1); } });
          }
        }
      }
    }

    const active = this.activeStages(s);
    for (const o of m.objects) {
      const ob = o.value;
      if (!m.interactable(ob) || !this.objectReady(s, P, ob.id)) continue;
      const relevant = !!ob.flag || (m.rulesOn.get("interact") ?? []).some((i) => m.rules[i]!.ref === ob.id)
        || active.some(({ o: obj }) => objectiveTargets(obj, ob.id));
      if (relevant) out.push({ label: `use ${ob.type} ${ob.id}`, run: (x) => this.interact(x, ob.id) });
    }

    if (this.canDamage(s)) {
      for (const [id, b] of m.bossAt) {
        if (s.bosses.has(id) || !this.at(P, b.region, b.pos)) continue;
        out.push({ label: `defeat boss ${id}`, run: (x) => this.fightBoss(x, id) });
      }
    }

    for (const on of ["timer", "at_time", "player_hp_below", "player_died"]) {
      for (const i of m.rulesOn.get(on) ?? []) {
        const r = m.rules[i]!;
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
    const after = npc.dialogue ? this.dialogue(s, npc.dialogue) : [s];
    return after.flatMap((x) => this.completeAt(x, (o) => o.type === "talk" && o.ref === npcId, (o) => o.type === "deliver" && o.to === npcId));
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
    states = states.flatMap((x) => this.completeAt(x,
      (o) => (o.type === "activate" && objectiveTargets(o, objId)) || (o.type === "defend" && o.ref === objId),
      (o) => o.type === "deliver" && o.to === objId));
    return states.flatMap((x) => this.fire(x, { on: "interact", ref: objId, region: ob.region }));
  }

  /** Complete active stages matched by `plain`, and deliveries matched by `deliver` when the items are held. */
  private completeAt(s: S, plain: (o: Objective) => boolean, deliver: (o: Objective) => boolean): S[] {
    for (const { q, o } of this.activeStages(s)) {
      if (plain(o)) return this.completeStage(s, q).flatMap((x) => this.completeAt(x, plain, deliver));
      if (deliver(o) && s.count(o.ref) >= o.n) {
        this.take(s, o.ref, o.n);
        return this.completeStage(s, q).flatMap((x) => this.completeAt(x, plain, deliver));
      }
    }
    return [s];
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

  /* ------------------------------------------------------------ union */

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
  }

  /**
   * A teach beat is early when some state reaches it without the ability.
   * Beats with the ability's treasure earlier in the same region are exempt
   * (the player walks past it first). Called on intermediate closure states too,
   * because eager pickups would otherwise hide the moment before.
   */
  private checkTeach(s: S, P = this.positions(s)): void {
    for (const t of this.teach) {
      if (!this.at(P, t.region, t.idx) || s.abilities.has(t.ability) || this.union.teachEarly.has(t.key)) continue;
      this.union.teachEarly.add(t.key);
    }
  }
}

/** Does an objective name this object (by id or id prefix)? */
export function objectiveTargets(o: Objective, objId: string): boolean {
  if (o.type === "activate") return o.ref === objId || (!!o.ref && objId.startsWith(o.ref));
  if (o.type === "defend") return o.ref === objId;
  if (o.type === "deliver") return o.to === objId;
  return false;
}

export function search(m: Model, maxStates = 20_000): SearchResult {
  const t0 = performance.now();
  const e = new Engine(m);
  const spec = m.spec;
  const init = new S();
  if (m.ix.regions.has(spec.start)) init.regions.add(spec.start);
  for (const a of spec.player.abilities) init.abilities.add(a);
  let states = [init];
  for (const it of spec.player.items) if (m.ix.items.has(it.item)) states = states.flatMap((x) => e.give(x, it.item, it.n));
  for (const q of spec.quests) if (q.auto) states = states.flatMap((x) => e.startQuest(x, q.id));
  states = states.flatMap((x) => e.fire(x, { on: "game_start" }));
  if (m.ix.regions.has(spec.start)) states = states.flatMap((x) => e.fire(x, { on: "enter_region", ref: spec.start, region: spec.start }));
  states = states.flatMap((x) => e.closure(x));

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

/** Labels of the events from the start to node `i`. */
export function trace(nodes: Node[], i: number): string[] {
  const out: string[] = [];
  for (let n = i; n >= 0 && nodes[n]!.parent >= 0; n = nodes[n]!.parent) out.push(nodes[n]!.label);
  return out.reverse();
}
