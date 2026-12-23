import type { GameSpec } from "@gen/spec";

export function settleDistrictWaves(spec: GameSpec, fix: (m: string) => void): void {
  if (!spec.open) return;
  for (const r of spec.regions) {
    if (r.layout !== "top_open" || (!r.waves && !r.beats.some((b) => b.beat === "waves"))) continue;
    delete r.waves;
    r.beats = r.beats.filter((b) => b.beat !== "waves");
    fix(`region ${r.id}: a district has no waves (every building in it started a wave fight); removed`);
  }
}
