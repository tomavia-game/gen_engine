/**
 * Reference sites of the open-world tables and settings (V1).
 *
 * `refSites` in ../refs.ts calls `openSites` once per spec; every site added here
 * takes part in the dangling-reference fix, the error report and id renames like
 * any other. Games without the open tables add nothing.
 */
import type { Action, GameSpec, Gate, MissionFailRef } from "@gen/spec";
import type { RefKind, RefSite } from "../refs";

type Holder = Record<string, unknown>;
type Drop = NonNullable<RefSite["drop"]>;

/** The site builders of refSites, handed over so this file adds sites the same way. */
export interface SiteKit {
  site(o: Holder, key: string, path: string, kind: RefKind | null, optional: boolean, extra?: Partial<Pick<RefSite, "region" | "scope" | "drop">>): void;
  push(s: RefSite): void;
  clearDrop(o: Holder, key: string, what: string): Drop;
  removeDrop<T>(arr: T[], i: number, what: string): Drop;
  actions(arr: Action[], path: string, region?: string): void;
  gate(g: Gate | undefined, path: string): void;
}

/** What a stage fail condition's ref names (MISSION_FAILS in vocab.ts). */
export function failKind(kind: MissionFailRef["kind"]): { kind: RefKind | null; optional: boolean } {
  switch (kind) {
    case "npc_dies": return { kind: "npc", optional: false };
    // Empty means the stage's own target or mission vehicle.
    case "target_escapes": return { kind: "enemy_or_vehicle", optional: true };
    case "vehicle_wrecked": return { kind: "vehicle", optional: true };
    case "object_destroyed": return { kind: "object", optional: false };
    case "spotted": return { kind: "faction", optional: false };
    case "left_area": return { kind: "region", optional: false };
    default: return { kind: null, optional: true };
  }
}

export function openSites(spec: GameSpec, kit: SiteKit): void {
  const { site, clearDrop, removeDrop } = kit;
  const ids = (arr: string[], path: string, kind: RefKind, what: string) => arr.forEach((v, i) => kit.push({
    path: `${path}[${i}]`, kind, value: v, optional: false, set: (x) => { arr[i] = x; }, drop: removeDrop(arr, i, what),
  }));

  spec.regions.forEach((r, ri) => {
    if (r.district) site(r.district as Holder, "turf", `regions[${ri}].district.turf`, "faction", true, { drop: clearDrop(r.district as Holder, "turf", "the turf faction") });
  });
  spec.enemies.forEach((e, i) => site(e as Holder, "faction", `enemies[${i}].faction`, "faction", true, { drop: clearDrop(e as Holder, "faction", "the faction") }));
  spec.npcs.forEach((n, i) => site(n as Holder, "faction", `npcs[${i}].faction`, "faction", true, { drop: clearDrop(n as Holder, "faction", "the faction") }));
  spec.weapons.forEach((w, i) => site(w as Holder, "ammo", `weapons[${i}].ammo`, "item", true, { drop: clearDrop(w as Holder, "ammo", "the ammo (the weapon fires without it)") }));

  spec.vehicles?.forEach((v, i) => {
    site(v as Holder, "weapon", `vehicles[${i}].weapon`, "weapon", true, { drop: clearDrop(v as Holder, "weapon", "the mounted weapon") });
    ids(v.regions, `vehicles[${i}].regions`, "region", "the region");
  });
  spec.factions?.forEach((f, i) => {
    const p = `factions[${i}]`;
    ids(f.members, `${p}.members`, "enemy", "the member");
    ids(f.vehicles, `${p}.vehicles`, "vehicle", "the vehicle");
    ids(f.turf, `${p}.turf`, "region", "the turf region");
    ids(f.rivals, `${p}.rivals`, "faction", "the rival");
    f.ranks.forEach((r, ri) => {
      site(r as Holder, "enemy", `${p}.ranks[${ri}].enemy`, "enemy", false);
      site(r as Holder, "vehicle", `${p}.ranks[${ri}].vehicle`, "vehicle", true, { drop: clearDrop(r as Holder, "vehicle", "the rank's vehicle") });
    });
  });
  spec.peds?.forEach((p, i) => ids(p.regions, `peds[${i}].regions`, "region", "the region"));
  spec.blocks?.forEach((b, i) => {
    const p = `blocks[${i}]`;
    b.drops.forEach((d, di) => site(d as Holder, "item", `${p}.drops[${di}].item`, "item", false, { drop: removeDrop(b.drops, di, "the drop") }));
    site(b as Holder, "item", `${p}.item`, "item", true, { drop: clearDrop(b as Holder, "item", "the placing item (the block can no longer be placed)") });
    ids(b.regions, `${p}.regions`, "region", "the region");
  });
  spec.recipes?.forEach((r, i) => {
    const p = `recipes[${i}]`;
    site(r as Holder, "item", `${p}.item`, "item", false);
    r.inputs.forEach((x, xi) => site(x as Holder, "item", `${p}.inputs[${xi}].item`, "item", false));
    site(r as Holder, "station", `${p}.station`, "block", true);
  });

  const o = spec.open;
  if (o) {
    site(o as Holder, "home", "open.home", "landmark", true);
    site(o.wanted as Holder, "faction", "open.wanted.faction", "faction", true);
    site(o as Holder, "startVehicle", "open.startVehicle", "vehicle", true, { drop: clearDrop(o as Holder, "startVehicle", "the start vehicle") });
  }
}
