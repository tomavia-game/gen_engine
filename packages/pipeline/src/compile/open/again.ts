import type { GameSpec, Quest } from "@gen/spec";
import { dropStage } from "./stagedrop";

function before(spec: GameSpec, q: Quest): Quest[] {
  const seen = new Set<string>([q.id]);
  const walk = (x: Quest): Quest[] => (x.mission?.requires ?? []).filter((r) => r.kind === "quest").flatMap((r) => {
    const y = spec.quests.find((z) => z.id === r.ref);
    if (!y || seen.has(y.id)) return [];
    seen.add(y.id);
    return [y, ...walk(y)];
  });
  return walk(q);
}

export function settleCollectedAgain(spec: GameSpec, fix: (m: string) => void): void {
  if (!spec.open) return;
  const leaves = (q: Quest, item: string) =>
    q.stages.some((s) => (s.objective.type === "deliver" && s.objective.ref === item) || [...s.then, ...(s.begin ?? [])].some((a) => a.do === "take_item" && a.ref === item));
  for (const q of spec.quests) {
    if (!q.mission) continue;
    const earlier = before(spec, q);
    for (let si = 0; si < q.stages.length; si++) {
      const o = q.stages[si]!.objective;
      if (o.type !== "collect" || q.stages.length < 2) continue;
      const item = spec.items.find((i) => i.id === o.ref);
      if (item?.kind !== "note") continue;
      if ((spec.recipes ?? []).some((r) => r.inputs.some((x) => x.item === item.id)) || spec.quests.some((x) => x !== q && leaves(x, item.id)) || q.stages.slice(0, si).some((s) => s.objective.type === "deliver" && s.objective.ref === item.id)) continue;
      const had = earlier.find((e) => e.stages.some((s) => s.objective.type === "collect" && s.objective.ref === item.id && s.objective.n >= o.n));
      if (!had) continue;
      dropStage(q, si, { rules: spec.rules, fix, keepBegin: (a) => !(a.do === "spawn_item" && a.ref === item.id) });
      si--;
      fix(`mission ${q.id}: collecting ${item.id} again was met before it began (${had.id} already has the player collect it); dropped`);
    }
  }
}
