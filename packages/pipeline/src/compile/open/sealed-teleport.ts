import type { Action, GameSpec, Gate } from "@gen/spec";
import { questsBefore, sealedTeleports } from "@gen/verify";

type Spec = Pick<GameSpec, "quests" | "regions" | "start" | "open" | "objects">;

function freshFlag(s: Spec, base: string): string {
  const text = JSON.stringify(s);
  let id = base;
  for (let k = 2; text.includes(`"${id}"`); k++) id = `${base}_${k}`;
  return id;
}

export function settleSealedTeleports(s: Spec, fix: (m: string) => void): void {
  const found = sealedTeleports(s);
  if (!found.length) return;
  const depth = new Map<string, number>();
  const before = (q: string) => depth.get(q) ?? (depth.set(q, questsBefore(s, q).size), depth.get(q)!);
  const byWay = new Map<string, typeof found>();
  for (const f of found) byWay.set(f.conn, [...(byWay.get(f.conn) ?? []), f]);
  for (const list of byWay.values()) {
    const first = [...list].sort((a, b) => before(a.quest) - before(b.quest) || a.qi - b.qi || a.stage - b.stage)[0]!;
    const from = s.regions.find((r) => r.id === first.from)!;
    const c = from.connections.find((x) => x.to === first.region && x.gate?.kind === "quest" && x.gate.ref === first.gate);
    if (!c) continue;
    const q = s.quests[first.qi]!;
    let gate: Gate;
    let how: string;
    if (first.stage < 0) {
      gate = { kind: "quest", ref: first.quest, n: 1 };
      how = `when you finish ${first.quest} (the mission that takes the player there)`;
    } else {
      const list = /\.then\[\d+\]$/.test(first.path) ? q.stages[first.stage]!.then : q.stages[first.stage]!.begin!;
      const at = Number(/\[(\d+)\]$/.exec(first.path)![1]);
      const flag = freshFlag(s, `${first.region}_way_open`);
      list.splice(at, 0, { do: "set_flag", ref: flag, n: 0, at: "", text: "" } as Action);
      gate = { kind: "flag", ref: flag, n: 1 };
      how = `when ${first.quest} takes the player there (stage ${first.stage + 1})`;
    }
    c.gate = gate;
    for (const o of s.objects) {
      if (o.gate?.kind !== "quest" || o.gate.ref !== first.gate || (o.region !== first.region && o.region !== first.from)) continue;
      if (o.type !== "door" && o.type !== "portal") continue;
      o.gate = { ...gate };
    }
    fix(`the way from ${first.from} to ${first.region} opens ${how}, not when you finish ${first.gate}: the player would be locked in ${first.region}`);
  }
}
