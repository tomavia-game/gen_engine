import { AMBIENT, type GameSpec, type Quest, type QuestStage, type Vehicle } from "@gen/spec";
import { slug } from "../../util/text";

type Fix = (m: string) => void;

export function worldParksARide(spec: GameSpec): boolean {
  if (spec.open?.startVehicle) return true;
  const vehicles = spec.vehicles ?? [];
  return spec.regions.some((r) => districtParksARide(vehicles, r));
}

function districtParksARide(vehicles: readonly Vehicle[], r: GameSpec["regions"][number]): boolean {
  if (!r.district) return false;
  if (Math.floor((AMBIENT.cars[r.district.traffic] ?? 0) / 2) <= 0) return false;
  return vehicles.some((v) => v.kind !== "boat" && !v.siren && v.traffic > 0 && (!v.regions.length || v.regions.includes(r.id)));
}

function districtWhereItBegins(spec: GameSpec, q: Quest, si: number): GameSpec["regions"][number] | undefined {
  const landmark = (id: string) => spec.regions.find((r) => r.landmarks.some((l) => l.id === id));
  const placeOf = (id: string) => id ? landmark(id) ?? landmark(spec.npcs.find((n) => n.id === id)?.at ?? "") ?? landmark(spec.objects.find((o) => o.id === id)?.at ?? "") : undefined;
  for (let i = si - 1; i >= 0; i--) {
    const o = q.stages[i]!.objective;
    const r = placeOf(o.to) ?? placeOf(o.ref);
    if (r) return r;
  }
  return placeOf(q.mission!.giver) ?? placeOf(q.mission!.at);
}

function beginsWithNoRide(spec: GameSpec, q: Quest, si: number, own: Vehicle): boolean {
  const { ref } = q.stages[si]!.objective;
  if (ref && ref !== own.kind) return false;
  const r = districtWhereItBegins(spec, q, si);
  return !!r?.district && !districtParksARide(spec.vehicles ?? [], r);
}

function rideBefore(spec: GameSpec, q: Quest, si: number): boolean {
  const steeds = new Set((spec.creatures ?? []).filter((c) => c.kind === "steed" && c.vehicle).map((c) => c.id));
  return q.stages.slice(0, si).some((st) =>
    st.objective.type === "drive" || (st.objective.type === "tame" && steeds.has(st.objective.ref))
    || [...(st.begin ?? []), ...st.then].some((a) => a.do === "give_vehicle" || a.do === "spawn_vehicle"));
}

function rideFor(spec: GameSpec, ref: string): Vehicle | undefined {
  const vehicles = (spec.vehicles ?? []).filter((v) => !v.siren && v.kind !== "boat");
  const own = vehicles.find((v) => v.id === ref);
  if (own) return own;
  const pool = ref ? vehicles.filter((v) => v.kind === ref) : vehicles;
  return [...pool].sort((a, b) => a.speed - b.speed || a.price - b.price || a.id.localeCompare(b.id))[0];
}

const spoken = (x: string) => ` ${slug(x, "").replace(/_/g, " ")} `;

function lineNames(st: QuestStage, v: Vehicle): boolean {
  return st.objective.ref === v.id || ((!st.objective.ref || st.objective.ref === v.kind) && spoken(st.text).includes(spoken(v.name)));
}

function opensAtHome(spec: GameSpec, q: Quest): boolean {
  if (q.mission!.requires.length) return false;
  const home = spec.open!.home;
  const giver = spec.npcs.find((n) => n.id === q.mission!.giver);
  return (giver ? giver.at : q.mission!.at) === home;
}

export function settleRides(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const parked = worldParksARide(spec);
  const own = (spec.vehicles ?? []).find((v) => v.id === spec.open!.startVehicle && v.traffic === 0 && v.kind !== "boat");
  if (parked && !own) return;
  for (const q of spec.quests) {
    if (!q.mission) continue;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "drive") return;
      if ((st.begin ?? []).some((a) => a.do === "give_vehicle" || a.do === "spawn_vehicle")) return;
      if (rideBefore(spec, q, si)) return;
      const named = !!own && lineNames(st, own);
      if (parked && (opensAtHome(spec, q) || !(named || beginsWithNoRide(spec, q, si, own!)))) return;
      const v = parked ? own : rideFor(spec, o.ref);
      if (!v) return;
      const calls = (st.begin ?? []).filter((x) => x.do === "call");
      st.begin = [...(st.begin ?? []).filter((x) => x.do !== "call"), { do: "give_vehicle", ref: v.id, n: 1, at: "", text: "" }, ...calls];
      fix(parked && !named
        ? `mission ${q.id} stage ${si + 1}: "${st.text}" begins in a district where no ride is parked; the stage brings ${v.name} beside the player`
        : parked
        ? `mission ${q.id} stage ${si + 1}: "${st.text}" names ${v.name}, the only one in the world, which stands wherever the player left it; the stage brings it beside the player`
        : `mission ${q.id} stage ${si + 1}: no ride stands anywhere in the world (no starting ride, no parked ones); the stage gives ${v.id} beside the player at its start`);
    });
  }
}
