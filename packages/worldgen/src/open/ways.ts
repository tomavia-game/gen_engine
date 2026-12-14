/**
 * How the open-world generator reads the ways into a special region (a dungeon,
 * arena or interior region entered from a district). Written once, here, and read
 * by the generator (pois.ts `specialDoors`) and by verify (the finale seal,
 * `finaleSeal`), so the check judges the door the player actually meets.
 *
 * - One door per special region, in the first district (in spec order of the
 *   `top_open` regions) that names the region or that the region names.
 * - The door's gate is the district side's connection gate only (`into`); a
 *   connection written on the region's side (`back`) places the door but never
 *   gates it, and connections from other districts build nothing.
 * - Portal objects whose text names the region are ways in too, gated by the
 *   object's own gate (the sim's portal checks it before it moves the player).
 */
import type { Gate, GameSpec } from "@gen/spec";

export interface SpecialDoorWay {
  /** The special region. */
  region: string;
  /** Index in spec.regions of the district its door is built in. */
  district: number;
  /** The district's connection into the region (index in its connections), whose gate the door gets; -1 when only the region names the district. */
  into: number;
  /** The region's connection back to the district; -1 when none. */
  back: number;
  /** The gate the door is built with (absent: the door is open). */
  gate?: Gate;
}

export interface PortalWay {
  region: string;
  /** Index in spec.objects. */
  object: number;
  gate?: Gate;
}

const isDistrict = (r: { layout: string }) => r.layout === "top_open";

/** The door of every special region joined to a district, as the generator builds it. */
export function specialDoorWays(spec: Pick<GameSpec, "regions">): SpecialDoorWay[] {
  const out: SpecialDoorWay[] = [];
  const districts = spec.regions.map((r, i) => ({ r, i })).filter((x) => isDistrict(x.r));
  for (const r of spec.regions) {
    if (isDistrict(r)) continue;
    for (const d of districts) {
      const into = d.r.connections.findIndex((c) => c.to === r.id);
      const back = r.connections.findIndex((c) => c.to === d.r.id);
      if (into < 0 && back < 0) continue;
      const gate = into >= 0 ? d.r.connections[into]!.gate : undefined;
      out.push({ region: r.id, district: d.i, into, back, ...(gate ? { gate } : {}) });
      break;
    }
  }
  return out;
}

/** Portal objects into a region, with their gates. */
export function portalWays(spec: Pick<GameSpec, "objects">, region: string): PortalWay[] {
  const out: PortalWay[] = [];
  spec.objects.forEach((o, i) => {
    if (o.type === "portal" && o.text === region && o.region !== region) out.push({ region, object: i, ...(o.gate ? { gate: o.gate } : {}) });
  });
  return out;
}
