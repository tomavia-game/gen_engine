/**
 * G2: map and minimap markers for the systems of docs/FLESHOUT.md that the sim does not
 * mark itself, read from the built world and the state the HUD already has:
 * - doors of the ordinary buildings that can be entered (X1; a point of interest with an
 *   interior keeps its own marker),
 * - secrets already found (X1), so the player sees which corners are done,
 * - companions (L1), following their entity.
 * And one restyle: the sim marks a property with the same icon whether it is for sale or
 * owned; an owned one (not a safehouse) is drawn as "owned" so the legend can tell them apart.
 * Pure: the minimap and the map screen call it every frame.
 */
import type { Area, MapMarker, SimState } from "@gen/spec";
import { chunkGrid, isExplored } from "./geo";

/**
 * `fog`: the explored-chunk bits when the map is fogged (doors in unexplored chunks stay
 * hidden), null when the whole map is known. Doors carry no label: there are dozens, and
 * the legend names the glyph.
 */
export function fleshMarkers(state: SimState, area: Area, fog: Uint8Array | null = null): MapMarker[] {
  const o = state.open;
  const out: MapMarker[] = [];
  if (!o) return out;
  const open = area.open;
  if (open) {
    const { size, cols } = chunkGrid(area);
    open.buildings.forEach((b, i) => {
      if (!b.door || !b.interior || b.poi) return;
      if (fog && !isExplored(fog, Math.floor(b.door.y / size) * cols + Math.floor(b.door.x / size))) return;
      out.push({ id: `door:${i}`, icon: "door", area: area.id, x: b.door.x, y: b.door.y, label: "", pin: false });
    });
    const found = new Set(o.explore?.foundIds ?? []);
    if (found.size) {
      for (const s of open.secrets ?? []) {
        if (s.area === area.id && found.has(s.id)) out.push({ id: `secret:${s.id}`, icon: "secret_found", area: area.id, x: s.x, y: s.y, label: "", pin: false });
      }
    }
  }
  for (const c of o.companions ?? []) {
    const e = state.entities.find((x) => x.id === c.entity);
    if (!e || state.areaId !== area.id) continue;
    out.push({ id: `companion:${c.npc}`, icon: "companion", area: area.id, x: e.x, y: e.y, label: c.name, entity: e.id, pin: false });
  }
  return out;
}

/** The sim's markers with an owned property told apart from one for sale. */
export function restyleMarkers(markers: readonly MapMarker[], state: SimState): MapMarker[] {
  const owned = new Set((state.open?.properties ?? []).filter((p) => p.owned).map((p) => p.name));
  if (!owned.size) return markers as MapMarker[];
  return markers.map((m) => (m.icon === "property" && owned.has(m.label) ? { ...m, icon: "owned" } : m));
}
