import type { Area, BuiltWorld, GameSpec, MapMarker, SimState } from "@gen/spec";
import { doorOpen, gatesOf } from "../../render3d/open/gatePlan";
import { blockKinds } from "./geo";

const kindsCache = new WeakMap<BuiltWorld, string[]>();

export function lockMarkers(world: BuiltWorld, spec: GameSpec, state: SimState, area: Area): MapMarker[] {
  if (!area.open) return [];
  let kinds = kindsCache.get(world);
  if (!kinds) kindsCache.set(world, (kinds = blockKinds(world, spec)));
  const k = kinds;
  const blockIds = world.blocks ?? [];
  const plans = gatesOf(area, (b) => spec.blocks?.find((x) => x.id === blockIds[b]));
  const here = state.areaId === area.id;
  const changed = new Map<number, number>();
  const cells = here ? state.open?.edits.cells ?? [] : [];
  for (let i = 0; i + 2 < cells.length; i += 3) changed.set(cells[i]!, cells[i + 2]!);
  const out: MapMarker[] = [];
  plans.forEach((p, n) => {
    let open = false;
    if (p.kind === "seal") open = p.cells.filter((c) => changed.has(c) && k[changed.get(c)!] !== "seal").length >= Math.min(3, p.cells.length);
    else open = doorOpen(p, here ? state.entities : [], state.flags) ?? false;
    if (open) return;
    out.push({ id: `lock:${n}`, icon: "locked", area: area.id, x: p.x + p.w / 2, y: p.y + p.h / 2, label: p.kind === "bridge" ? "Raised bridge" : p.kind === "seal" ? "Sealed wall" : "Locked door", pin: false });
  });
  return out;
}
