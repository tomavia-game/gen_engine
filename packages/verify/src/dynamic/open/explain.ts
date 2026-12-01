/**
 * Plain-words reasons for a stuck open-world bot, for repair: which district the
 * target is in, and which gated crossing into it is still shut.
 */
import { districtAt, type Area, type GameSpec, type SimState } from "@gen/spec";

interface GateInfo {
  kind: string;
  ref: string;
  n: number;
}

function gateOpen(g: GateInfo, st: SimState): boolean {
  switch (g.kind) {
    case "flag": return !!st.flags[g.ref];
    case "quest": return st.quests.find((q) => q.id === g.ref)?.state === "done";
    case "key": case "items": return (st.player.inventory[g.ref] ?? 0) >= Math.max(1, g.n);
    case "ability": return st.player.abilities.includes(g.ref);
    default: return false;
  }
}

/** Why a point of the open area may be out of reach: a shut crossing into its district, in words. */
export function crossingNote(spec: GameSpec, area: Area, st: SimState, fromX: number, fromY: number, x: number, y: number): string {
  if (!area.open) return "";
  const to = districtAt(area, x, y);
  const from = districtAt(area, fromX, fromY);
  if (to === from) return "";
  const name = (id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;
  for (const r of spec.regions) {
    for (const c of r.connections) {
      if (!c.gate) continue;
      const into = c.to === to ? to : r.id === to ? to : "";
      if (!into) continue;
      const g = { kind: c.gate.kind, ref: c.gate.ref ?? "", n: c.gate.n ?? 1 };
      if (gateOpen(g, st)) continue;
      return `the target is in ${name(to)}, and the crossing into it from ${name(r.id === to ? c.to : r.id)} is shut (${g.kind} gate ${g.ref || ""}${g.n > 1 ? ` x${g.n}` : ""})`.replace(/ \)/, ")");
    }
  }
  return `the target is in ${name(to)}; the way from ${name(from)} is blocked`;
}
