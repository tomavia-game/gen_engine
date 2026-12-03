/** Shared helpers for the city system's tests (not part of the public API). */
import type { GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { openGame, openSpec, place, plain } from "../core/test-helpers";
import { noSpawns } from "../crime/test-helpers";
import { enterVehicle, playerVehicle } from "../vehicles";

/**
 * Salt Marrow with C1 content: a cab rank and a loft for sale in the Old Quarter, five
 * jobs (taxi from the rank, courier from the depot, vigilante from a watch post in the
 * Glass Mile, bounty and rampage from Harbor Row), the loft as property, and a vest of
 * armour sold at Rook's.
 */
export function cityAdditions(s: GameSpec): void {
  const oq = s.regions.find((r) => r.id === "old_quarter")!;
  const mine = new Set(["cab_rank", "quay_loft", "watch_post", "bounty_board", "gull_yard"]);
  for (const r of s.regions) r.landmarks = r.landmarks.filter((l) => !mine.has(l.id));
  oq.landmarks.push({ id: "cab_rank", name: "Gull Cabs", tags: "taxi rank with a striped awning", poi: "job" });
  oq.landmarks.push({ id: "quay_loft", name: "Quay Loft", tags: "narrow loft over a boat shed", poi: "property" });
  const depot = oq.landmarks.find((l) => l.id === "courier_depot")!;
  depot.poi = "job";
  s.regions.find((r) => r.id === "glass_mile")!.landmarks.push({ id: "watch_post", name: "Watch Post", tags: "police notice board under a blue lamp", poi: "job" });
  const hr = s.regions.find((r) => r.id === "harbor_row")!;
  hr.landmarks.push({ id: "bounty_board", name: "Bounty Board", tags: "board of wanted posters by the fish market", poi: "job" });
  hr.landmarks.push({ id: "gull_yard", name: "Gull Yard", tags: "fenced yard of crates under a brass gull sign", poi: "job" });
  s.jobs = [
    { id: "cab_fares", name: "Cab Fares", kind: "taxi", vehicle: "hatchback", at: "cab_rank", faction: "", target: "", item: "", pay: 2, regions: [] },
    { id: "parcels", name: "Parcel Run", kind: "courier", vehicle: "courier_van", at: "courier_depot", faction: "", target: "", item: "", pay: 2, regions: [] },
    { id: "watch_duty", name: "Watch Duty", kind: "vigilante", vehicle: "", at: "watch_post", faction: "harbor_watch", target: "nightjar_thug", item: "", pay: 2, regions: [] },
    { id: "bounties", name: "Bounty Board", kind: "bounty", vehicle: "", at: "bounty_board", faction: "harbor_watch", target: "nightjar_thug", item: "", pay: 3, regions: [] },
    { id: "gull_rampage", name: "Gull Rampage", kind: "rampage", vehicle: "", at: "gull_yard", faction: "brass_gulls", target: "", item: "", pay: 1, regions: [] },
  ];
  s.properties = [{ id: "quay_loft", name: "Quay Loft", at: "quay_loft", price: 1, income: 1, safehouse: true, vehicle: "sedan" }];
  s.items.push({ id: "vest", name: "Kevlar Vest", kind: "armor", look: s.items[1]!.look, desc: "Takes hits before you do.", ref: "", n: 2 });
  s.npcs.find((n) => n.id === "rook_tamsin")!.shop.push({ item: "vest", price: 100 });
}

export function citySpec(mut?: (s: GameSpec) => void): GameSpec {
  return openSpec("open_saltmarrow", true, (s) => {
    // The fixture's own jobs, properties and armour give way to this copy.
    plain(s);
    cityAdditions(s);
    mut?.(s);
  });
}

export function cityGame(mut?: (s: GameSpec) => void, seed = 1): Game {
  const g = openGame(citySpec(mut), { camps: 0 }, seed);
  noSpawns(g);
  return g;
}

/** The door of a landmark in the open area. */
export function door(g: Game, id: string): { x: number; y: number } {
  const poi = g.area.open!.pois.find((p) => p.id === id)!;
  return poi.door ?? poi;
}

/** Teleport the player (and the vehicle they drive) to a point. */
export function teleport(g: Game, x: number, y: number): void {
  const v = playerVehicle(g);
  if (v) {
    v.x = x;
    v.y = y;
    v.vx = v.vy = 0;
  }
  place(g, x, y);
}

/** Get into a vehicle at once. */
export function board(g: Game, v: Entity): void {
  place(g, v.x + 1.5, v.y);
  if (!enterVehicle(g, v, true)) throw new Error("could not board");
}
