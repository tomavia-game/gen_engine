/**
 * Waves belong to an arena, never to a district (issue #212). Every area of a district carries the district's
 * region (each building's room, and the open world itself from the start district), and the sim starts a region's
 * waves in any area of it: a district with waves turned every building in it into five waves of its enemies, the
 * law's officers among them, so the building the player hid in from the law was never quiet. Compile, the static
 * fixes, the open ladder's settle rung and reverify drop them (wavesFix in stages/repair.ts); verify reports what
 * is left (open.district_waves).
 */
import type { GameSpec } from "@gen/spec";

/** Drop a district's waves: its settings and its waves beat (verify's cleanup drops settings without the beat). */

export function settleDistrictWaves(spec: GameSpec, fix: (m: string) => void): void {
  if (!spec.open) return;
  for (const r of spec.regions) {
    if (r.layout !== "top_open" || (!r.waves && !r.beats.some((b) => b.beat === "waves"))) continue;
    delete r.waves;
    r.beats = r.beats.filter((b) => b.beat !== "waves");
    fix(`region ${r.id}: a district has no waves (every building in it started a wave fight); removed`);
  }
}
