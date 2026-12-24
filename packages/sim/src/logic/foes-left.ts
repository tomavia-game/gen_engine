import { SIM_DEFEAT_LEFT, type Action } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { reachedWavesRemain, waveRegions } from "./waves";

function placedLeft(g: Game, ref: string): number {
  let n = 0;
  for (const id in g.world.areas) {
    for (const sp of g.world.areas[id]!.spawns) if (sp.kind === "enemy" && sp.ref === ref && !g.d.areas[id]?.gone.includes(sp.uid)) n++;
  }
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "enemy" && e.ref === ref && e.alive && !e.uid) n++;
  return n;
}

function moreMayCome(g: Game, ref: string): boolean {
  const spec = g.spec;
  const spawns = (acts: readonly Action[]) => acts.some((a) => a.do === "spawn_enemy" && a.ref === ref);
  return (waveRegions(spec).some((r) => r.enemies.some((e) => e.enemy === ref)) && reachedWavesRemain(g))
    || spec.rules.some((r) => spawns(r.do) && !(r.once && g.d.rulesFired.includes(r.id)))
    || spec.quests.some((q) => {
      const at = g.d.quests.find((x) => x.id === q.id);
      return at?.state !== "done" && (spawns(q.rewards) || q.stages.some((st, i) => i >= (at?.stage ?? 0) && spawns(st.then)));
    })
    || spec.dialogues.some((d) => d.nodes.some((n) => spawns(n.do) || n.choices.some((c) => spawns(c.do))))
    || spec.enemies.some((e) => e.minion === ref && placedLeft(g, e.id) > 0)
    || spec.bosses.some((b) => !g.d.bossesDown.includes(b.id) && b.phases.some((p) => p.attacks.some((a) => a.minion === ref)))
    || spec.behaviors.some((b) => b.states.some((s) => [...s.enter, ...s.tick].some((x) => x.do === "spawn_minion" && x.ref === ref)));
}

export function defeatedOf(g: Game, ref: string, n: number, since: number): number {
  const all = g.d.killsBy[ref] ?? 0;
  const done = all - since;
  if (since <= 0 || done >= n || g.spec.open || (g.spec.meta.sim ?? 1) < SIM_DEFEAT_LEFT) return done;
  const left = placedLeft(g, ref);
  return done + left >= n || moreMayCome(g, ref) ? done : Math.min(all, n - left);
}
