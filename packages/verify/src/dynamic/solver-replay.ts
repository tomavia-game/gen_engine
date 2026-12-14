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
import { buildModel, INF } from "../solver/model";
import { Engine, search, type Node } from "../solver/search";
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
  const engine = new Engine(buildModel(spec));
  for (let i = 1; i < path.length; i++) {
    const node = path[i]!;
    const m = /^talk to (\w+)$/.exec(node.label);
    if (!m) return fail(`cannot play "${node.label}" in the sim`, steps, secs());
    const npc = m[1]!;
    // Only the talk is played here. Anything the solver's closure did on the way after it (a landmark
    // walked onto whose rule takes an item, a rule that fires) the bot may never do, so a path whose
    // closure took something from the bag cannot be played: the claim stands.
    const took = closureTook(engine, path[i - 1]!.s, node.s, npc);
    if (took) return fail(`after "${node.label}" the solver's path loses ${took} on the way, which the sim is not made to do`, steps, secs());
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
 * An item the solver's state after a step holds less of than the talk alone leaves (so an event the
 * closure took on the way consumed it), or "". The talk may branch (conversation variants): only when
 * every variant leaves more than the path holds is the loss the closure's.
 */
function closureTook(engine: Engine, before: S, after: S, npc: string): string {
  const variants = engine.talk(before.clone(), npc);
  let first = "";
  for (const v of variants) {
    let lost = "";
    for (const [item, n] of v.items) {
      if (n >= INF / 2) continue;
      if (after.count(item) < n) { lost = item; break; }
    }
    if (!lost) return "";
    first ||= lost;
  }
  return first;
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
