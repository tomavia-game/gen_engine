/**
 * The simplification ladder for open worlds (docs/OPENWORLD.md).
 *
 * The regional steps (repair.ts, fixes.ts) cut regions, rebuild the main quest
 * and rewrite layouts; in an open world that would cut districts, the home and
 * the mission chain. Open worlds take these steps instead, each keeping every
 * district, the home, every story mission and the finale, and the chain of
 * `requires` between them:
 *
 *   trim   side missions and activities that no kept mission requires, custom
 *          behaviours, hidden objects shown
 *   open   every gate but a boss gate opens (district seals included; the
 *          generator then leaves the border open); mission requirements stay
 *   softer bosses one tier softer (counts stay: mined, crafted and bought
 *          items are not in the regional supply model)
 *   sure   the last resort: no stage timers or fail conditions but an escort's
 *          death, calm nights and the lowest heat, so the chain asks only for
 *          its objectives
 *
 * The regional steps layouts, bare, spine and single do not apply to open
 * worlds and are skipped.
 */
import { parseSpec, type GameSpec } from "@gen/spec";
import { pruneDangling } from "../compile/prune";
import { bossFix, openFix, type Fix } from "./fixes";

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));
const finish = (s: GameSpec): GameSpec => {
  pruneDangling(s, () => {});
  return parseSpec(s);
};

/** Missions some kept mission requires, transitively from the story missions and the finale. */
function neededMissions(spec: GameSpec): Set<string> {
  const byId = new Map(spec.quests.map((q) => [q.id, q]));
  const keep = new Set(spec.quests.filter((q) => !q.mission || q.mission.kind === "story" || q.mission.kind === "finale" || q.id === spec.win.ref).map((q) => q.id));
  const todo = [...keep];
  while (todo.length) {
    const q = byId.get(todo.pop()!);
    for (const g of q?.mission?.requires ?? []) {
      if (g.kind === "quest" && byId.has(g.ref) && !keep.has(g.ref)) (keep.add(g.ref), todo.push(g.ref));
    }
  }
  return keep;
}

export const openTrimFix: Fix = {
  name: "trim",
  apply(spec) {
    const s = clone(spec);
    const changes: string[] = [];
    const keep = neededMissions(s);
    const cut = s.quests.filter((q) => !keep.has(q.id));
    if (cut.length) (s.quests = s.quests.filter((q) => keep.has(q.id)), changes.push(`side missions and activities cut: ${cut.map((q) => q.id).join(", ")}`));
    if (s.behaviors.length) (s.behaviors = [], s.enemies.forEach((e) => (e.behavior = "")), changes.push("custom behaviours cut"));
    const hidden = s.objects.filter((o) => o.hidden);
    if (hidden.length) (hidden.forEach((o) => (o.hidden = false)), changes.push(`${hidden.length} hidden objects shown`));
    return { spec: changes.length ? finish(s) : spec, changes };
  },
};

export const openSofterFix: Fix = {
  name: "softer",
  apply(spec) {
    return spec.bosses.length ? bossFix().apply(spec) : { spec, changes: [] };
  },
};

export const openSureFix: Fix = {
  name: "sure",
  apply(spec) {
    const s = clone(spec);
    const changes: string[] = [];
    let timers = 0;
    let fails = 0;
    for (const q of s.quests) for (const st of q.stages) {
      if (st.timer) (delete st.timer, timers++);
      const before = st.fail?.length ?? 0;
      if (st.fail) st.fail = st.fail.filter((f) => f.kind === "npc_dies" && st.objective.type === "escort");
      fails += before - (st.fail?.length ?? 0);
    }
    if (timers) changes.push(`${timers} stage timers removed`);
    if (fails) changes.push(`${fails} fail conditions removed`);
    if (s.open) {
      if (s.open.clock.nights > 0) (changes.push(`nights ${s.open.clock.nights} -> 0`), (s.open.clock.nights = 0));
      if (s.open.wanted.heat > 1) (changes.push(`heat ${s.open.wanted.heat} -> 1`), (s.open.wanted.heat = 1));
    }
    return { spec: changes.length ? finish(s) : spec, changes };
  },
};

export interface LadderStep {
  fix: Fix;
  seeds: number;
  note: string;
  /** Runs even past the deadline, and a pass on it is a last-resort path. */
  final?: boolean;
}

/** The open-world ladder, cheapest first. */
export function openLadderSteps(): LadderStep[] {
  return [
    { fix: openTrimFix, seeds: 2, note: "Leaving out side missions" },
    { fix: openFix, seeds: 2, note: "Opening locked ways" },
    { fix: openSofterFix, seeds: 2, note: "Softening the fights" },
    { fix: openSureFix, seeds: 3, note: "Making a sure path", final: true },
  ];
}
