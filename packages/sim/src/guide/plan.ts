/**
 * The planner behind quest instructions and the guide.
 *
 * Every function turns a want (talk to someone, get an item, set a flag, pass a
 * gate) into a Plan: one plain imperative sentence and the spot to go to. In
 * instruction mode (`guiding` false) a plan describes the stage itself. In guide
 * mode the planner also works back through whatever stands in the way: a closed
 * exit, a locked door between the player and the spot, a gated chest or altar,
 * an item the stage needs first. The innermost reason wins, so the guide says why
 * its step comes next.
 *
 * Sentences use only names from the spec and positions from the built world.
 */
import { placeInSentence, type Cond, type Objective, type Rule } from "@gen/spec";
import type { QuestData } from "../data";
import { Team, type Entity } from "../entity";
import { COND_IMPLS } from "../logic";
import { clearSpares, sparedFoe } from "../logic/quests";
import { gateOpen, pickupsGated, type GateSpec } from "../logic/gates";
import { handedInLater } from "../logic/quests";
import { waveRegions } from "../logic/waves";
import { canWalk, walkMask } from "../world/reach";
import type { Act, Placement } from "./knowledge";
import { abilityNoun, bossName, flagOpens, enemyCount, enemyName, itemCount, itemName, itemOne, itemPlural, landmarkName, npcName, questName, takeNeed } from "./names";
import { districtSpot, doorPhrase, type Ctx } from "./places";
import { GATE_GUIDES, HOW_GUIDES, ITEM_SOURCES, OBJECTIVE_GUIDES, QUEST_STARTERS, ROUTE_GUIDES, type HowCtx } from "./registry";
import { capitalize, compass, definite, indefinite, inPlace, plural, progressOf, sentence } from "./words";

export interface Spot {
  area: string;
  x: number;
  y: number;
  entity?: number;
  label: string;
}

export interface Plan {
  text: string;
  reason: string;
  spot: Spot | null;
  /** Open worlds: how to do this step (control tokens), when the step knows it. */
  how?: string;
  /** The HOW_GUIDES key `how` was written from, so the guide can check it fits the step's text (guide/how.ts). */
  howKey?: string;
  /** Open worlds: a live count for this step (2 of 5), when it has one. */
  progress?: { n: number; of: number };
}

/**
 * How many requirements deep the planner works back. Long story chains do not count
 * against it: the guide starts from the first unfinished mission of the chain (see
 * `chainFront` in guide/index.ts), so this only bounds nested needs (a key behind a door
 * behind a gate). The visiting set already stops cycles; this caps the cost.
 */
const MAX_DEPTH = 8;

/** "1 is" / "4 are", to say how many of something lie in a place. */
const thereAre = (n: number) => `${n} ${n === 1 ? "is" : "are"}`;

/** Verbs for using an object of each type. */
const USE_VERB: Record<string, string> = {
  chest: "Open", door: "Open", switch: "Use", pressure_plate: "Stand on", torch: "Light", altar: "Use", portal: "Step into",
  sign: "Read", campfire: "Rest at", checkpoint: "Touch", breakable: "Break", pylon: "Destroy", push_block: "Push",
};

export class Planner {
  private depth = 0;
  private visiting = new Set<string>();
  /** Quests whose current stage is being planned (see `within`). */
  private planning = new Set<string>();

  constructor(readonly c: Ctx, readonly guiding: boolean, readonly fetching = false) {}

  get k() {
    return this.c.k;
  }
  get g() {
    return this.c.g;
  }

  /* --------------------------------------------------------------- helpers */

  /** The `how` line for a step from the registry (open worlds only; "" elsewhere). */
  howFor(key: string, name = "", extra: Partial<HowCtx> = {}): string {
    const g = this.g;
    if (!g.spec.open) return "";
    const fn = HOW_GUIDES[key];
    return fn ? fn({ g, name, driving: !!g.d.state.open?.vehicle, ...extra }) : "";
  }

  /** Attach a `how` line to a plan before it goes through `go` (a blocker found there has its own). */
  withHow(plan: Plan, key: string, name = "", extra: Partial<HowCtx> = {}): Plan {
    if (this.g.spec.open && plan.how === undefined) (plan.how = this.howFor(key, name, extra)), (plan.howKey = key);
    return plan;
  }

  spot(p: Placement, label: string): Spot {
    const q = this.c.pos(p);
    const e = this.c.entity(p);
    return { area: p.area, x: q.x, y: q.y, entity: e?.id, label };
  }

  alive(ref: string, kind?: Placement["spawn"]["kind"]): Placement[] {
    return this.k.placements(ref, kind).filter((p) => this.c.alive(p));
  }

  /**
   * "at the Post Office in Lowmarsh Village" when an NPC stands at a named landmark, else "in Lowmarsh Village".
   * Worded from where the NPC stands now: one an escort took across the map (issue #74) is named at the landmark
   * beside them there, not at their home, which the guide once sent the player back to.
   */
  npcWhere(p: Placement): string {
    const near = (lm: { area: string; x: number; y: number } | undefined, x: number, y: number) => !!lm && lm.area === p.area && Math.abs(lm.x - x) < 8 && Math.abs(lm.y - y) < 8;
    const at = this.k.npcs.get(p.spawn.ref)?.at;
    const e = this.c.entity(p);
    // Moved off their spawn (an escort, a walk): the landmark nearest where they stand, if one is close.
    const moved = !!e && !near({ area: p.area, x: p.spawn.x, y: p.spawn.y }, e.x, e.y);
    let lm: { area: string; x: number; y: number } | undefined;
    let id = "";
    if (moved) {
      // The landmark's point in the NPC's own area: a building's landmark also has an anchor inside it, which
      // `landmarkAt` may hold instead of the door on the open map.
      const anchors = this.g.world.areas[p.area]?.anchors ?? {};
      let best = Infinity;
      for (const lid of this.k.landmarks.keys()) {
        const pt = anchors[lid];
        if (!pt || !near({ area: p.area, ...pt }, e.x, e.y)) continue;
        const d = Math.hypot(pt.x - e.x, pt.y - e.y);
        if (d < best) (best = d), (id = lid), (lm = { area: p.area, x: pt.x, y: pt.y });
      }
    } else if (at && near(this.k.landmarkAt.get(at), p.spawn.x, p.spawn.y)) (id = at), (lm = this.k.landmarkAt.get(at));
    if (lm) {
      const name = landmarkName(this.k, id);
      const where = this.c.where(p.area, lm);
      // Inside the landmark's own building the place already names it ("in Vance Garage in Lamp Row").
      return where.toLowerCase().includes(name.toLowerCase()) ? where : `at ${name} ${where}`;
    }
    return this.c.where(p.area, this.c.pos(p));
  }

  /** Conditions as the player would meet them now; chance never consumes the game's random numbers. */
  holds(conds: readonly Cond[]): boolean {
    for (const c of conds) {
      if (c.test === "chance") {
        if (c.n <= 0) return false;
        continue;
      }
      const impl = COND_IMPLS[c.test];
      if (!impl || !impl(this.g, c)) return false;
    }
    return true;
  }

  /** Can talking to this dialogue's owner now reach the node or choice that runs `act`? */
  private dialogueGives(act: Act): boolean {
    if (act.home.type !== "dialogue") return false;
    const home = act.home;
    const dlg = this.k.dialogues.get(home.dialogue);
    if (!dlg) return false;
    const start = dlg.starts.find((s) => this.holds(s.if)) ?? dlg.starts[dlg.starts.length - 1];
    const seen = new Set<string>();
    const stack = start ? [start.node] : [];
    while (stack.length && seen.size < 48) {
      const id = stack.pop()!;
      if (!id || id === "end" || seen.has(id)) continue;
      seen.add(id);
      const node = dlg.nodes.find((n) => n.id === id);
      if (!node) continue;
      if (node.id === home.node && home.choice < 0) return true;
      if (!node.choices.length) {
        stack.push(node.next);
        continue;
      }
      for (let i = 0; i < node.choices.length; i++) {
        const ch = node.choices[i]!;
        if (!this.holds(ch.if)) continue;
        if (node.id === home.node && home.choice === i) return true;
        stack.push(ch.next);
      }
    }
    return false;
  }

  /** The choice text that runs an act, when it is a dialogue choice. */
  private choiceText(act: Act): string {
    if (act.home.type !== "dialogue" || act.home.choice < 0) return "";
    const h = act.home;
    return this.k.dialogues.get(h.dialogue)?.nodes.find((n) => n.id === h.node)?.choices[h.choice]?.text ?? "";
  }

  /**
   * Whether another answer to the question a choice belongs to ends the game as lost. A question of more than
   * four answers is asked in pages ("accuse", "accuse_2", ...: compile pages it), so the pages count as one.
   */
  private otherAnswerLoses(h: { dialogue: string; node: string; choice: number }): boolean {
    const stem = (id: string) => id.replace(/_\d+$/, "").slice(0, 36);
    const nodes = this.k.dialogues.get(h.dialogue)?.nodes ?? [];
    return nodes.some((n) => (n.id === h.node || stem(n.id) === stem(h.node))
      && n.choices.some((c, i) => !(n.id === h.node && i === h.choice) && c.do.some((a) => a.do === "lose")));
  }

  private ruleLive(i: number): Rule | null {
    const r = this.g.spec.rules[i];
    if (!r || (r.once && this.g.d.rulesFired.includes(r.id))) return null;
    return this.holds(r.if) ? r : null;
  }

  /** Wrap a requirement: guard depth and cycles, and give its plan a reason when it has none. */
  sub(key: string, reason: () => string, fn: () => Plan | null): Plan | null {
    if (this.depth >= MAX_DEPTH || this.visiting.has(key)) return null;
    this.depth++;
    this.visiting.add(key);
    try {
      const p = fn();
      if (p && !p.reason) p.reason = reason();
      return p;
    } finally {
      this.depth--;
      this.visiting.delete(key);
    }
  }

  /* ----------------------------------------------------------- blockers */

  /**
   * Make sure the way to a plan's spot is open; otherwise plan what opens it.
   * Null when something shut stands in the way and nothing can be found that opens it:
   * the caller then tries another source, and the guide falls back to the stage.
   */
  go(plan: Plan): Plan | null {
    if (!this.guiding || !plan.spot) return plan;
    const c = this.c;
    const s = plan.spot;
    for (const route of ROUTE_GUIDES) {
      const r = route(this, s);
      if (r !== undefined) return r;
    }
    if (s.area !== c.area) {
      const open = c.route(c.area, s.area, true);
      if (!open) {
        const any = c.route(c.area, s.area);
        if (!any) return plan;
        let from = c.area;
        for (const ex of any) {
          if (!c.exitOpen(from, ex) && ex.gate) {
            const what = `the way to ${this.k.regionName(this.k.regionOf(ex.toArea)).replace(/^The /, "the ")}`;
            return this.need(ex.gate as GateSpec, what);
          }
          from = ex.toArea;
        }
        return plan;
      }
      // Doors along an open route: here to the first exit, through each area, to the spot.
      let area = c.area;
      let at = { x: c.px, y: c.py };
      let fix: Plan | null | undefined;
      let lock: GateSpec | null = null;
      for (const ex of open) {
        const to = { x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2 };
        // A locked door standing in the exit itself (the flood stops on the door, short of the exit).
        lock ??= this.exitDoorLock(area, ex);
        fix = this.doorFix(area, at, to);
        if (fix !== undefined) { lock = c.doorBetween(area, at, to).gate; break; }
        area = ex.toArea;
        at = c.arrival(area, ex);
      }
      if (fix === undefined) {
        fix = this.doorFix(area, at, s);
        if (fix !== undefined) lock = c.doorBetween(area, at, s).gate;
      }
      if (fix === undefined && !lock) return plan;
      // A locked door that needs an item the player does not hold, while a shorter way is shut by
      // something else (a dark passage the lantern opens): open that way instead. Otherwise the
      // guide can send the player to a door that needs the very key it is fetching (the smoke
      // detective's Guest Wing doors, its Brass Room Key behind them in the Wine Cellar).
      if (lock && (lock.kind === "key" || lock.kind === "items") && !gateOpen(this.g, lock)) {
        const any = c.route(c.area, s.area);
        if (any) {
          let from = c.area;
          for (const ex of any) {
            if (!c.exitOpen(from, ex) && ex.gate && !(ex.gate.kind === lock.kind && ex.gate.ref === lock.ref)) {
              const other = this.need(ex.gate as GateSpec, `the way to ${this.k.regionName(this.k.regionOf(ex.toArea)).replace(/^The /, "the ")}`);
              if (other) return other;
              break;
            }
            from = ex.toArea;
          }
        }
      }
      return fix === undefined ? plan : fix;
    }
    const r = this.doorFix(c.area, { x: c.px, y: c.py }, s);
    return r === undefined ? plan : r;
  }

  /** The gate of a shut, gated door that stands in an exit (within a tile of its rectangle), if any. */
  private exitDoorLock(area: string, ex: { rect: { x: number; y: number; w: number; h: number } }): GateSpec | null {
    const a = this.g.world.areas[area];
    if (!a || a.open) return null;
    for (const sp of a.spawns) {
      if (sp.kind !== "object" || sp.objectType !== "door") continue;
      const gate = (sp.props as { gate?: GateSpec } | undefined)?.gate;
      if (!gate) continue;
      const r = ex.rect;
      if (sp.x < r.x - 1 || sp.x > r.x + r.w + 1 || sp.y < r.y - 1 || sp.y > r.y + r.h + 1) continue;
      const mem = this.g.d.areas[area]?.objs[sp.uid];
      if (mem?.unlocked || mem?.open || this.c.gateOpen(gate)) continue;
      return gate;
    }
    return null;
  }

  /** undefined: no locked door on the way. Otherwise the plan that opens the first one (null if none is known). */
  private doorFix(area: string, from: { x: number; y: number }, to: { x: number; y: number }): Plan | null | undefined {
    const r = this.c.doorBetween(area, from, to);
    if (!r.door || !r.gate) return undefined;
    const name = this.k.objects.get(r.door.spawn.ref)?.name;
    const what = name ? doorPhrase(this.k, r.door) : area === this.c.area ? "a door on the way" : `a door ${this.c.where(area)}`;
    return this.need(r.gate, what);
  }

  /** What opens a gate. `what` names the shut thing: "the way to the Frozen Stair", "the Summit Gate". */
  need(gate: GateSpec, what: string, why = ""): Plan | null {
    const plan = this.needInner(gate, what, why);
    if (plan && this.g.spec.open && !plan.how) (plan.how = this.howFor(`gate:${gate.kind}`, what, { gate })), (plan.howKey = `gate:${gate.kind}`);
    return plan;
  }

  private needInner(gate: GateSpec, what: string, why: string): Plan | null {
    const k = this.k;
    const What = capitalize(what);
    switch (gate.kind) {
      case "key":
        return this.sub(`gate:key:${gate.ref}`, () => why || `${What} needs ${itemOne(k, gate.ref)}.`, () => this.acquire(gate.ref, 1));
      case "items": {
        const n = Math.max(1, gate.n);
        return this.sub(`gate:items:${gate.ref}`, () => why || `${What} needs ${itemCount(k, gate.ref, n)}. You have ${this.c.inv(gate.ref)}.`, () => this.acquire(gate.ref, n));
      }
      case "ability":
        return this.sub(`gate:ability:${gate.ref}`, () => why || `${What} needs ${abilityNoun(gate.ref)}.`, () => this.ability(gate.ref));
      case "flag":
        return this.sub(`gate:flag:${gate.ref}`, () => why || `${What} ${this.flagOpens(gate.ref)}`, () => this.setFlag(gate.ref));
      case "quest":
        return this.sub(`gate:quest:${gate.ref}`, () => why || `${What} opens when you finish ${questName(k, gate.ref)}.`, () => this.questDone(gate.ref));
      case "boss":
        return this.sub(`gate:boss:${gate.ref}`, () => why || `${What} opens once ${bossName(k, gate.ref)} is defeated.`, () => this.fight(gate.ref));
      case "clear":
        return this.sub(`gate:clear`, () => why || `${What} opens when the enemies nearby are defeated.`, () => this.hunt([], 0));
      default:
        return GATE_GUIDES[gate.kind]?.(this, gate, what) ?? null;
    }
  }

  private flagOpens(flag: string): string {
    return flagOpens(this.k, flag);
  }

  /* -------------------------------------------------------------- wants */

  talk(npc: string, purpose = ""): Plan | null {
    const p = this.c.nearest(this.alive(npc, "npc"));
    if (!p) return null;
    const name = npcName(this.k, npc);
    return this.go(this.withHow({ text: sentence(`Talk to ${name} ${this.npcWhere(p)}${purpose ? ` ${purpose}` : ""}`), reason: "", spot: this.spot(p, name) }, "step:talk", name));
  }

  fight(boss: string, purpose = ""): Plan | null {
    if (this.g.d.bossesDown.includes(boss)) return null;
    const p = this.c.nearest(this.alive(boss, "boss"));
    if (!p) return null;
    const name = bossName(this.k, boss);
    return this.go(this.withHow({ text: sentence(`Defeat ${name} ${this.c.where(p.area, this.c.pos(p))}${purpose}`), reason: "", spot: this.spot(p, name) }, "step:fight", name));
  }

  /**
   * Defeat n enemies of these kinds (any hostile when `refs` is empty), the nearest first.
   * `say` words the step from where the foe is ("Defeat 2 Tusk Boars in Fernwood"); it is
   * applied before the way there is checked, so a detour found on the way (a seal to break,
   * the tool for it) keeps its own words, reason and how line rather than the fight's.
   */
  hunt(refs: string[], n: number, region = "", purpose = "", say?: (where: string) => string, skip?: ReadonlySet<number>): Plan | null {
    const c = this.c;
    // The foes near the player, nearest first. In an open world one across a shut district crossing (a thug in
    // a sealed district) is not the one to send them after while another, live or not yet streamed in, is in reach.
    const near: { d: number; id: number; x: number; y: number; ref: string }[] = [];
    if (!region || region === c.region) {
      for (const e of this.g.d.state.entities as Entity[]) {
        if (e.kind !== "enemy" || !e.alive || e.gone || e.team !== Team.Hostile) continue;
        if (refs.length && !refs.includes(e.ref)) continue;
        if (skip?.has(e.id)) continue;
        near.push({ d: Math.hypot(e.x - c.px, e.y - c.py), id: e.id, x: e.x, y: this.g.side ? e.y - e.h / 2 : e.y, ref: e.ref });
      }
      near.sort((a, b) => a.d - b.d || a.id - b.id);
    }
    // A door that stays shut until the enemies by it are down (a `clear` gate), held shut by enemies none of
    // whom is one of those asked for: the step is to defeat them, and the reason says the door opens then.
    // Without it the guide pointed through the wall at a foe in the next room and the player (and the bot: a
    // stored game softlocked there) could not tell why the door was shut.
    // Only when none of those asked for can be walked to now (world/reach.ts: a flood over the live grid, where
    // shut doors are solid): with one in reach (the player's own room, or another through an open door, while a
    // sealed room holds other foes behind its shut door) the step stays the foe asked for. Planning for another
    // area than the loaded one keeps the old test: sharing the player's room (without rooms: standing near).
    const loaded = c.area === this.g.area.id;
    const proom = loaded ? "" : this.g.roomOf(c.px, this.g.side ? c.py - 0.1 : c.py);
    const mask = walkMask(this.g.player.mask);
    const ox = Math.floor(c.px), oy = Math.floor(this.g.side ? c.py - 0.1 : c.py);
    const atHand = near.some((n) => {
      if (loaded) return canWalk(this.g.grid, mask, ox, oy, Math.floor(n.x), Math.floor(n.y));
      const e = this.g.get(n.id);
      return proom ? e?.room === proom : Math.abs(n.x - c.px) < 12 && Math.abs(n.y - c.py) < 9;
    });
    if (refs.length && this.guiding && !atHand) {
      const all = this.g.d.state.entities as Entity[];
      for (const d of all) {
        const gate = d.obj?.gate as GateSpec | null | undefined;
        if (d.kind !== "object" || !d.alive || !gate || gate.kind !== "clear" || d.obj?.open || gateOpen(this.g, gate, d)) continue;
        const droom = this.g.roomOf(d.x, this.g.side ? d.y - 0.1 : d.y);
        const holders = all.filter((e) => e.alive && e.team === Team.Hostile && (e.kind === "enemy" || e.kind === "boss") && (droom ? e.room === droom : Math.abs(e.x - d.x) < 12 && Math.abs(e.y - d.y) < 9));
        if (!holders.length || holders.some((e) => refs.includes(e.ref))) continue;
        const fix = this.need(gate, "The door");
        if (fix) return fix;
      }
    }
    const reach = (x: { x: number; y: number }, area = c.area) => this.reachableNow({ area, x: x.x, y: x.y, label: "" });
    const step = (area: string, spot: Spot, ref: string): Plan => {
      const where = c.where(area, spot);
      let text: string;
      if (say) text = say(where);
      else if (!refs.length) text = `Defeat the enemies ${where === c.where(c.area, { x: c.px, y: c.py }) ? "here" : where}`;
      else if (refs.length > 1) text = `Defeat every enemy ${region ? inPlace(this.k.regionName(region)) : where}`;
      else text = `Defeat ${enemyCount(this.k, ref, Math.max(1, n))} ${where}`;
      return this.withHow({ text: sentence(text + purpose), reason: "", spot }, "step:fight", spot.label);
    };
    const liveStep = (e: { id: number; x: number; y: number; ref: string }) => () =>
      step(c.area, { area: c.area, x: e.x, y: e.y, entity: e.id, label: indefinite(enemyName(this.k, e.ref)) }, e.ref);
    const placedStep = (p: Placement) => () => step(p.area, this.spot(p, indefinite(enemyName(this.k, p.spawn.ref))), p.spawn.ref);
    // Candidates, best first: the nearest live foe in reach now; else the nearest placed one in reach, then the
    // nearest live foe at all; then (guiding) the nearest placement in each region, at most four.
    const cands: (() => Plan)[] = [];
    const live = near.find((x) => reach(x));
    if (live) cands.push(liveStep(live));
    const list: Placement[] = [];
    if (refs.length && (!live || this.guiding)) for (const r of refs) for (const p of this.alive(r, "enemy")) if (!region || c.regionOfPlacement(p) === region) list.push(p);
    const inReach = live ? undefined : c.nearest(list.filter((p) => reach(c.pos(p), p.area)));
    if (inReach) cands.push(placedStep(inReach));
    if (!live && near[0]) cands.push(liveStep(near[0]));
    const best = c.nearest(list);
    if (best) {
      // One placement per region (the nearest there), at most four, keeps the cost of the check bounded.
      const order = [best];
      const seen = new Set([c.regionOfPlacement(best)]);
      if (this.guiding) for (const p of [...list].sort((x, y) => c.distance(x) - c.distance(y))) {
        const r = c.regionOfPlacement(p);
        if (seen.has(r) || order.length >= 4) continue;
        seen.add(r);
        order.push(p);
      }
      for (const p of order) if (p !== inReach) cands.push(placedStep(p));
    }
    // Guiding: a foe the player can walk to now beats a nearer one past a shut crossing (the seal of the
    // next district): the fight is the step, not breaking a seal for it. Only when every foe is shut away
    // is the way to the nearest worked back through, and then that detour keeps its own words.
    let first: Plan | null | undefined;
    for (const make of cands) {
      const own = make();
      const plan = this.go(own);
      if (plan === own || !this.guiding) return plan;
      if (first === undefined) first = plan;
    }
    return first ?? null;
  }

  /** No route guide (a shut district crossing of an open world) stands between the player and this spot. */
  reachableNow(s: Spot): boolean {
    for (const route of ROUTE_GUIDES) if (route(this, s) !== undefined) return false;
    return true;
  }

  /** Use the nearest usable object with this id or type. */
  useObject(ref: string, n = 1, verbText = ""): Plan | null {
    const list = this.alive(ref, "object");
    const p = this.c.nearest(list);
    if (!p) return null;
    const e = this.c.entity(p);
    const name = this.k.objectName(p);
    const label = definite(name);
    if (this.guiding && !(p.type === "altar" && e?.obj?.used)) {
      const gate = (e?.obj?.gate as GateSpec | null | undefined) ?? this.k.gateOf(p.spawn);
      if (gate && gate.kind !== "clear" && !this.c.gateOpen(gate, e)) {
        const fix = this.need(gate, label);
        if (fix) return fix;
      }
      const want = (e?.obj?.item as string | undefined) ?? (p.spawn.props?.item ?? this.k.objects.get(p.spawn.ref)?.item ?? "");
      if (p.type === "altar" && want && this.c.inv(want) < 1) {
        const fix = this.sub(`item:${want}`, () => `${capitalize(label)} needs ${itemOne(this.k, want)}.`, () => this.acquire(want, 1));
        if (fix) return fix;
      }
    }
    const verb = verbText || USE_VERB[p.type] || "Use";
    const what = n > 1 && !this.k.objects.has(ref) ? `${n} ${plural(name, [...this.k.objects.values()].map((o) => o.name ?? ""))}` : label;
    const key = p.type === "breakable" || p.type === "pylon" ? "step:break" : "step:use";
    return this.go(this.withHow({ text: sentence(`${verb} ${what} ${this.c.where(p.area, this.c.pos(p))}`), reason: "", spot: this.spot(p, label) }, key, label));
  }

  /** Go to a region. `say` replaces "Reach <name>" for the step itself (a detour on the way keeps its own words). */
  reachRegion(region: string, say = ""): Plan | null {
    const c = this.c;
    const district = districtSpot(this.g, region, c.px, c.py);
    if (district) {
      if (c.region === region && c.area === district.area) return null;
      const name = placeInSentence(this.k.regionName(region));
      return this.go(this.withHow({ text: say || sentence(`Reach ${name}`), reason: "", spot: { ...district, label: name } }, "step:reach", name));
    }
    const areas = this.k.regionAreas.get(region) ?? [];
    if (!areas.length) return null;
    if (areas.includes(c.area)) return null;
    let best = "";
    let len = Infinity;
    for (const a of areas) {
      const r = c.route(c.area, a);
      if (r && r.length < len) {
        len = r.length;
        best = a;
      }
    }
    if (!best) best = areas[0]!;
    const r = c.route(c.area, best);
    const at = c.arrival(best, r?.[r.length - 1]);
    const raw = this.k.regionName(region);
    const name = this.g.spec.open ? placeInSentence(raw) : raw.replace(/^The /, "the ");
    return this.go({ text: say || sentence(`Reach ${name}`), reason: "", spot: { area: best, x: at.x, y: at.y, label: name } });
  }

  reachLandmark(id: string): Plan | null {
    const lm = this.k.landmarkAt.get(id);
    if (!lm) return null;
    const a = this.g.world.areas[lm.area]!;
    const name = landmarkName(this.k, id);
    if (a.open) {
      // Points of interest carry their names on the map: the district is enough to say where.
      return this.go(this.withHow({ text: sentence(`Reach ${name} ${this.c.where(lm.area, lm)}`), reason: "", spot: { area: lm.area, x: lm.x, y: lm.y, label: name } }, "step:reach", name));
    }
    const region = this.k.regionName(a.regionId);
    const nx = (lm.x - a.w / 2) / (a.w / 2);
    const ny = (lm.y - a.h / 2) / (a.h / 2);
    let where = inPlace(region);
    const bare = where.replace(/^(in|on|at) /, "");
    if (this.g.side) {
      if (ny < -0.5) where = `at the top of ${bare}`;
      else if (ny > 0.5 && a.h > a.w) where = `at the bottom of ${bare}`;
      else if (Math.abs(nx) > 0.6 && a.w > a.h) where = `at the ${nx < 0 ? "west" : "east"} end of ${bare}`;
    } else if (Math.abs(nx) > 0.45 || Math.abs(ny) > 0.45) {
      let dx = nx;
      let dy = ny;
      if (Math.abs(nx) < 0.5 * Math.abs(ny)) dx = 0;
      else if (Math.abs(ny) < 0.5 * Math.abs(nx)) dy = 0;
      where = `in the ${compass(dx, dy)} of ${bare}`;
    }
    const y = this.g.side ? lm.y - 0.5 : lm.y;
    return this.go({ text: sentence(`Reach ${name} ${where}`), reason: "", spot: { area: lm.area, x: lm.x, y, label: name } });
  }

  private givenInTalk(item: string): Plan | null {
    const one = itemOne(this.k, item);
    for (const act of this.k.itemActs.get(item) ?? []) {
      if (act.home.type !== "dialogue" || !this.dialogueGives(act)) continue;
      for (const npc of this.k.dialogueOwners.get(act.home.dialogue) ?? []) {
        const choice = this.choiceText(act);
        const plan = this.talk(npc, choice ? `and choose "${choice}" to get ${one}` : `to get ${one}`);
        if (plan) return plan;
      }
    }
    return null;
  }

  private pickupGate(p: Placement | undefined, e?: Entity): GateSpec | null {
    if (!pickupsGated(this.g.spec) || (p && p.type !== "pickup")) return null;
    const gate = (e?.obj?.gate as GateSpec | null | undefined) ?? (p ? this.k.gateOf(p.spawn) : undefined);
    return gate && !this.c.gateOpen(gate, e) ? gate : null;
  }

  private freePickup(gate: GateSpec, item: string, e?: Entity): Plan | null {
    const why = takeNeed(this.k, gate, item, this.c.inv(gate.ref));
    if (gate.kind !== "clear" || !e) return this.need(gate, definite(itemName(this.k, item)), why);
    const room = this.g.roomOf(e.x, this.g.side ? e.y - 0.1 : e.y);
    const foes = (this.g.d.state.entities as Entity[]).filter((x) => x.alive && x.team === Team.Hostile && (x.kind === "enemy" || x.kind === "boss"));
    const holds = (x: Entity) => (room ? x.room === room : Math.abs(x.x - e.x) < 12 && Math.abs(x.y - e.y) < 9);
    const boss = foes.find((x) => x.kind === "boss" && holds(x));
    const others = new Set(foes.filter((x) => !holds(x)).map((x) => x.id));
    return this.sub("gate:clear", () => why, () => this.hunt([], 0, "", "", undefined, others) ?? (boss ? this.fight(boss.ref) : null));
  }

  private copies(item: string): { loose: Entity[]; spots: Placement[] } {
    const c = this.c;
    const alive = (this.k.itemSpots.get(item) ?? []).filter((p) => c.alive(p));
    const lying = (this.g.d.state.entities as Entity[]).filter((e) => e.kind === "pickup" && e.ref === item && !e.gone && e.alive);
    const within = (later: boolean, shut: boolean) => ({
      loose: lying.filter((e) => (shut || !this.pickupGate(undefined, e)) && c.canGet(c.area, { x: e.x, y: this.g.side ? e.y - e.h / 2 : e.y }, "pickup", later)),
      spots: alive.filter((p) => (shut || !this.pickupGate(p, c.entity(p))) && c.canGet(p.area, c.pos(p), p.type, later)),
    });
    for (const shut of [false, true])
      for (const later of [false, true]) {
        const found = within(later, shut);
        if (found.loose.length || found.spots.length) return found;
      }
    return { loose: [], spots: [] };
  }

  /** Get n of an item (counting what is held): pickups and containers first, then people, shops, quests, foes and rules. */
  acquire(item: string, n: number): Plan | null {
    const k = this.k;
    const c = this.c;
    const need = Math.max(1, n - c.inv(item));
    const one = itemOne(k, item);
    // Loose copies lying here (drops included).
    let loose: { id: number; x: number; y: number } | undefined;
    let ld = Infinity;
    const { loose: lying, spots } = this.copies(item);
    for (const e of lying) {
      const d = Math.hypot(e.x - c.px, e.y - c.py);
      if (d < ld) {
        ld = d;
        loose = { id: e.id, x: e.x, y: this.g.side ? e.y - e.h / 2 : e.y };
      }
    }
    let p = loose ? undefined : c.nearest(spots);
    if (this.guiding && (loose || p)) {
      const e = loose ? this.g.get(loose.id) : c.entity(p!);
      const gate = this.pickupGate(loose ? undefined : p, e);
      if (gate) {
        const fix = this.freePickup(gate, item, e);
        if (fix) return fix;
        if (gate.kind !== "clear") loose = p = undefined;
      }
    }
    if (loose || (p && (p.type === "pickup" || p.spawn.kind === "pickup"))) {
      const area = loose ? c.area : p!.area;
      const at = loose ?? c.pos(p!);
      const region = c.regionAt(area, at);
      // Copies in the same region: live ones here (drops included), spawns in its other areas.
      let sameRegion = spots.filter((q) => q.area !== c.area && c.regionOfPlacement(q) === region).length;
      if (region === c.region) for (const e of lying) if (c.regionAt(c.area, e) === region) sameRegion++;
      const there = c.where(area, at);
      const text = need === 1 ? `Pick up ${one} ${there}` : sameRegion >= need ? `Collect ${need} more ${itemPlural(k, item)} ${there}` : `Collect ${need} more ${itemPlural(k, item)}. ${thereAre(sameRegion)} ${there}`;
      const spot: Spot = loose ? { area, x: loose.x, y: loose.y, entity: loose.id, label: one } : this.spot(p!, one);
      const plan: Plan = { text: sentence(text), reason: "", spot };
      if (n > 1) plan.progress = { n: Math.min(n, c.inv(item)), of: n };
      return this.go(this.withHow(plan, "step:pickup", one));
    }
    if (p) {
      const e = c.entity(p);
      const name = k.objectName(p);
      if (this.guiding) {
        const gate = (e?.obj?.gate as GateSpec | null | undefined) ?? k.gateOf(p.spawn);
        if (gate && gate.kind !== "clear" && !c.gateOpen(gate, e)) {
          const fix = this.need(gate, definite(name));
          if (fix) return fix;
        }
      }
      const verb = p.type === "breakable" ? "Break" : "Open";
      const plan: Plan = { text: sentence(`${verb} ${definite(name)} ${c.where(p.area, c.pos(p))} to get ${one}`), reason: "", spot: this.spot(p, definite(name)) };
      return this.go(this.withHow(plan, p.type === "breakable" ? "step:break" : "step:open", definite(name)));
    }
    const acts = k.itemActs.get(item) ?? [];
    const given = this.givenInTalk(item);
    if (given) return given;
    for (const shop of k.shops.get(item) ?? []) {
      const sp = c.nearest(this.alive(shop.npc, "npc"));
      if (!sp) continue;
      const cur = k.currency;
      if (cur && shop.price > 0 && c.inv(cur) < shop.price) {
        const have = c.inv(cur);
        const fix = this.sub(`item:${cur}`, () => `${capitalize(one)} costs ${itemCount(k, cur, shop.price)} and you have ${have}.`, () => this.acquire(cur, shop.price));
        if (fix) return fix;
        continue;
      }
      const name = npcName(k, shop.npc);
      const price = cur && shop.price > 0 ? ` for ${itemCount(k, cur, shop.price)}` : "";
      return this.go(this.withHow({ text: sentence(`Buy ${one} from ${name} ${this.npcWhere(sp)}${price}`), reason: "", spot: this.spot(sp, name) }, "step:buy", name));
    }
    for (const source of ITEM_SOURCES) {
      const plan = source(this, item, n);
      if (plan) return plan;
    }
    for (const act of acts) {
      if (act.home.type !== "quest") continue;
      const qid = act.home.quest;
      const plan = this.sub(`quest:${qid}`, () => `${capitalize(questName(k, qid))} gives you ${one}.`, () => this.questDone(qid));
      if (plan) return plan;
    }
    for (const d of k.drops.get(item) ?? []) {
      if (!d.boss) continue;
      const plan = this.fight(d.boss, d.chance >= 1 ? ` to get ${one}` : `: it can drop ${one}`);
      if (plan) return plan;
    }
    const foes = (k.drops.get(item) ?? []).filter((d) => d.enemy);
    if (foes.length) {
      const sure = foes.every((d) => d.chance >= 1);
      const enemy = foes.length === 1 ? enemyName(k, foes[0]!.enemy!) : "";
      const say = (where: string) => (enemy
        ? (sure ? `Defeat ${indefinite(enemy)} ${where} to get ${one}` : `Defeat ${plural(enemy)} ${where}: they can drop ${itemPlural(k, item)}`)
        : `Defeat enemies ${where}: some of them drop ${itemPlural(k, item)}`);
      const plan = this.hunt(foes.map((d) => d.enemy!), 1, "", "", say);
      if (plan) return plan;
    }
    for (const act of acts) {
      if (act.home.type !== "rule") continue;
      const plan = this.byRule(act.home.rule);
      if (plan) return plan;
    }
    return null;
  }

  ability(ab: string): Plan | null {
    if (this.g.has(ab)) return null;
    for (const item of this.k.abilityItems.get(ab) ?? []) {
      const plan = this.sub(`item:${item}`, () => "", () => this.acquire(item, 1));
      if (plan) return plan;
    }
    for (const act of this.k.abilityActs.get(ab) ?? []) {
      let plan: Plan | null = null;
      if (act.home.type === "dialogue" && this.dialogueGives(act)) {
        for (const npc of this.k.dialogueOwners.get(act.home.dialogue) ?? []) if ((plan = this.talk(npc, `to learn ${abilityNoun(ab)}`))) break;
      } else if (act.home.type === "quest") {
        const qid = act.home.quest;
        plan = this.sub(`quest:${qid}`, () => `${capitalize(questName(this.k, qid))} teaches ${abilityNoun(ab)}.`, () => this.questDone(qid));
      } else if (act.home.type === "rule") plan = this.byRule(act.home.rule);
      if (plan) return plan;
    }
    return null;
  }

  setFlag(flag: string): Plan | null {
    if (this.g.d.state.flags[flag] && !this.c.loose(flag)) return null;
    const k = this.k;
    const spots = (k.flagSpots.get(flag) ?? []).filter((p) => this.c.alive(p));
    const p = this.c.nearest(spots);
    if (p) {
      const name = definite(k.objectName(p));
      if (p.type === "pressure_plate" && this.c.plateRule) return this.holdPlate(p, name);
      let text: string;
      if (p.type === "pressure_plate") {
        const block = (this.g.world.areas[p.area]?.spawns ?? []).some((s) => k.typeOf(s) === "push_block");
        text = block ? `Push the block onto ${name} ${this.c.where(p.area, this.c.pos(p))}` : `Stand on ${name} ${this.c.where(p.area, this.c.pos(p))}`;
      } else text = `${USE_VERB[p.type] ?? "Use"} ${name} ${this.c.where(p.area, this.c.pos(p))}`;
      return this.go(this.withHow({ text: sentence(text), reason: "", spot: this.spot(p, name) }, "step:use", name));
    }
    const acts = k.flagActs.get(flag) ?? [];
    for (const act of acts) {
      let plan: Plan | null = null;
      if (act.home.type === "dialogue" && this.dialogueGives(act)) {
        // When more than one answer at the same point sets the flag, the decision is the
        // player's: say there is a choice to make, never which answer to give.
        const h = act.home;
        // The same when another answer to the question loses the game (a mystery's accusation, #272): naming
        // the right answer in the guide would give the game's one decision away.
        const open = h.choice >= 0 && (acts.some((b) => b.home.type === "dialogue" && b.home.dialogue === h.dialogue && b.home.node === h.node && b.home.choice >= 0 && b.home.choice !== h.choice)
          || this.otherAnswerLoses(h));
        const choice = open ? "" : this.choiceText(act);
        const extra = open ? "and make your choice" : choice ? `and choose "${choice}"` : "";
        for (const npc of k.dialogueOwners.get(act.home.dialogue) ?? []) if ((plan = this.talk(npc, extra))) break;
      } else if (act.home.type === "quest") {
        const qid = act.home.quest;
        plan = this.sub(`quest:${qid}`, () => "", () => this.questDone(qid));
      } else if (act.home.type === "rule") plan = this.byRule(act.home.rule);
      if (plan) return plan;
    }
    return null;
  }

  private holdPlate(plate: Placement, name: string): Plan | null {
    const c = this.c;
    const at = c.pos(plate);
    const block = c.blockFor(plate);
    if (!block) return this.go(this.withHow({ text: sentence(`Stand on ${name} ${c.where(plate.area, at)}`), reason: "", spot: this.spot(plate, name) }, "step:stand", name));
    const what = this.g.spec.open ? "the block" : definite(this.k.objectName(block));
    const from = c.pos(block);
    const dx = Math.floor(at.x) - Math.floor(from.x);
    const dy = this.g.side ? 0 : Math.floor(at.y) - Math.floor(from.y);
    const ways = this.g.side ? [dx < 0 ? "left" : dx > 0 ? "right" : ""] : [dy < 0 ? "north" : dy > 0 ? "south" : "", dx < 0 ? "west" : dx > 0 ? "east" : ""];
    const way = c.entity(block) && !this.g.spec.open ? ways.join("") : "";
    const text = sentence(`Push ${what} ${way ? `${way} ` : ""}onto ${name} ${c.where(plate.area, at)}`);
    return this.go(this.withHow({ text, reason: "", spot: this.spot(block, what) }, "step:push", what));
  }

  /** Finish a quest: its current stage when active, else whatever starts it. */
  questDone(qid: string): Plan | null {
    const q = this.g.d.quests.find((x) => x.id === qid);
    if (!q || q.state === "done") return null;
    if (q.state !== "active") return this.startQuest(qid);
    // Its stage is being planned already: finishing it is no way to what that stage needs.
    if (this.planning.has(qid)) return null;
    return this.within(qid, () => this.stage(qid, q));
  }

  /**
   * Plan with a quest marked as the one being worked on. While its stage is planned the quest is no source
   * for what that stage needs: "First Drop pays Creds" is no way to the coin First Drop asks the player to
   * hand over, and neither is a later mission that opens once First Drop is done.
   */
  /** Is this quest's current stage what is being planned right now? */
  isPlanning(qid: string): boolean {
    return this.planning.has(qid);
  }

  within<T>(qid: string, fn: () => T): T {
    if (this.planning.has(qid)) return fn();
    this.planning.add(qid);
    try {
      return fn();
    } finally {
      this.planning.delete(qid);
    }
  }

  startQuest(qid: string): Plan | null {
    const k = this.k;
    for (const act of k.questStartActs.get(qid) ?? []) {
      let plan: Plan | null = null;
      if (act.home.type === "dialogue" && this.dialogueGives(act)) {
        for (const npc of k.dialogueOwners.get(act.home.dialogue) ?? []) if ((plan = this.talk(npc))) break;
      } else if (act.home.type === "quest") {
        const id = act.home.quest;
        plan = this.sub(`quest:${id}`, () => "", () => this.questDone(id));
      } else if (act.home.type === "rule") plan = this.byRule(act.home.rule);
      if (plan) {
        if (!plan.reason) plan.reason = `This starts ${questName(k, qid)}.`;
        return plan;
      }
    }
    for (const prev of k.startedBy.get(qid) ?? []) {
      const plan = this.sub(`quest:${prev}`, () => `${capitalize(questName(k, qid))} begins after ${questName(k, prev)}.`, () => this.questDone(prev));
      if (plan) return plan;
    }
    for (const starter of QUEST_STARTERS) {
      const plan = starter(this, qid);
      if (plan) return plan;
    }
    return null;
  }

  /** What makes a not-yet-fired rule fire. */
  private byRule(i: number): Plan | null {
    const r = this.ruleLive(i);
    if (!r) return null;
    return this.sub(`rule:${r.id}`, () => "", () => {
      switch (r.on) {
        case "boss_defeated":
          return r.ref ? this.fight(r.ref) : null;
        case "enemy_defeated":
          return this.hunt(r.ref ? [r.ref] : [], 1);
        case "interact":
          return this.k.npcs.has(r.ref) ? this.talk(r.ref) : this.useObject(r.ref);
        case "enter_region":
          return this.reachRegion(r.ref);
        case "enter_landmark":
          return this.reachLandmark(r.ref);
        case "item_collected":
          return this.acquire(r.ref, Math.max(1, r.n));
        case "flag_set":
          return this.setFlag(r.ref);
        case "quest_done":
        case "quest_stage":
          return this.questDone(r.ref);
        case "dialogue_ended": {
          const npc = this.k.dialogueOwners.get(r.ref)?.[0];
          return npc ? this.talk(npc) : null;
        }
        default:
          return null;
      }
    });
  }

  /* ------------------------------------------------------------ stages */

  /** The plan for a quest's current stage. */
  stage(qid: string, q: QuestData): Plan | null {
    const st = this.k.quests.get(qid)?.stages[q.stage];
    if (!st) return null;
    return this.objective(st.objective, q);
  }

  objective(o: Objective, q: QuestData | null): Plan | null {
    const k = this.k;
    const c = this.c;
    const progress = q?.progress ?? 0;
    switch (o.type) {
      case "talk":
        return this.talk(o.ref);
      case "deliver": {
        const left = Math.max(1, o.n - progress);
        const isNpc = k.npcs.has(o.to);
        const toName = isNpc ? npcName(k, o.to) : definite(k.objects.get(o.to)?.name || "altar");
        if (this.guiding && c.inv(o.ref) < 1) {
          const plan = this.sub(`item:${o.ref}`, () => `${capitalize(toName)} is waiting for ${itemCount(k, o.ref, left)}.`, () => this.acquire(o.ref, left));
          if (plan) return plan;
        }
        if (this.fetching && c.inv(o.ref) < 1) {
          const plan = this.sub(`item:${o.ref}`, () => "", () => this.givenInTalk(o.ref) ?? this.acquire(o.ref, left));
          if (plan) return plan;
        }
        const what = itemCount(k, o.ref, o.n);
        if (isNpc) {
          const p = c.nearest(this.alive(o.to, "npc"));
          if (!p) return null;
          return this.go({ text: sentence(`Bring ${what} to ${toName} ${this.npcWhere(p)}${progressOf(progress, o.n)}`), reason: "", spot: this.spot(p, toName) });
        }
        return this.useObject(o.to, 1, `Place ${what} on`);
      }
      case "collect": {
        // Copies already gained and used up on the spot (armour worn, GameData.gained) and copies already
        // handed in for a later deliver stage of this quest count toward the stage, so they are not asked for again.
        const had = (this.g.d.gained?.[o.ref] ?? 0) + (q ? handedInLater(this.g, q, o.ref) : 0);
        if (this.guiding || o.n === 1) return this.acquire(o.ref, Math.max(1, o.n - had));
        return this.collectMany(o, progress);
      }
      case "defeat": {
        if (k.bosses.has(o.ref)) return this.fight(o.ref);
        // The count words the step itself; a detour on the way (a seal, the tool to break it) keeps its own words and how line.
        return this.hunt([o.ref], o.n, "", "", o.n > 1 ? (where) => `Defeat ${enemyCount(k, o.ref, o.n)} ${where}${progressOf(progress, o.n)}` : undefined);
      }
      case "activate": {
        const plan = this.useObject(o.ref, o.n);
        if (plan && o.n > 1 && !this.guiding) plan.text = sentence(`${plan.text.replace(/\.$/, "")}${progressOf(progress, o.n)}`);
        return plan;
      }
      case "reach":
        return k.regions.has(o.ref) ? this.reachRegion(o.ref) : this.reachLandmark(o.ref);
      case "survive": {
        // In a game with waves, survive counts waves cleared (logic/quests.ts), and the waves start in the wave room.
        const waves = waveRegions(this.g.spec);
        if (!waves.length) return { text: sentence(`Survive for ${o.n} ${o.n === 1 ? "second" : "seconds"}`), reason: "", spot: null };
        const what = `Survive ${o.n} ${o.n === 1 ? "wave" : "waves"}`;
        // The arena here while it still has waves to come; once it is done, a wave region that still has some.
        const here = waves.find((x) => x.id === c.region && this.waveAreasLeft(x.id)) ?? (waves.some((x) => this.waveAreasLeft(x.id)) ? undefined : waves.find((x) => x.id === c.region));
        if (here) {
          const at = this.g.d.wave ? undefined : this.g.area.anchors.waves;
          const spot = at ? { area: c.area, x: at.x, y: at.y, label: here.layout.endsWith("arena") ? "the arena" : "the wave room" } : null;
          return { text: sentence(`${what} ${inPlace(k.regionName(here.id))}${progressOf(progress, o.n)}`), reason: "", spot };
        }
        const r = waves.find((x) => this.waveAreasLeft(x.id)) ?? waves[0]!;
        return this.reachRegion(r.id, sentence(`${what} ${inPlace(k.regionName(r.id))}${progressOf(progress, o.n)}`));
      }
      case "choice":
        return this.setFlag(o.ref);
      case "defend": {
        const p = c.nearest(this.alive(o.ref, "object"));
        if (!p) return null;
        const name = definite(k.objectName(p));
        // Time counts only while enemies attack it (logic/defend.ts), so the count shows once it has begun.
        return this.go({ text: sentence(`Protect ${name} ${c.where(p.area, c.pos(p))} for ${o.n} ${o.n === 1 ? "second" : "seconds"}${progress > 0 ? progressOf(progress, o.n) : ""}`), reason: "", spot: this.spot(p, name) });
      }
      case "clear": {
        const foes = k.regions.get(o.ref)?.enemies.map((e) => e.enemy) ?? [];
        // A boss a later stage of the mission fights, and what he summons, are not part of this clear
        // (logic/quests.ts clearSpares): neither counted nor pointed at, so the step does not flip to him.
        const spare = clearSpares(this.g, q);
        const skip = new Set<number>();
        let left = 0;
        if (c.region === o.ref) {
          for (const e of this.g.d.state.entities as Entity[]) {
            if (e.kind !== "enemy" || !e.alive || e.gone || e.team !== Team.Hostile) continue;
            if (sparedFoe(this.g, spare, e)) skip.add(e.id);
            else left++;
          }
        }
        const text = `Defeat every enemy ${inPlace(k.regionName(o.ref))}${left ? ` (${left} left)` : ""}`;
        const plan = this.hunt(foes, 0, o.ref, "", () => text, skip);
        if (plan) return plan;
        // Otherwise a region is clear only once its boss is down too. With the others gone the boss is
        // the step, said by name: "every enemy" with nobody left to point at tells the player nothing.
        const boss = k.regions.get(o.ref)?.boss;
        const last = boss && !spare.includes(boss) ? this.fight(boss) : null;
        if (last) return last;
        const way = c.region !== o.ref ? this.reachRegion(o.ref, sentence(text)) : null;
        return way ?? { text: sentence(text), reason: "", spot: null };
      }
      default:
        return OBJECTIVE_GUIDES[o.type]?.describe(this, o, q) ?? null;
    }
  }

  /** Does an area of this region still have its waves to come? */
  private waveAreasLeft(region: string): boolean {
    for (const id in this.g.world.areas) if (this.g.world.areas[id]!.regionId === region && !this.g.d.areas[id]?.objs.waves?.done) return true;
    return false;
  }

  /** "Collect 5 Ember Shards in the Pinewood (2 of 5)." and where more come from when none lie around. */
  private collectMany(o: Objective, progress: number): Plan | null {
    const k = this.k;
    const c = this.c;
    const left = Math.max(1, o.n - progress);
    const { spots } = this.copies(o.ref);
    const byRegion = new Map<string, number>();
    for (const p of spots) byRegion.set(c.regionOfPlacement(p), (byRegion.get(c.regionOfPlacement(p)) ?? 0) + 1);
    const nearest = c.nearest(spots);
    const base = `Collect ${itemCount(k, o.ref, o.n)}`;
    if (nearest) {
      const region = c.regionOfPlacement(nearest);
      const there = byRegion.get(region) ?? 0;
      const place = inPlace(k.regionName(region));
      const text = there >= left ? sentence(`${base} ${place}${progressOf(progress, o.n)}`) : `${sentence(`${base}${progressOf(progress, o.n)}`)} ${sentence(`${thereAre(there)} ${place}`)}`;
      return { text, reason: "", spot: this.spot(nearest, itemOne(k, o.ref)) };
    }
    const src = this.acquire(o.ref, o.n);
    return { text: `${sentence(`${base}${progressOf(progress, o.n)}`)}${src ? ` ${src.text}` : ""}`, reason: "", spot: src?.spot ?? null };
  }
}

