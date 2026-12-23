import type { Gate, GameSpec } from "@gen/spec";

export interface SpecialDoorWay {
  region: string;
  district: number;
  into: number;
  back: number;
  gate?: Gate;
}

export interface PortalWay {
  region: string;
  object: number;
  gate?: Gate;
}

const isDistrict = (r: { layout: string }) => r.layout === "top_open";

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

export function portalWays(spec: Pick<GameSpec, "objects">, region: string): PortalWay[] {
  const out: PortalWay[] = [];
  spec.objects.forEach((o, i) => {
    if (o.type === "portal" && o.text === region && o.region !== region) out.push({ region, object: i, ...(o.gate ? { gate: o.gate } : {}) });
  });
  return out;
}
