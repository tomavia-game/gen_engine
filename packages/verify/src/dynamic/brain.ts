/**
 * Goal direction: turns the live quest state into the next concrete task, and
 * a task whose target is locked into the task that unlocks it (keys, ability
 * items, switches, bosses), recursively. The static solver's winning path
 * supplies the decisions a quest state cannot: which dialogue choices to take.
 */
import { Flag, SIM_PICKUP_GATE, type Action, type Cond, type GameSpec, type Objective, type SimState } from "@gen/spec";
import { buildModel, type Model } from "../solver/model";
import type { GateRef, Placement, WorldKnowledge } from "./knowledge";
import type { Task } from "./types";

export interface PlanHints {
  /** Flags set somewhere along the static solver's winning path. */
  flags: Set<string>;
  /** Event labels of the winning path, in order (for reports). */
  steps: string[];
}

/** What the bot body can tell the brain about the live game. */
export interface BrainHost {
  readonly state: SimState;
  readonly know: WorldKnowledge;
  readonly bossesDown: Set<string>;
  /** Spawn uids (area:uid) the bot has seen used up: opened chests, taken pickups, used altars. */
  readonly consumed: Set<string>;
  /** Gates the navigator found standing between the player and a task target, by task key. */
  readonly blockers: Map<string, GateRef[]>;
  /** Tasks that failed recently (by key) and should be avoided for a while. */
  readonly failed: Map<string, number>;
  readonly tick: number;
}

const MAX_DEPTH = 7;

export const taskKey = (t: Task): string => {
  switch (t.kind) {
    case "stuck": return `stuck:${t.why}`;
    case "talk": return `talk:${t.area}:${t.npc}`;
    case "use": return `use:${t.area}:${t.ref}`;
    case "boss": return `boss:${t.area}:${t.ref}`;
    case "hunt": return `hunt:${t.area}:${t.refs.join(",")}`;
    case "buy": return `buy:${t.npc}:${t.item}`;
    case "push": return `push:${t.area}:${t.plate.x},${t.plate.y}`;
    default: return `${t.kind}:${t.area}:${Math.round(t.x)},${Math.round(t.y)}`;
  }
};

export class Brain {
  readonly model: Model;
  /** Item the bot is currently trying to buy, for the shop mode. */
  wantBuy = "";
  /** The shop good the last plan (next()) went to a shop for, earning its price first or buying it (the wallet's `want` marks). */
  shopNeed: { item: string; npc: string; price: number } | null = null;
  private visiting = new Set<string>();

  constructor(readonly spec: GameSpec, readonly host: BrainHost, readonly hints: PlanHints) {
    this.model = buildModel(spec);
  }

  /* --------------------------------------------------------------- queries */

  private get st(): SimState {
    return this.host.state;
  }
  private has(item: string, n = 1): boolean {
    return (this.st.player.inventory[item] ?? 0) >= n;
  }
  private hasAbility(a: string): boolean {
    return this.st.player.abilities.includes(a);
  }

  gateOpen(g: GateRef | undefined): boolean {
    if (!g) return true;
    switch (g.kind) {
      case "key": return this.has(g.ref);
      case "items": return this.has(g.ref, Math.max(1, g.n));
      case "ability": return this.hasAbility(g.ref);
      case "flag": return !!this.st.flags[g.ref];
      case "boss": return this.host.bossesDown.has(g.ref);
      case "quest": return this.st.quests.find((q) => q.id === g.ref)?.state === "done";
      case "clear": return true;
      default: return true;
    }
  }

  /** The objective the bot works toward: the first active main quest stage, else the win condition. */
  objective(): { o: Objective; label: string } | null {
    const main = this.st.quests.find((q) => q.main && q.state === "active");
    const q = main ?? null;
    if (q) {
      const def = this.spec.quests.find((x) => x.id === q.id)!;
      const st = def.stages[q.stage];
      if (st) return { o: st.objective, label: `${q.id} stage ${q.stage + 1}: ${st.text}` };
    }
    const w = this.spec.win;
    if (w.kind === "boss") return { o: { type: "defeat", ref: w.ref, to: "", n: 1 }, label: `win: defeat ${w.ref}` };
    if (w.kind === "flag") return { o: { type: "choice", ref: w.ref, to: "", n: 1 }, label: `win: flag ${w.ref}` };
    if (w.kind === "survive") return { o: { type: "survive", ref: "", to: "", n: w.n }, label: `win: survive ${w.n}s` };
    if (w.kind === "quest") {
      // A quest win whose quest is not active yet: start it via whatever starts it.
      const qs = this.st.quests.find((x) => x.id === w.ref);
      if (qs && qs.state === "inactive") {
        const starter = (this.model.questStarters.get(w.ref) ?? []).find((s) => s.home.type === "dialogue");
        if (starter && starter.home.type === "dialogue") {
          const d = starter.home.dialogue;
          const npc = this.model.ix.dialogueOwners.get(d)?.[0];
          if (npc) return { o: { type: "talk", ref: npc, to: "", n: 1 }, label: `start quest ${w.ref}` };
        }
      }
    }
    return null;
  }

  /* ----------------------------------------------------------------- tasks */

  next(): { task: Task; label: string } {
    const obj = this.objective();
    if (!obj) return { task: { kind: "stuck", why: "no objective", note: "No active main quest stage and no actionable win condition." }, label: "none" };
    this.visiting.clear();
    this.shopNeed = null;
    const t = this.forObjective(obj.o, 0);
    return { task: t, label: obj.label };
  }

  private forObjective(o: Objective, depth: number): Task {
    const k = this.model.ix;
    switch (o.type) {
      case "reach": {
        const area = this.host.know.areaOfRegion(o.ref);
        if (area) return this.reachArea(area, `reach ${o.ref}`, depth);
        const lm = this.host.know.anchor(o.ref)[0];
        if (lm) return this.ensure({ kind: "go", area: lm.area, x: lm.x, y: lm.y, r: 2, why: `reach landmark ${o.ref}` }, depth);
        return stuck(`reach ${o.ref}`, `Nothing in the built world is region or landmark ${o.ref}.`);
      }
      case "talk": return this.talkTo(o.ref, `talk to ${o.ref}`, depth);
      case "deliver": {
        if (!this.has(o.ref)) return this.acquire(o.ref, 1, depth, `deliver ${o.ref} to ${o.to}`);
        if (k.npcs.has(o.to)) return this.talkTo(o.to, `deliver ${o.ref} to ${o.to}`, depth);
        return this.useObject(o.to, `deliver ${o.ref} to ${o.to}`, depth);
      }
      case "collect": return this.acquire(o.ref, o.n, depth, `collect ${o.n} ${o.ref}`);
      case "defeat": {
        if (k.bosses.has(o.ref)) return this.fightBoss(o.ref, depth);
        return this.hunt([o.ref], `defeat ${o.n} ${o.ref}`, depth);
      }
      case "activate": return this.useObject(o.ref, `activate ${o.ref}`, depth);
      case "choice": return this.setFlag(o.ref, depth, `choose ${o.ref}`);
      case "clear": {
        const area = this.host.know.areaOfRegion(o.ref);
        if (!area) return stuck(`clear ${o.ref}`, `Region ${o.ref} has no area.`);
        const foes = this.model.ix.regions.get(o.ref)?.enemies.map((e) => e.enemy) ?? [];
        return this.hunt(foes, `clear ${o.ref}`, depth, area);
      }
      case "survive": {
        const here = this.st.areaId;
        const w = this.host.know.anchor("waves").find((a) => a.area === here) ?? this.host.know.anchor("waves")[0];
        if (w) return this.ensure({ kind: "hold", area: w.area, x: w.x, y: w.y, why: "survive the waves" }, depth);
        const p = this.playerPos();
        return { kind: "hold", area: here, x: p.x, y: p.y, why: `survive ${o.n}s` };
      }
      case "defend": {
        const pl = this.host.know.placements(o.ref)[0];
        if (!pl) return stuck(`defend ${o.ref}`, `Object ${o.ref} has no spawn in the built world.`);
        return this.ensure({ kind: "hold", area: pl.area, x: pl.spawn.x, y: pl.spawn.y, why: `defend ${o.ref}` }, depth);
      }
      default:
        return stuck(`objective ${o.type}`, `The bot has no plan for objective type ${o.type}.`);
    }
  }

  private playerPos(): { x: number; y: number } {
    const p = this.st.entities.find((e) => e.id === this.st.player.entity);
    return p ? { x: p.x, y: p.y } : { x: 0, y: 0 };
  }

  private reachArea(area: string, why: string, depth: number): Task {
    const a = this.host.know.area(area);
    const here = this.host.know.regionOf(this.st.areaId);
    const at = a.anchors[`from:${here}`] ?? a.anchors.start ?? Object.values(a.anchors)[0] ?? { x: a.w / 2, y: a.h / 2 };
    return this.ensure({ kind: "go", area, x: at.x, y: at.y, r: 1e9, why }, depth);
  }

  talkTo(npc: string, why: string, depth: number): Task {
    const pl = this.nearest(this.host.know.placements(npc, "npc"));
    if (!pl) return stuck(why, `NPC ${npc} has no spawn in any area of the built world, so the bot cannot reach them.`);
    return this.ensure({ kind: "talk", area: pl.area, npc, x: pl.spawn.x, y: pl.spawn.y, why }, depth);
  }

  private useObject(ref: string, why: string, depth: number): Task {
    const all = this.host.know.placements(ref, "object");
    const prefixed = all.length ? all : [...this.host.know.byRef.values()].flat().filter((p) => p.spawn.kind === "object" && p.spawn.ref.startsWith(ref));
    const fresh = prefixed.filter((p) => !this.host.consumed.has(`${p.area}:${p.spawn.uid}`));
    const pl = this.nearest(fresh.length ? fresh : prefixed);
    if (!pl) return stuck(why, `Object ${ref} has no spawn in the built world.`);
    const gate = this.host.know.gateOf(pl.spawn);
    if (gate && !this.gateOpen(gate)) return this.forGate(gate, depth + 1, why);
    return this.ensure({ kind: "use", area: pl.area, ref: pl.spawn.ref, x: pl.spawn.x, y: pl.spawn.y, why }, depth);
  }

  private fightBoss(ref: string, depth: number): Task {
    const pl = this.nearest(this.host.know.placements(ref, "boss"));
    if (!pl) return stuck(`defeat ${ref}`, `Boss ${ref} has no spawn in the built world.`);
    return this.ensure({ kind: "boss", area: pl.area, ref, x: pl.spawn.x, y: pl.spawn.y, why: `defeat ${ref}` }, depth);
  }

  private hunt(refs: string[], why: string, depth: number, area?: string): Task {
    const here = this.st.areaId;
    const live = this.st.entities.some((e) => e.kind === "enemy" && refs.includes(e.ref) && e.hp > 0);
    if (live || area === here) return this.ensure({ kind: "hunt", area: here, refs, x: 0, y: 0, why }, depth);
    const pls = refs.flatMap((r) => this.host.know.placements(r, "enemy")).filter((p) => !area || p.area === area);
    const pl = this.nearest(pls);
    if (!pl) return { kind: "hunt", area: area ?? here, refs, x: 0, y: 0, why };
    return this.ensure({ kind: "hunt", area: pl.area, refs, x: pl.spawn.x, y: pl.spawn.y, why }, depth);
  }

  private setFlag(flag: string, depth: number, why: string): Task {
    if (depth > MAX_DEPTH) return stuck(why, `Requirement chain too deep at flag ${flag}.`);
    // Objects that set it: switches, plates, torches.
    for (const p of [...this.host.know.byRef.values()].flat()) {
      if (p.spawn.kind !== "object") continue;
      const def = this.spec.objects.find((o) => o.id === p.spawn.ref);
      const f = p.spawn.props?.flag ?? def?.flag;
      if (f !== flag) continue;
      const type = this.host.know.typeOf(p.spawn);
      if (type === "pressure_plate") {
        // The block for THIS plate: the nearest one. A place with two block-and-plate puzzles (round B's hotel,
        // #170) has two blocks, and the first in the list belongs to the other room, which no push can bring here.
        const block = this.host.know.world.areas[p.area]!.spawns
          .filter((s) => this.host.know.typeOf(s) === "push_block")
          .sort((a, b) => Math.hypot(a.x - p.spawn.x, a.y - p.spawn.y) - Math.hypot(b.x - p.spawn.x, b.y - p.spawn.y))[0];
        if (block) return this.ensure({ kind: "push", area: p.area, plate: { x: p.spawn.x, y: p.spawn.y }, block: { x: block.x, y: block.y }, why }, depth);
        return this.ensure({ kind: "hold", area: p.area, x: p.spawn.x, y: p.spawn.y, why }, depth);
      }
      return this.ensure({ kind: "use", area: p.area, ref: p.spawn.ref, x: p.spawn.x, y: p.spawn.y, why }, depth);
    }
    for (const s of this.model.flagSources.get(flag) ?? []) {
      const h = s.home;
      if (h.type === "dialogue") {
        // The conversation must open on a start that leads there and offer the option that does it: meet what
        // those ask first (a flag another talk sets, an item to fetch), as the solver's own plan does.
        const need = dialogueNeed(this.spec, h.dialogue, h.node, h.choice, (c) => this.condHolds(c));
        const pre = need ? this.meet(need, depth + 1, why) : null;
        if (pre) return pre;
        const npc = this.model.ix.dialogueOwners.get(h.dialogue)?.[0];
        if (npc) return this.talkTo(npc, why, depth + 1);
      }
      if (h.type === "quest") {
        const q = this.st.quests.find((x) => x.id === h.quest);
        if (q && q.state === "active") {
          const st = this.spec.quests.find((x) => x.id === h.quest)!.stages[q.stage];
          if (st) return this.forObjective(st.objective, depth + 1);
        }
      }
    }
    return stuck(why, `Nothing the bot can reach sets flag ${flag}.`);
  }

  /** Make hidden object `id` appear: talk through the conversation whose node or option reveals it. */
  private reveal(id: string, depth: number, why: string): Task | null {
    for (const d of this.spec.dialogues) {
      for (const n of d.nodes) {
        const at = n.do.some((a) => a.do === "reveal" && a.ref === id) ? -1 : n.choices.findIndex((c) => c.do.some((a) => a.do === "reveal" && a.ref === id));
        if (at === -1 && !n.do.some((a) => a.do === "reveal" && a.ref === id)) continue;
        const need = dialogueNeed(this.spec, d.id, n.id, at >= 0 ? at : undefined, (c) => this.condHolds(c));
        const pre = need ? this.meet(need, depth + 1, why) : null;
        if (pre) return pre;
        const npc = this.model.ix.dialogueOwners.get(d.id)?.[0];
        if (npc) return this.talkTo(npc, why, depth + 1);
      }
    }
    return null;
  }

  private condHolds(c: Cond): boolean {
    switch (c.test) {
      case "flag": return c.op === "not" ? !this.st.flags[c.ref] : !!this.st.flags[c.ref];
      case "has_item": {
        const have = this.st.player.inventory[c.ref] ?? 0;
        switch (c.op) { case "lt": return have < c.n; case "le": return have <= c.n; case "gt": return have > c.n; case "eq": return have === c.n; case "ne": return have !== c.n; default: return have >= c.n; }
      }
      default: return true;
    }
  }

  /** A task that makes an unmet dialogue condition hold, when the bot knows how (a flag to set, an item to fetch). */
  private meet(c: Cond, depth: number, why: string): Task | null {
    if (c.test === "flag" && c.op !== "not") return this.setFlag(c.ref, depth, why);
    if (c.test === "has_item" && ["ge", "gt", "eq"].includes(c.op)) return this.acquire(c.ref, Math.max(1, c.op === "gt" ? c.n + 1 : c.n), depth, why);
    return null;
  }

  /** Get `n` of an item: chests and pickups first, then dialogue, shops, bosses and drops. */
  acquire(item: string, n: number, depth: number, why: string): Task {
    if (depth > MAX_DEPTH) return stuck(why, `Requirement chain too deep at item ${item}.`);
    const key = `item:${item}`;
    if (this.visiting.has(key)) return stuck(why, `Circular requirement through item ${item}.`);
    this.visiting.add(key);
    try {
      const know = this.host.know;
      const spots: Placement[] = [];
      for (const p of know.chestsWith.get(item) ?? []) if (!this.host.consumed.has(`${p.area}:${p.spawn.uid}`)) spots.push(p);
      for (const p of know.placements(item, "pickup")) if (!this.host.consumed.has(`${p.area}:${p.spawn.uid}`)) spots.push(p);
      // Spots whose task failed recently are tried last.
      const shut = (p: Placement) => (this.spec.meta.sim ?? 1) >= SIM_PICKUP_GATE && know.typeOf(p.spawn) === "pickup" && !this.gateOpen(know.gateOf(p.spawn));
      const free = spots.filter((p) => !shut(p));
      if (free.length) spots.splice(0, spots.length, ...free);
      const ok = spots.filter((p) => !this.recentlyFailed(spotTaskKey(p)));
      const pl = this.nearest(ok.length ? ok : spots);
      if (pl) {
        const type = know.typeOf(pl.spawn);
        if (shut(pl)) return this.forGate(know.gateOf(pl.spawn)!, depth + 1, `${why}: pick up ${item}`);
        if (pl.spawn.kind === "pickup" || type === "pickup") return this.ensure({ kind: "go", area: pl.area, x: pl.spawn.x, y: pl.spawn.y, r: 0.4, why: `${why}: pick up ${item}` }, depth);
        const gate = know.gateOf(pl.spawn);
        if (gate && !this.gateOpen(gate)) return this.forGate(gate, depth + 1, `${why}: open the chest with ${item}`);
        return this.ensure({ kind: "use", area: pl.area, ref: pl.spawn.ref, x: pl.spawn.x, y: pl.spawn.y, why: `${why}: open the chest with ${item}` }, depth);
      }
      // A hidden pickup (a clue a conversation reveals): once it shows, walk to it; before, earn its reveal.
      for (const [area, a] of Object.entries(know.world.areas)) {
        for (const sp of a.spawns) {
          // Not checked against `consumed`: a spot still hidden looks used up to the body, which saw nothing there.
          if (sp.kind !== "object" || sp.props?.item !== item || !sp.props?.hidden) continue;
          const shown = this.st.areaId === area && this.st.entities.some((e) => e.kind === "pickup" && e.ref === item && Math.abs(e.x - sp.x) < 1 && Math.abs(e.y - sp.y) < 1);
          if (shown) return this.ensure({ kind: "go", area, x: sp.x, y: sp.y, r: 0.4, why: `${why}: pick up ${item}` }, depth);
          const task = this.reveal(sp.ref, depth + 1, `${why}: reveal ${item}`);
          if (task) return task;
        }
      }
      for (const s of this.model.itemSources.get(item) ?? []) {
        if (s.type === "action" && s.home.type === "dialogue") {
          const npc = this.model.ix.dialogueOwners.get(s.home.dialogue)?.[0];
          if (npc && !this.recentlyFailed(`talk-for:${npc}:${item}`)) return this.talkTo(npc, `${why}: ask ${npc}`, depth + 1);
        }
        if (s.type === "shop") {
          const price = s.price;
          const cur = this.spec.progression.currency;
          this.shopNeed ??= { item, npc: s.npc, price };
          if (cur && !this.has(cur, price)) return this.acquire(cur, price, depth + 1, `${why}: earn ${price} ${cur}`);
          this.wantBuy = item;
          const pl2 = this.nearest(know.placements(s.npc, "npc"));
          if (pl2) return this.ensure({ kind: "buy", area: pl2.area, npc: s.npc, item, x: pl2.spawn.x, y: pl2.spawn.y, why: `${why}: buy from ${s.npc}` }, depth);
        }
        if (s.type === "boss_drop" && !this.host.bossesDown.has(s.boss)) return this.fightBoss(s.boss, depth + 1);
        if (s.type === "enemy_drop") return this.hunt([s.enemy], `${why}: farm ${s.enemy}`, depth + 1);
        if (s.type === "action" && s.home.type === "quest") {
          const q = this.st.quests.find((x) => x.id === (s.home as { quest: string }).quest);
          if (q?.state === "active") {
            const st = this.spec.quests.find((x) => x.id === q.id)!.stages[q.stage];
            if (st) return this.forObjective(st.objective, depth + 1);
          }
        }
      }
      return stuck(why, `No reachable source of ${item}: no chest or pickup holds it, and no dialogue, shop or drop the bot can use gives it.`);
    } finally {
      this.visiting.delete(key);
    }
  }

  /** The task that satisfies a gate. */
  forGate(g: GateRef, depth: number, why: string): Task {
    if (depth > MAX_DEPTH) return stuck(why, `Requirement chain too deep at ${g.kind} gate ${g.ref}.`);
    switch (g.kind) {
      case "key": return this.acquire(g.ref, 1, depth, `${why}: needs key ${g.ref}`);
      case "items": return this.acquire(g.ref, Math.max(1, g.n), depth, `${why}: needs ${g.n} ${g.ref}`);
      case "ability": {
        const item = this.spec.items.find((i) => i.kind === "ability" && i.ref === g.ref);
        if (item) return this.acquire(item.id, 1, depth, `${why}: needs ability ${g.ref}`);
        for (const s of this.model.abilitySources.get(g.ref) ?? []) {
          if (s.type === "action" && s.home.type === "dialogue") {
            const npc = this.model.ix.dialogueOwners.get(s.home.dialogue)?.[0];
            if (npc) return this.talkTo(npc, `${why}: learn ${g.ref}`, depth + 1);
          }
        }
        return stuck(why, `Nothing grants ability ${g.ref}.`);
      }
      case "flag": return this.setFlag(g.ref, depth, `${why}: needs flag ${g.ref}`);
      case "boss": return this.fightBoss(g.ref, depth + 1);
      case "quest": {
        const q = this.st.quests.find((x) => x.id === g.ref);
        const def = this.spec.quests.find((x) => x.id === g.ref);
        if (q && def && q.state === "active") return this.forObjective(def.stages[q.stage]!.objective, depth + 1);
        return stuck(why, `Quest ${g.ref} is not active.`);
      }
      default: return stuck(why, `Gate ${g.kind} ${g.ref} cannot be opened by the bot.`);
    }
  }

  /** A task is usable only if its area is reachable through open exits; otherwise unlock the way first. */
  ensure(t: Task, depth: number): Task {
    if (t.kind === "stuck") return t;
    const key = taskKey(t);
    if (this.visiting.has(key)) return stuck(t.why, `Circular requirement while trying to ${t.why}.`);
    // Gates the navigator reported inside the area.
    const blocks = this.host.blockers.get(key);
    if (blocks) {
      const need = blocks.find((g) => !this.gateOpen(g));
      if (need) {
        this.visiting.add(key);
        try {
          const sub = this.forGate(need, depth + 1, t.why);
          // A requirement that leads back here is a navigation misreading: try the task itself.
          if (sub.kind !== "stuck" || !/Circular/.test(sub.note)) return sub;
          // Or a door that needs the very thing being fetched: another way shut by something
          // else (a dark passage the lantern opens) is the way, as the guide says (guide/plan.ts go).
          const alt = this.host.know.route(this.st.areaId, t.area);
          const other = alt?.find((e) => e.gate && !this.gateOpen(e.gate) && !(e.gate.kind === need.kind && e.gate.ref === need.ref));
          if (other?.gate) {
            const via = this.forGate({ kind: other.gate.kind, ref: other.gate.ref, n: other.gate.n }, depth + 1, `${t.why}: open the way to ${t.area}`);
            if (via.kind !== "stuck") return via;
          }
        } finally {
          this.visiting.delete(key);
        }
      }
    }
    const here = this.st.areaId;
    if (t.area === here) return t;
    const know = this.host.know;
    const open = know.route(here, t.area, (e) => !e.gate || this.gateOpen(e.gate));
    if (open) return t;
    const any = know.route(here, t.area);
    if (!any) return stuck(t.why, `No chain of exits leads from ${here} to ${t.area} in the built world.`);
    const blocked = any.find((e) => e.gate && !this.gateOpen(e.gate));
    if (!blocked?.gate) return t;
    this.visiting.add(key);
    try {
      return this.forGate({ kind: blocked.gate.kind, ref: blocked.gate.ref, n: blocked.gate.n }, depth + 1, `${t.why}: open the way to ${t.area}`);
    } finally {
      this.visiting.delete(key);
    }
  }

  private recentlyFailed(key: string): boolean {
    const t = this.host.failed.get(key);
    return t !== undefined && this.host.tick - t < 60 * 60;
  }

  /** The placement closest to the player: same area first, then by exits. */
  private nearest(list: Placement[]): Placement | undefined {
    if (list.length <= 1) return list[0];
    const here = this.st.areaId;
    const p = this.playerPos();
    let best: Placement | undefined;
    let bd = Infinity;
    for (const pl of list) {
      const hops = pl.area === here ? 0 : this.host.know.route(here, pl.area)?.length ?? 99;
      const d = hops * 1000 + (pl.area === here ? Math.hypot(pl.spawn.x - p.x, pl.spawn.y - p.y) : 0);
      if (d < bd) {
        bd = d;
        best = pl;
      }
    }
    return best;
  }

  /* -------------------------------------------------------------- dialogue */

  /** Pick a dialogue choice: prefer ones that set flags the winning path sets, avoid ones that set others. */
  /** How often each choice of a node has been given, per conversation node ("dialogue:node"). */
  private readonly given = new Map<string, number[]>();

  choose(dialogueId: string, choices: { text: string; enabled: boolean }[]): number {
    const dlg = this.spec.dialogues.find((d) => d.id === dialogueId);
    const node = dlg?.nodes.find((n) => n.choices.length === choices.length && n.choices.every((c, i) => c.text === choices[i]!.text));
    let best = choices.findIndex((c) => c.enabled);
    if (!dlg || !node) return Math.max(0, best);
    let bs = -Infinity;
    const scores: number[] = [];
    node.choices.forEach((c, i) => {
      if (!choices[i]?.enabled) return;
      const acts = [...c.do, ...this.followActions(dlg.id, c.next, 6)];
      let s = 0;
      for (const a of acts) s += this.actionScore(a);
      if (s > bs) {
        bs = s;
        best = i;
      }
      scores[i] = s;
    });
    // A conversation that leads back to its own list of questions (#170: "Ask Ada" > "Talk to Ada and Bo" > "Ask
    // Ada" ...) held the bot until the playtest gave up: the first of several equal choices was taken every time.
    // Once the same answer has been given twice at a node, the bot takes the equal choice it has given least,
    // the one that ends the conversation first among those. The first two visits are as they always were.
    const key = `${dlg.id}:${node.id}`;
    const given = this.given.get(key) ?? [];
    this.given.set(key, given);
    if (best >= 0 && (given[best] ?? 0) >= 2) {
      const ties = node.choices.map((c, i) => ({ c, i })).filter(({ i }) => choices[i]?.enabled && scores[i] === bs);
      ties.sort((a, b) => (given[a.i] ?? 0) - (given[b.i] ?? 0) || Number(b.c.next === "end") - Number(a.c.next === "end") || a.i - b.i);
      if (ties.length) best = ties[0]!.i;
    }
    if (best >= 0) given[best] = (given[best] ?? 0) + 1;
    return Math.max(0, best);
  }

  private followActions(dialogueId: string, nodeId: string, depth: number): Action[] {
    const dlg = this.spec.dialogues.find((d) => d.id === dialogueId);
    const out: Action[] = [];
    let id = nodeId;
    for (let i = 0; i < depth && id && id !== "end"; i++) {
      const n = dlg?.nodes.find((x) => x.id === id);
      if (!n) break;
      out.push(...n.do);
      if (n.choices.length) break;
      id = n.next;
    }
    return out;
  }

  private actionScore(a: Action): number {
    switch (a.do) {
      case "set_flag": return this.hints.flags.has(a.ref) ? 3 : -2;
      case "give_item": case "grant_ability": case "grant_upgrade": case "start_quest": case "heal": return 1;
      case "lose": case "hurt": return -5;
      default: return 0;
    }
  }

  /** Is this entity (live) the target of a use/talk task? */
  static isInteractable(flags: number): boolean {
    return (flags & Flag.Interactable) !== 0;
  }
}

function stuck(why: string, note: string): Task {
  return { kind: "stuck", why, note };
}

export const spotTaskKey = (p: Placement): string => (p.spawn.kind === "pickup" ? `go:${p.area}:${Math.round(p.spawn.x)},${Math.round(p.spawn.y)}` : `use:${p.area}:${p.spawn.ref}`);

/**
 * The first unmet condition on the way to a dialogue node (and option): the first start, in order, from which the
 * node can be reached, then the option leading there. Used by the brain so a "choice" or flag target in a
 * conversation that opens only after other talks or clues (a detective's accusation) is prepared first.
 */
export function dialogueNeed(spec: GameSpec, dialogueId: string, nodeId: string, choice: number | undefined, holds: (c: Cond) => boolean): Cond | null {
  const d = spec.dialogues.find((x) => x.id === dialogueId);
  if (!d) return null;
  const byId = new Map(d.nodes.map((n) => [n.id, n] as const));
  const reach = (from: string): Set<string> => {
    const seen = new Set<string>();
    const work = [from];
    while (work.length) {
      const id = work.pop()!;
      if (!id || id === "end" || seen.has(id)) continue;
      seen.add(id);
      const n = byId.get(id);
      if (n) work.push(n.next, ...n.choices.map((c) => c.next));
    }
    return seen;
  };
  const start = d.starts.find((st) => reach(st.node).has(nodeId));
  const conds: Cond[] = [...(start?.if ?? [])];
  const node = byId.get(nodeId);
  if (choice !== undefined && node?.choices[choice]) conds.push(...node.choices[choice]!.if);
  else if (start) {
    const via = [...reach(start.node)].map((id) => byId.get(id)!).flatMap((n) => n.choices).find((c) => c.next === nodeId);
    if (via) conds.push(...via.if);
  }
  return conds.find((c) => !holds(c)) ?? null;
}
