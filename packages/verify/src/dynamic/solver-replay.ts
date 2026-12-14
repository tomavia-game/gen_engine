/**
 * Play the progression solver's softlock path in the sim (round B's detective hotel, 2026-12-14).
 *
 * progress.softlock names an order of play after which, says the solver, a stage can never be
 * completed. When the solver's model of an event differs from the sim's (an item handed in early,
 * say), the claim is wrong, and only playing that order in the sim can tell. This drives the sim
 * along the solver's path: the items the solver's closure picked up between two steps are picked up
 * from their pickups, each "talk to" step is a walk to that person and a talk, and from the end
 * state the guide-following bot tries to complete the named stage (or win). A step it cannot
 * drive (a choice, a boss, a door used by hand) leaves the claim standing: `driven` is false.
 */
import type { BuiltWorld, GameSpec, Sim } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildModel, INF, type Model } from "../solver/model";
import { Engine, initialStates, search, type Node } from "../solver/search";
import type { S } from "../solver/state";
import { DEFAULT_MAX_STATES, softlockNode } from "../progress";
import { Bot } from "./bot";
import { WorldKnowledge } from "./knowledge";

export interface SoftlockReplay {
  /** Every step of the solver's path was played in the sim. */
  driven: boolean;
  /** Driven, and from where the path ends the bot completed the named stage (or won). */
  completed: boolean;
  /** The solver's path, step by step. */
  steps: string[];
  /** Simulated seconds from the start to where the check ended. */
  seconds: number;
  note: string;
}

/** Seconds allowed to walk to one step's target, and for the stage after the path. */
const STEP_SECONDS = 90;
const STAGE_SECONDS = 300;

/**
 * `target` names the stage the claim says is never completed (0-based stage index); without it the
 * check asks for the win.
 */
export function replaySoftlock(spec: GameSpec, world: BuiltWorld, seed: number, target?: { quest: string; stage: number }, given?: Node[]): SoftlockReplay {
  const fail = (note: string, steps: string[] = [], seconds = 0): SoftlockReplay => ({ driven: false, completed: false, steps, seconds, note });
  const path = given ?? softlockPath(spec);
  if (!path) return fail("the solver finds no softlock");
  const steps = path.slice(1).map((n) => n.label);

  const sim = createSim({ spec, world, seed, autostart: true });
  sim.inject({ godMode: true, noTutorial: true });
  sim.drainEvents();
  const bot = new Bot(sim, spec, { seed, hints: { flags: new Set(), steps }, maxBossAttempts: 1, maxDodges: 0, fearless: true });
  const know = new WorldKnowledge(spec, world);
  const secs = () => sim.state.tick / 60;

  // What the solver's closure picked up is handed over here and its pickups taken out of the world.
  const grant = new Grant(sim, know, spec);
  grant.apply(path[0]!.s.items, new Map());
  const model = buildModel(spec);
  // The start's own closure is held to the same rule (only when the path is the solver's own).
  if (!given) {
    const beyond = closureBeyond(model, (e) => initialStates(model, e), path[0]!.s);
    if (beyond) return fail(`at the start ${beyond}, which the sim is not made to do`, steps, secs());
  }
  for (let i = 1; i < path.length; i++) {
    const node = path[i]!;
    const m = /^talk to (\w+)$/.exec(node.label);
    if (!m) return fail(`cannot play "${node.label}" in the sim`, steps, secs());
    const npc = m[1]!;
    // Only the talk is played here. Anything the solver's closure did on the way after it (a landmark
    // walked onto whose rule takes an item, a rule that fires) the bot may never do, so a path whose
    // closure took something from the bag cannot be played: the claim stands.
    const beyond = closureBeyond(model, (e) => e.talk(path[i - 1]!.s.clone(), npc), node.s);
    if (beyond) return fail(`after "${node.label}" ${beyond}, which the sim is not made to do`, steps, secs());
    // A conversation with a choice is a branch of the solver's; the bot's pick may differ, so it is not this path.
    const dlg = spec.npcs.find((x) => x.id === npc)?.dialogue;
    if (spec.dialogues.some((d) => d.id === dlg && d.nodes.some((n) => n.choices.length))) return fail(`${npc}'s conversation has choices`, steps, secs());
    const pl = know.placements(npc, "npc")[0];
    if (!pl) return fail(`${npc} is not placed`, steps, secs());
    let opened = false;
    bot.runUntil(() => {
      for (const e of sim.drainEvents()) if (e.t === "dialogue" && e.state === "open") opened = true;
      if (sim.state.mode === "dialogue") opened = true;
      return opened && sim.state.mode !== "dialogue";
    }, STEP_SECONDS, { kind: "talk", area: pl.area, npc, x: pl.spawn.x, y: pl.spawn.y, why: node.label });
    if (!opened) return fail(`could not talk to ${npc}`, steps, secs());
    grant.apply(node.s.items, path[i - 1]!.s.items);
  }

  const done = () => {
    if (sim.state.mode === "won") return true;
    if (!target) return false;
    const q = sim.state.quests.find((x) => x.id === target.quest);
    return !!q && (q.state === "done" || (q.state === "active" && q.stage > target.stage));
  };
  const r = bot.runUntil(done, STAGE_SECONDS);
  const what = target ? `stage ${target.stage + 1} of ${target.quest}` : "the win";
  return { driven: true, completed: r.ok, steps, seconds: secs(), note: r.ok ? `${what} completed` : `${what} not completed: ${r.reason}` };
}

/**
 * Why a step's closure did more than the step itself, or "" when it did not. The replay plays only
 * the step (a talk) and hands over pickups; anything else the solver's eager closure did after it
 * (a landmark walked onto whose rule closes a gate or takes an item, a rule on an enemy defeated or
 * a wave cleared, a gate opened, a stage passed) the bot may never do, so such a path cannot be
 * played and the claim stands. The step is run alone on a fresh engine, then its closure on another:
 * some variant's closure must reach the path's own state, fire no rule, and change nothing but the
 * items, each held at least as much as the step alone left (an item gained and lost again in the
 * closure fires a rule or opens a gate, both refused).
 */
function closureBeyond(model: Model, step: (e: Engine) => S[], target: S): string {
  const want = target.key();
  let why = "its closure reaches no state the path holds";
  for (const v of step(new Engine(model))) {
    const e = new Engine(model);
    for (const c of e.closure(v.clone())) {
      if (c.key() !== want) continue;
      if (e.union.rules.size) { why = `its closure fires ${[...e.union.rules].map((i) => model.spec.rules[i]?.id ?? i).join(", ")}`; continue; }
      const extra = beyondItems(v, c);
      if (extra) { why = extra; continue; }
      return "";
    }
  }
  return why;
}

/** What differs between two states apart from items gained, or "". */
function beyondItems(before: S, after: S): string {
  const a = before.clone();
  const b = after.clone();
  a.items = new Map();
  b.items = new Map();
  if (a.key() !== b.key()) return "its closure changes more than the items held";
  for (const [item, n] of before.items) if (n < INF / 2 && after.count(item) < n) return `its closure takes ${item}`;
  return "";
}

/** The solver's path from the start to the state progress.softlock reports, or null. */
export function softlockPath(spec: GameSpec): Node[] | null {
  const res = search(buildModel(spec), DEFAULT_MAX_STATES);
  const stuck = softlockNode(res);
  if (stuck < 0) return null;
  const path: Node[] = [];
  for (let n = stuck; n >= 0; n = res.nodes[n]!.parent) path.push(res.nodes[n]!);
  return path.reverse();
}

/**
 * Items the solver's closure gained between two steps that lie on pickups: given to the player and
 * their pickups marked collected (through a save, as a pickup taken in play is), so the bot cannot
 * collect a second copy later. Items from anything else (rewards, rules, conversations) the sim
 * gives by itself, and doors the closure opened the bot opens as it goes.
 */
class Grant {
  private readonly taken = new Set<string>();
  constructor(private readonly sim: Sim, private readonly know: WorldKnowledge, private readonly spec: GameSpec) {}

  apply(now: Map<string, number>, before: Map<string, number>): void {
    const give: Record<string, number> = {};
    const gone: { area: string; uid: string }[] = [];
    for (const [item, n] of now) {
      if (n >= INF / 2) continue;
      let gain = n - (before.get(item) ?? 0);
      for (const ob of this.spec.objects) {
        if (gain <= 0) break;
        if (ob.type !== "pickup" || ob.item !== item || this.taken.has(ob.id)) continue;
        const pl = this.know.placements(ob.id)[0];
        if (!pl?.spawn.uid) continue;
        this.taken.add(ob.id);
        gone.push({ area: pl.area, uid: pl.spawn.uid });
        give[item] = (give[item] ?? this.sim.state.player.inventory[item] ?? 0) + 1;
        gain -= 1;
      }
    }
    if (!gone.length) return;
    this.sim.inject({ items: give });
    const d = JSON.parse(this.sim.save()) as { areas: Record<string, { gone: string[]; objs: object; tiles: object; visited: boolean }>; state: { areaId: string; entities: { uid?: string }[] } };
    for (const g of gone) {
      (d.areas[g.area] ??= { gone: [], objs: {}, tiles: {}, visited: false }).gone.push(g.uid);
      if (d.state.areaId === g.area) d.state.entities = d.state.entities.filter((e) => e.uid !== g.uid);
    }
    this.sim.load(JSON.stringify(d));
    this.sim.drainEvents();
  }
}
