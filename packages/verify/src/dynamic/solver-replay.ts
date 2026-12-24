import type { BuiltWorld, GameSpec, Sim } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildModel, INF, type Model } from "../solver/model";
import { Engine, initialStates, search, type Node } from "../solver/search";
import type { S } from "../solver/state";
import { DEFAULT_MAX_STATES, softlockNode } from "../progress";
import { Bot } from "./bot";
import { WorldKnowledge } from "./knowledge";

export interface SoftlockReplay {
  driven: boolean;
  completed: boolean;
  steps: string[];
  seconds: number;
  note: string;
}

const STEP_SECONDS = 90;
const STAGE_SECONDS = 300;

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

  const grant = new Grant(sim, know, spec);
  grant.apply(path[0]!.s.items, new Map());
  const model = buildModel(spec);
  if (!given) {
    const beyond = closureBeyond(model, (e) => initialStates(model, e), path[0]!.s);
    if (beyond) return fail(`at the start ${beyond}, which the sim is not made to do`, steps, secs());
  }
  for (let i = 1; i < path.length; i++) {
    const node = path[i]!;
    const m = /^talk to (\w+)$/.exec(node.label);
    if (!m) return fail(`cannot play "${node.label}" in the sim`, steps, secs());
    const npc = m[1]!;
    const beyond = closureBeyond(model, (e) => e.talk(path[i - 1]!.s.clone(), npc), node.s);
    if (beyond) return fail(`after "${node.label}" ${beyond}, which the sim is not made to do`, steps, secs());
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

function beyondItems(before: S, after: S): string {
  const a = before.clone();
  const b = after.clone();
  a.items = new Map();
  b.items = new Map();
  if (a.key() !== b.key()) return "its closure changes more than the items held";
  for (const [item, n] of before.items) if (n < INF / 2 && after.count(item) < n) return `its closure takes ${item}`;
  return "";
}

export function softlockPath(spec: GameSpec): Node[] | null {
  const res = search(buildModel(spec), DEFAULT_MAX_STATES);
  const stuck = softlockNode(res);
  if (stuck < 0) return null;
  const path: Node[] = [];
  for (let n = stuck; n >= 0; n = res.nodes[n]!.parent) path.push(res.nodes[n]!);
  return path.reverse();
}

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
