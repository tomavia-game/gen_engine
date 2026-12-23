import type { GameSpec } from "@gen/spec";
import { specialDoorWays } from "@gen/worldgen";

type Fix = (m: string) => void;

export function settleDistrictsBehind(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const district = (id: string) => spec.regions.find((r) => r.id === id && r.layout === "top_open");
  const doors = specialDoorWays(spec);
  for (const d of spec.regions) {
    if (d.layout !== "top_open" || d.id === spec.start) continue;
    const linked = d.connections.some((c) => district(c.to)) || spec.regions.some((r) => r.layout === "top_open" && r.connections.some((c) => c.to === d.id));
    if (linked) continue;
    for (const r of spec.regions) {
      if (r.layout === "top_open" || !(r.connections.some((c) => c.to === d.id) || d.connections.some((c) => c.to === r.id))) continue;
      const door = doors.find((w) => w.region === r.id);
      const x = door ? spec.regions[door.district] : undefined;
      if (!x || x.id === d.id) continue;
      const gate = r.connections.find((c) => c.to === d.id)?.gate ?? d.connections.find((c) => c.to === r.id)?.gate;
      x.connections.push({ to: d.id, ...(gate ? { gate: structuredClone(gate) } : {}) });
      d.connections.push({ to: x.id });
      fix(`open world: ${d.id} was reached only through ${r.id}, whose door is in ${x.id}, so no way led into it; it now borders ${x.id}${gate ? ` (the crossing opens as the way from ${r.id} did: ${gate.kind} ${gate.ref})` : ""}`);
      break;
    }
  }
}
