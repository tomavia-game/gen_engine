/**
 * Explains why something the search never reached is out of reach, as a
 * chain of requirements ("summit ← boss gate on frozen_stair → summit ←
 * boss rime_warden is fought in summit"). A chain that comes back to a
 * requirement already on the stack is a circular dependency.
 */
import type { Gate } from "@gen/spec";
import type { Model, Source, ActionHome } from "./model";
import type { Union } from "./search";
import { objectiveTargets } from "./search";
import { forEachActionList } from "../view";

export interface Why {
  steps: string[];
  cycle: boolean;
}

const MAX_DEPTH = 10;

export class Explainer {
  private stack: string[] = [];

  constructor(private readonly m: Model, private readonly u: Union) {}

  private guard(key: string, label: string, fn: () => Why | null): Why | null {
    if (this.stack.includes(key)) return { steps: [`${label}, which is where this chain started (circular)`], cycle: true };
    if (this.stack.length >= MAX_DEPTH) return { steps: [`${label} (chain truncated)`], cycle: false };
    this.stack.push(key);
    try {
      return fn();
    } finally {
      this.stack.pop();
    }
  }

  private chain(first: string, rest: Why | null): Why {
    return rest ? { steps: [first, ...rest.steps], cycle: rest.cycle } : { steps: [first], cycle: false };
  }

  /** Pick the explanation among alternatives that all fail. */
  private pick(ws: (Why | null)[]): Why | null {
    const real = ws.filter((w): w is Why => !!w);
    if (real.length < ws.length) return null; // some alternative works
    if (!real.length) return null;
    // An alternative that loops back cannot help; the cause is a non-looping one. Only when every alternative loops is it circular.
    const plain = real.filter((w) => !w.cycle).sort((a, b) => a.steps.length - b.steps.length);
    return plain[0] ?? real.sort((a, b) => a.steps.length - b.steps.length)[0]!;
  }

  region(id: string): Why | null {
    if (this.u.regions.has(id)) return null;
    return this.guard(`region:${id}`, `region ${id} is unreachable`, () => {
      const incoming = this.m.conns.filter((c) => c.to === id);
      if (!incoming.length) return { steps: [`no connection or portal leads to ${id}`], cycle: false };
      const best = this.pick(incoming.map((c) => {
        if (!this.u.regions.has(c.from)) return this.chain(`${id} is entered from ${c.from}`, this.region(c.from));
        if ((this.u.pos.get(c.from) ?? 0) < c.pos) return this.chain(`the way from ${c.from} to ${id} is past a blocker`, this.block(c.from));
        return c.gateId ? this.gate(c.gateId) : null;
      }));
      return best;
    });
  }

  block(region: string): Why | null {
    const pos = this.u.pos.get(region) ?? 0;
    const b = (this.m.blockers.get(region) ?? []).find((x) => x.idx === pos);
    if (!b) return { steps: [`${region} is blocked at beat ${pos}`], cycle: false };
    if (b.kind === "gate") return this.gate(b.gateId);
    if (b.kind === "boss") return this.boss(b.boss);
    return { steps: [`the ${b.beat} at beat ${pos} of ${region} needs the player to deal damage, and no weapon can`], cycle: false };
  }

  gate(id: string): Why | null {
    const g = this.m.gates.get(id);
    if (!g || this.u.opened.has(id)) return null;
    const label = `the ${g.label} needs`;
    const gate = g.gate;
    return this.guard(`gate:${id}`, `the ${g.label}`, () => {
      switch (gate.kind) {
        case "key": {
          const held = this.u.items.get(gate.ref) ?? 0;
          if (held > 0) {
            const others = (this.m.keyGates.get(gate.ref) ?? []).length;
            return { steps: [`${label} key ${gate.ref}, but the ${held} obtainable ${held === 1 ? "copy is" : "copies are"} needed by ${others} key gates or never held while the gate is in reach`], cycle: false };
          }
          return this.chain(`${label} key ${gate.ref}`, this.item(gate.ref, 1));
        }
        case "items": return this.chain(`${label} ${gate.n} × ${gate.ref}`, this.item(gate.ref, gate.n));
        case "ability": return this.chain(`${label} ability ${gate.ref}`, this.ability(gate.ref));
        case "flag": return this.chain(`${label} flag ${gate.ref}`, this.flag(gate.ref));
        case "quest": return this.chain(`${label} quest ${gate.ref} done`, this.quest(gate.ref));
        case "boss": return this.chain(`${label} boss ${gate.ref} defeated`, this.boss(gate.ref));
        case "clear": return { steps: [`${label} the area cleared, and the player cannot deal damage`], cycle: false };
        default: return this.openGate(gate, label);
      }
    });
  }

  /* ------------------------------------------------------- open world */

  /** Tool, reputation and vehicle gates (and any gate a mission requires). */
  private openGate(gate: Gate, label: string): Why | null {
    switch (gate.kind) {
      case "tool": return this.chain(`${label} a ${gate.ref} of tier ${gate.n}`, this.tool(gate.ref, gate.n));
      case "rep": return this.rep(gate.ref, gate.n);
      case "vehicle": return this.chain(`${label} a vehicle of kind ${gate.ref}`, this.vehicleKind(gate.ref));
      default: return { steps: [`${label} ${gate.kind} ${gate.ref}, which the solver does not model`], cycle: false };
    }
  }

  /** Whether a gate (without a gate id: a mission requirement) ever holds. */
  private gateHolds(g: Gate): boolean {
    const u = this.u;
    switch (g.kind) {
      case "items": return (u.items.get(g.ref) ?? 0) >= Math.max(1, g.n);
      case "key": return (u.items.get(g.ref) ?? 0) > 0;
      case "ability": return u.abilities.has(g.ref);
      case "flag": return u.flags.has(g.ref);
      case "quest": { const q = this.m.ix.quests.get(g.ref); return !!q && u.quests.get(g.ref) === q.stages.length; }
      case "boss": return u.bosses.has(g.ref);
      case "clear": return u.enemies.size > 0 || this.m.startCanDamage;
      case "tool": return (u.tools.get(g.ref) ?? 0) >= Math.max(1, g.n);
      case "rep": return (u.rep.get(g.ref) ?? this.m.open?.repStart.get(g.ref) ?? 0) >= g.n;
      case "vehicle": return u.vehicleKinds.has(g.ref);
    }
  }

  /** Explain a gate that has no gate id (a mission requirement). */
  requirement(g: Gate): Why | null {
    if (this.gateHolds(g)) return null;
    const label = `it needs`;
    switch (g.kind) {
      case "key": case "items": return this.chain(`${label} ${Math.max(1, g.n)} × ${g.ref}`, this.item(g.ref, Math.max(1, g.n)));
      case "ability": return this.chain(`${label} ability ${g.ref}`, this.ability(g.ref));
      case "flag": return this.chain(`${label} flag ${g.ref}`, this.flag(g.ref));
      case "quest": return this.chain(`${label} quest ${g.ref} done`, this.quest(g.ref));
      case "boss": return this.chain(`${label} boss ${g.ref} defeated`, this.boss(g.ref));
      case "clear": return { steps: [`${label} an area cleared, and the player cannot deal damage`], cycle: false };
      default: return this.openGate(g, label);
    }
  }

  tool(kind: string, tier: number): Why | null {
    if ((this.u.tools.get(kind) ?? 0) >= tier) return null;
    return this.guard(`tool:${kind}:${tier}`, `a ${kind} of tier ${tier}`, () => {
      const items = [...(this.m.open?.tools ?? new Map())].filter(([, t]) => t.kind === kind && t.tier >= tier).map(([id]) => id);
      if (!items.length) return { steps: [`no tool item is a ${kind} of tier ${tier} or better`], cycle: false };
      const w = this.pick(items.map((id) => this.item(id, 1)));
      return w ? this.chain(`a ${kind} of tier ${tier} is ${items.join(" or ")}`, w) : null;
    });
  }

  rep(faction: string, n: number): Why | null {
    const best = this.u.rep.get(faction) ?? this.m.open?.repStart.get(faction) ?? 0;
    if (best >= n) return null;
    return { steps: [`reputation with ${faction} must reach ${n}, but the mission rewards and add_rep actions on any path raise it to at most ${best}`], cycle: false };
  }

  vehicleKind(kind: string): Why | null {
    if (this.u.vehicleKinds.has(kind)) return null;
    const any = [...(this.m.open?.vehicles.values() ?? [])].filter((v) => v.kind === kind).map((v) => v.id);
    if (!any.length) return { steps: [`no vehicle of kind ${kind} exists in the vehicles table`], cycle: false };
    return { steps: [`no ${kind} (${any.join(", ")}) can be had: none is the start vehicle, given by give_vehicle or an ownership item, and none stands parked or in traffic where a player with hotwire could take it`], cycle: false };
  }

  recipe(id: string): Why | null {
    const r = this.m.open?.recipes.get(id);
    if (!r) return { steps: [`recipe ${id} does not exist`], cycle: false };
    if (this.u.recipes.has(id)) return null;
    return this.guard(`recipe:${id}`, `recipe ${id}`, () => {
      if (!r.known && !this.learnable(id)) return { steps: [`recipe ${id} is not known and nothing teaches it (unlock_recipe or a blueprint)`], cycle: false };
      if (r.station) {
        const b = this.m.open!.blocks.get(r.station);
        if (!b) return { steps: [`recipe ${id} needs station ${r.station}, which is not a block`], cycle: false };
        const w = b.item ? this.item(b.item, 1) : { steps: [`station ${r.station} has no placing item`], cycle: false };
        if (w) return this.chain(`recipe ${id} needs the station ${r.station} nearby`, w);
      }
      for (const x of r.inputs) {
        const w = this.item(x.item, x.n);
        if (w) return this.chain(`recipe ${id} needs ${x.n} × ${x.item}`, w);
      }
      if (!r.known) {
        const w = this.learn(id);
        if (w) return this.chain(`recipe ${id} must be learned first`, w);
      }
      return null;
    });
  }

  private learnable(id: string): boolean {
    let found = false;
    forEachActionList(this.m.spec, (arr) => { if (arr.some((a) => a.do === "unlock_recipe" && a.ref === id)) found = true; });
    return found || [...(this.m.open?.blueprints ?? new Map())].some(([, r]) => r === id);
  }

  private learn(id: string): Why | null {
    const ways: (Why | null)[] = [];
    forEachActionList(this.m.spec, (arr, path) => {
      if (arr.some((a) => a.do === "unlock_recipe" && a.ref === id) && /^(rules|dialogues|quests)\[/.test(path)) {
        ways.push(this.chain(`it is taught at ${path}`, this.homeOfPath(path)));
      }
    });
    for (const [item, r] of this.m.open?.blueprints ?? new Map()) if (r === id) ways.push(this.item(item, 1));
    return ways.length ? this.pick(ways) : null;
  }

  private homeOfPath(path: string): Why | null {
    const m = /^quests\[(\d+)\]/.exec(path);
    if (m) return this.quest(this.m.spec.quests[Number(m[1])]!.id);
    const r = /^rules\[(\d+)\]/.exec(path);
    if (r) return this.rule(Number(r[1]));
    return null;
  }

  mine(block: string): Why | null {
    const mine = this.m.open?.mines.find((x) => x.block === block);
    if (!mine || this.u.mines.has(block)) return null;
    return this.guard(`mine:${block}`, `block ${block}`, () => {
      if (!mine.regions.length) return { steps: [`block ${block} grows in no district`], cycle: false };
      if (!mine.regions.some((r) => this.u.regions.has(r))) {
        return this.chain(`block ${block} grows in ${mine.regions.join(", ")}`, this.pick(mine.regions.map((r) => this.region(r))));
      }
      if (mine.tier > 0) return this.chain(`block ${block} needs a ${mine.tool} of tier ${mine.tier}`, this.tool(mine.tool, mine.tier));
      return null;
    });
  }

  mission(qid: string): Why | null {
    const info = this.m.open?.missions.get(qid);
    if (!info) return null;
    return this.guard(`mission:${qid}`, `mission ${qid}`, () => {
      for (const g of info.mission.requires) {
        const w = this.requirement(g);
        if (w) return this.chain(`mission ${qid} is offered only once ${g.kind} ${g.ref}${g.kind === "tool" || g.kind === "rep" || g.kind === "items" ? ` ${g.n}` : ""} holds`, w);
      }
      const m = info.mission;
      if (m.giver) {
        const w = this.npc(m.giver);
        if (w) return this.chain(`mission ${qid} is offered by ${m.giver}`, w);
      } else if (m.at) {
        const l = this.m.landmarkAt.get(m.at);
        const w = l ? this.region(l.region) : { steps: [`landmark ${m.at} does not exist`], cycle: false };
        if (w) return this.chain(`mission ${qid} is offered at ${m.at}`, w);
      } else return { steps: [`mission ${qid} names no giver and no place`], cycle: false };
      return null;
    });
  }

  /** The new objective types (see the search's openMet). */
  private openObjective(o: { type: string; ref: string; to: string; n: number }): Why | null {
    const om = this.m.open;
    if (!om) return null;
    const place = (id: string): Why | null => {
      if (!id) return null;
      const l = this.m.landmarkAt.get(id);
      return l ? this.region(l.region) : { steps: [`landmark ${id} does not exist`], cycle: false };
    };
    const vehicle = (ref: string): Why | null => {
      if (!ref) return this.u.vehicleKinds.size ? null : { steps: [`the player never has a vehicle: no start vehicle, give_vehicle or ownership item, and no hotwire to take one`], cycle: false };
      const v = om.vehicles.get(ref);
      return this.vehicleKind(v ? v.kind : ref);
    };
    switch (o.type) {
      case "escape": return om.wanted || o.ref ? null : { steps: [`there is no wanted system to escape: open.wanted.faction names no law faction`], cycle: false };
      case "gather": {
        const mines = om.mines.filter((m) => m.drops.some((d) => d.item === o.ref));
        if (!mines.length) return { steps: [`no natural block drops ${o.ref}`], cycle: false };
        return this.pick(mines.map((m) => this.mine(m.block)));
      }
      case "craft": {
        const rs = om.recipesFor.get(o.ref) ?? [];
        if (!rs.length) return { steps: [`no recipe makes ${o.ref}`], cycle: false };
        return this.pick(rs.map((r) => this.recipe(r.id)));
      }
      case "build": {
        const b = om.blocks.get(o.ref);
        return (b?.item ? this.item(b.item, 1) : null) ?? place(o.to);
      }
      case "escort": case "tail": return this.npc(o.ref) ?? place(o.to);
      case "race": return vehicle("") ?? place(o.ref) ?? place(o.to);
      case "drive": return vehicle(o.ref) ?? place(o.to);
      case "steal": return vehicle(o.ref) ?? place(o.to);
      case "chase": case "destroy":
        return this.m.startCanDamage || this.u.enemies.size ? null : { steps: [`the player cannot deal damage`], cycle: false };
      default: return null;
    }
  }

  item(id: string, n = 1): Why | null {
    const have = this.u.items.get(id) ?? 0;
    if (have >= n) return null;
    return this.guard(`item:${id}`, `item ${id}`, () => {
      const sources = this.m.itemSources.get(id) ?? [];
      if (!sources.length) return { steps: [`nothing gives the player ${id}`], cycle: false };
      if (have > 0) return { steps: [`only ${have} of the ${n} ${id} needed can be obtained`], cycle: false };
      const w = this.pick(sources.map((s) => this.source(s)));
      if (!w) return { steps: [`${id} is never obtained in any order of play`], cycle: false };
      return this.chain(`${id} comes from ${describeSource(sources[0]!)}${sources.length > 1 ? " (or elsewhere)" : ""}`, w);
    });
  }

  private source(s: Source): Why | null {
    switch (s.type) {
      case "start": return null;
      case "treasure":
        return this.region(s.region) ?? ((this.u.pos.get(s.region) ?? 0) < s.pos ? this.block(s.region) : null);
      case "object": return this.object(s.object);
      case "enemy_drop": return this.enemy(s.enemy);
      case "boss_drop": return this.boss(s.boss);
      case "shop": return this.npc(s.npc);
      case "action": return this.home(s.home);
      case "item": return this.item(s.item, 1);
      case "behavior": return null;
      case "scatter": return this.pick(s.regions.map((r) => this.region(r)));
      case "recipe": return this.recipe(s.recipe);
      case "block": return this.mine(s.block);
      case "reward": return this.quest(s.quest);
    }
  }

  home(h: ActionHome | { type: "object"; object: string } | { type: "behavior" } | { type: "next"; quest: string } | { type: "auto" } | { type: "mission"; quest: string }): Why | null {
    switch (h.type) {
      case "rule": return this.rule(h.rule);
      case "dialogue": {
        const owners = this.m.spec.npcs.filter((n) => n.dialogue === h.dialogue).map((n) => n.id);
        const viaAction = this.m.spec.rules.some((r) => r.do.some((a) => a.do === "start_dialogue" && a.ref === h.dialogue));
        if (!owners.length && !viaAction) return { steps: [`dialogue ${h.dialogue} is never opened`], cycle: false };
        const w = owners.length ? this.pick(owners.map((o) => this.npc(o))) : null;
        return w ?? { steps: [`node ${h.node} of dialogue ${h.dialogue} is never reached (its start or choice conditions never hold)`], cycle: false };
      }
      case "quest": {
        const q = this.m.ix.quests.get(h.quest);
        if (!q) return null;
        const at = this.u.quests.get(h.quest);
        const need = h.stage === undefined ? q.stages.length : h.begin ? h.stage : h.stage + 1;
        if (at !== undefined && at >= need) return null;
        return this.quest(h.quest);
      }
      case "mission": return this.mission(h.quest);
      case "object": return this.object(h.object);
      case "next": return this.quest(h.quest);
      case "auto": case "behavior": return null;
    }
  }

  rule(i: number): Why | null {
    if (this.u.rules.has(i)) return null;
    const r = this.m.rules[i]!;
    return this.guard(`rule:${i}`, `rule ${r.id}`, () => {
      const head = `rule ${r.id} must fire (on ${r.on}${r.ref ? ` ${r.ref}` : ""})`;
      switch (r.on) {
        case "enter_region": return this.chain(head, this.region(r.ref));
        case "boss_defeated": case "boss_phase": return this.chain(head, this.boss(r.ref));
        case "quest_done": case "quest_stage": case "quest_started": return this.chain(head, this.quest(r.ref));
        case "item_collected": return this.chain(head, this.item(r.ref, 1));
        case "flag_set": return this.chain(head, this.flag(r.ref));
        case "interact": return this.chain(head, this.object(r.ref));
        default: return { steps: [`${head}, but its trigger or conditions never hold`], cycle: false };
      }
    });
  }

  ability(a: string): Why | null {
    if (this.u.abilities.has(a)) return null;
    return this.guard(`ability:${a}`, `ability ${a}`, () => {
      const sources = this.m.abilitySources.get(a) ?? [];
      if (!sources.length) return { steps: [`nothing grants ability ${a} (no ability item or grant_ability action)`], cycle: false };
      const w = this.pick(sources.map((s) => this.source(s)));
      return w ? this.chain(`${a} comes from ${describeSource(sources[0]!)}`, w) : null;
    });
  }

  flag(f: string): Why | null {
    if (this.u.flags.has(f)) return null;
    return this.guard(`flag:${f}`, `flag ${f}`, () => {
      const sources = this.m.flagSources.get(f) ?? [];
      if (!sources.length) return { steps: [`nothing sets flag ${f}`], cycle: false };
      const w = this.pick(sources.map((s) => this.home(s.home)));
      return w ? this.chain(`flag ${f} is set at ${sources[0]!.path}`, w) : { steps: [`flag ${f} is never set in any order of play`], cycle: false };
    });
  }

  quest(id: string): Why | null {
    const q = this.m.ix.quests.get(id);
    if (!q) return { steps: [`quest ${id} does not exist`], cycle: false };
    const at = this.u.quests.get(id);
    if (at === q.stages.length) return null;
    return this.guard(`quest:${id}`, `quest ${id}`, () => {
      if (at === undefined) {
        const starters = this.m.questStarters.get(id) ?? [];
        if (!starters.length) return { steps: [`nothing starts quest ${id}`], cycle: false };
        const w = this.pick(starters.map((s) => this.home(s.home)));
        return this.chain(`quest ${id} never starts`, w);
      }
      return this.objective(id, at);
    });
  }

  objective(qid: string, k: number): Why | null {
    const q = this.m.ix.quests.get(qid)!;
    const o = q.stages[k]!.objective;
    const head = `stage ${k + 1} of ${qid} (${o.type}${o.ref ? ` ${o.ref}` : ""}${o.to ? ` to ${o.to}` : ""}) is never completed`;
    let w: Why | null = null;
    switch (o.type) {
      case "reach": {
        const l = this.m.landmarkAt.get(o.ref);
        w = this.m.ix.regions.has(o.ref) ? this.region(o.ref) : l ? this.region(l.region) ?? this.block(l.region) : null;
        break;
      }
      case "defeat": w = this.m.ix.bosses.has(o.ref) ? this.boss(o.ref) : this.enemy(o.ref); break;
      case "collect": w = this.item(o.ref, o.n); break;
      case "talk": w = this.npc(o.ref); break;
      case "deliver": w = this.item(o.ref, o.n) ?? (this.m.ix.npcs.has(o.to) ? this.npc(o.to) : this.object(o.to)); break;
      case "activate": {
        const targets = this.m.spec.objects.filter((x) => objectiveTargets(o, x.id)).map((x) => x.id);
        w = targets.length ? this.pick(targets.map((t) => this.object(t))) : { steps: [`no object matches ${o.ref}`], cycle: false };
        break;
      }
      case "choice": w = this.flag(o.ref); break;
      case "clear": w = this.region(o.ref); break;
      case "defend": w = this.object(o.ref); break;
      default: w = this.openObjective(o); break;
    }
    return this.chain(head, w ?? { steps: [`its target is reachable, but not while this stage is active (an earlier step uses up or locks what it needs)`], cycle: false });
  }

  boss(id: string): Why | null {
    if (this.u.bosses.has(id)) return null;
    return this.guard(`boss:${id}`, `boss ${id}`, () => {
      const at = this.m.bossAt.get(id);
      if (!at) return { steps: [`boss ${id} is placed in no region`], cycle: false };
      const r = this.region(at.region);
      if (r) return this.chain(`boss ${id} is fought in ${at.region}`, r);
      if ((this.u.pos.get(at.region) ?? 0) < at.pos) return this.chain(`boss ${id}'s arena in ${at.region} is past a blocker`, this.block(at.region));
      return { steps: [`boss ${id} cannot be damaged: the player has no damaging weapon`], cycle: false };
    });
  }

  enemy(id: string): Why | null {
    if (this.u.enemies.has(id)) return null;
    const homes = this.m.spec.regions.filter((r) => r.enemies.some((e) => e.enemy === id)).map((r) => r.id);
    if (!homes.length) return { steps: [`enemy ${id} appears in no region's enemy mix and is not spawned`], cycle: false };
    return this.pick(homes.map((h) => this.region(h))) ?? { steps: [`enemy ${id} cannot be damaged: the player has no damaging weapon`], cycle: false };
  }

  npc(id: string): Why | null {
    const p = this.m.npcs.find((n) => n.value.id === id);
    if (!p) return { steps: [`NPC ${id} does not exist`], cycle: false };
    const r = this.region(p.region);
    if (r) return this.chain(`${id} is in ${p.region}`, r);
    if ((this.u.pos.get(p.region) ?? 0) < p.pos) return this.chain(`${id} stands past a blocker in ${p.region}`, this.block(p.region));
    return null;
  }

  object(id: string): Why | null {
    const p = this.m.objects.find((o) => o.value.id === id);
    if (!p) return { steps: [`object ${id} does not exist`], cycle: false };
    const r = this.region(p.region);
    if (r) return this.chain(`${id} is in ${p.region}`, r);
    if ((this.u.pos.get(p.region) ?? 0) < p.pos) return this.chain(`${id} is past a blocker in ${p.region}`, this.block(p.region));
    const g = this.m.objectGate.get(id);
    if (g && !this.u.opened.has(g)) {
      const w = this.gate(g);
      if (w) return w;
    }
    if (p.value.hidden && this.m.revealable.has(id)) return { steps: [`${id} is hidden and the reveal never happens`], cycle: false };
    return null;
  }

  win(): Why | null {
    const w = this.m.spec.win;
    switch (w.kind) {
      case "quest": return this.quest(w.ref);
      case "boss": return this.boss(w.ref);
      case "flag": return this.flag(w.ref);
      case "survive": return null;
    }
  }
}

export function describeSource(s: Source): string {
  switch (s.type) {
    case "start": return "the start inventory";
    case "treasure": return `the treasure beat at ${s.path} (${s.region})`;
    case "object": return `object ${s.object}`;
    case "enemy_drop": return `drops of enemy ${s.enemy}`;
    case "boss_drop": return `boss ${s.boss}'s drop`;
    case "shop": return `${s.npc}'s shop`;
    case "action": return `the action at ${s.path}`;
    case "item": return `item ${s.item}`;
    case "behavior": return `a behaviour at ${s.path}`;
    case "scatter": return `the generator's scatter in ${s.regions.join(", ")}`;
    case "recipe": return `recipe ${s.recipe}`;
    case "block": return `mining ${s.block}`;
    case "reward": return `mission ${s.quest}'s reward`;
  }
}

export const formatWhy = (w: Why): string => w.steps.join(" ← ");
