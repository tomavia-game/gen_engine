/**
 * Explains why something the search never reached is out of reach, as a
 * chain of requirements ("summit ← boss gate on frozen_stair → summit ←
 * boss rime_warden is fought in summit"). A chain that comes back to a
 * requirement already on the stack is a circular dependency.
 */
import type { Model, Source, ActionHome } from "./model";
import type { Union } from "./search";
import { objectiveTargets } from "./search";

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
        // Open-world gate kinds: V1 (docs/OPENWORLD.md) explains them.
        default: return { steps: [`${label} ${gate.kind} ${gate.ref}, which the solver does not model yet`], cycle: false };
      }
    });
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
    }
  }

  home(h: ActionHome | { type: "object"; object: string } | { type: "behavior" } | { type: "next"; quest: string } | { type: "auto" }): Why | null {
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
        const need = h.stage === undefined ? q.stages.length : h.stage + 1;
        if (at !== undefined && at >= need) return null;
        return this.quest(h.quest);
      }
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
      default: break;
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
  }
}

export const formatWhy = (w: Why): string => w.steps.join(" ← ");
