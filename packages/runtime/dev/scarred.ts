import { scarredArea, type Area, type ScarKind } from "@gen/spec";

export function scarredFor(area: Area, q: URLSearchParams): Area | null {
  const id = q.get("scar");
  if (!id) return null;
  return area.scars?.[id] ? scarredArea(area, [id]) : { ...area, scarred: [id as ScarKind] };
}
