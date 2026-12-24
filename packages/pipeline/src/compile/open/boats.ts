import type { Action, GameSpec, Vehicle } from "@gen/spec";

type Fix = (m: string) => void;

export const BOAT_LINE = "The story missions are driven on land";

const LAND = new Set(["car", "fast_car", "heavy", "bike", "cart", "mount"]);

function landRide(spec: GameSpec, fix: Fix): Vehicle {
  const vehicles = spec.vehicles ?? [];
  const targets = new Set(spec.quests.flatMap((q) => q.stages.filter((st) => st.objective.type === "chase" || st.objective.type === "steal").map((st) => st.objective.ref)));
  const own = vehicles.filter((v) => LAND.has(v.kind) && !v.siren && !targets.has(v.id)).sort((a, b) => b.speed - a.speed || a.price - b.price || a.id.localeCompare(b.id))[0];
  if (own) return own;
  let id = "runabout";
  for (let k = 2; vehicles.some((v) => v.id === id); k++) id = `runabout_${k}`;
  const v: Vehicle = {
    id, name: "Runabout", kind: "bike", look: { tags: "small two-seat scooter, bright paint, chrome handlebars" },
    speed: 3, handling: 3, toughness: 2, seats: 2, weapon: "", siren: false, traffic: 0, regions: [], price: 0,
  } as Vehicle;
  spec.vehicles = [...vehicles, v];
  fix(`open world: the game had no land vehicle for its missions; added ${id} (a runabout)`);
  return v;
}

export function boatsCarryPlayer(spec: GameSpec): boolean {
  const o = spec.open;
  if (!o || o.layout === "islands" || (o.family !== "city" && o.family !== "both")) return false;
  const boats = new Set((spec.vehicles ?? []).filter((v) => v.kind === "boat").map((v) => v.id));
  if (!boats.size) return false;
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((x) => x.gate)];
  if (gates.some((g) => g?.kind === "vehicle" && (g.ref === "boat" || boats.has(g.ref)))) return false;
  if (boats.has(o.startVehicle)) return true;
  return spec.quests.some((q) => !!q.mission && (q.rewards.some((a) => a.do === "give_vehicle" && boats.has(a.ref))
    || q.stages.some((st) => [...(st.begin ?? []), ...st.then].some((a) => a.do === "give_vehicle" && boats.has(a.ref))
      || (st.objective.type === "drive" && (st.objective.ref === "boat" || boats.has(st.objective.ref))))));
}

export function settleBoatRides(spec: GameSpec, fix: Fix): void {
  if (!boatsCarryPlayer(spec)) return;
  const o = spec.open!;
  const boats = new Map((spec.vehicles ?? []).filter((v) => v.kind === "boat").map((v) => [v.id, v] as const));
  const ride = landRide(spec, fix);
  const name = (id: string) => boats.get(id)?.name || id;
  fix(`open world: this map is land with water inside its districts and no waterway between them, so a boat cannot be proved on the missions; they use ${ride.name} (${ride.kind}) instead, and the boats stay in the harbours`);
  fix(`${BOAT_LINE}: this engine cannot yet race or time a boat between districts, so the missions use the ${ride.name.replace(/^the\s+/i, "")} instead. The boats stay in the harbours.`);
  if (boats.has(o.startVehicle)) {
    fix(`open world: the player starts with ${ride.name} instead of the boat ${name(o.startVehicle)}`);
    o.startVehicle = ride.id;
  }
  const swapped: string[] = [];
  const swap = (acts: Action[], where: string) => {
    for (const a of acts) {
      if (a.do !== "give_vehicle" || !boats.has(a.ref)) continue;
      a.ref = ride.id;
      if (!swapped.includes(where)) swapped.push(where);
    }
  };
  const anyRide: string[] = [];
  for (const q of spec.quests) {
    if (!q.mission) continue;
    q.stages.forEach((st, si) => {
      swap(st.begin ?? [], q.id);
      swap(st.then, q.id);
      const ob = st.objective;
      if (ob.type === "drive" && (ob.ref === "boat" || boats.has(ob.ref))) {
        ob.ref = "";
        anyRide.push(`${q.id} stage ${si + 1}`);
      }
    });
  }
  if (swapped.length) fix(`open world: missions ${swapped.join(", ")} hand over ${ride.name} instead of a boat`);
  if (anyRide.length) fix(`open world: drives that asked for a boat take any ride (${anyRide.join(", ")})`);
}
