/**
 * The fleshed-out tables and settings of an open world (docs/FLESHOUT.md, P2), built after the
 * other open-world tables, with every reference resolved:
 *
 * - `open.explore`, `open.life`, `open.needs` from the plan (or a compiled game's settings),
 *   and the abilities the player starts with;
 * - pedestrians' lines and nerve, armour in a shop, notes' text;
 * - animals (`creatures`), crops and where their seeds come from;
 * - side jobs and places to buy, each at a district landmark of the right kind (one is made
 *   when the district has room), at most one job per district;
 * - companions: named characters who exist, once each, after a mission that exists.
 *
 * What needs the whole spec (event kinds that fit, mission stages that use the new objectives,
 * money for a purchase, acts) is settled afterwards in settle.ts.
 */
import {
  COMPANION_ROLES, CREATURE_KINDS, ECONOMY, JOB_KINDS, available,
  type Block, type Companion, type Creature, type Faction, type GameSpec, type Item, type Landmark, type Npc, type OpenWorld, type Ped, type Property, type Quest, type Region, type SideJob, type Vehicle, type Weapon,
} from "@gen/spec";
import type { Ctx } from "../../logic";
import { clip, int, slug, str, uniq } from "../../../util/text";
import { list, o, titleish, type OpenCtx, type Rec } from "../context";
import { allowed, isWatched, STREET } from "./prepare";
import { SHOP_MAX_OPEN } from "../closure";

export interface FleshWorld {
  player: GameSpec["player"];
  items: Item[];
  npcs: Npc[];
  regions: Region[];
  quests: Quest[];
  peds: Ped[];
  blocks: Block[];
  vehicles: Vehicle[];
  factions: Faction[];
  enemies: GameSpec["enemies"];
  weapons: Weapon[];
  start: string;
  open: OpenWorld;
}

export interface FleshTables {
  creatures: Creature[];
  jobs: SideJob[];
  properties: Property[];
}

const NERVES = new Set(["flee", "fight", "call"]);
/** Most landmarks a region holds (compile registers at most eight per region). */
const MAX_LANDMARKS = 8;

const isDistrict = (r: Region) => r.layout === "top_open" && !!r.district;
export const isStreet = (r: Region | undefined) => !!r?.district && STREET.has(r.district.style) && !r.district.safe;

/**
 * Items the animals of the wild section will give (drops and a herd's produce), resolved to item ids.
 * Settling recipe inputs runs before the animals are built, and must not trade a cooking recipe's raw
 * meat or fish for something else just because the animal that gives it is not built yet.
 */
export function animalGives(oc: OpenCtx, ctx: Ctx, items: Item[], huntOnly = false): string[] {
  const ids = new Set(items.map((i) => i.id));
  const out = new Set<string>();
  for (const c of oc.flesh?.creatures ?? []) {
    // huntOnly: what bringing an animal down gives (no fish, no herd's produce), which the bot can get too.
    if (huntOnly && slug(c.kind, "") === "fish") continue;
    for (const ref of [...list(c.drops).map((d) => d.item), ...(huntOnly ? [] : [c.gives])]) {
      const id = ctx.t.item.resolve(ref, undefined, 0.75);
      if (id && ids.has(id)) out.add(id);
    }
  }
  return [...out];
}

export function buildFlesh(oc: OpenCtx, ctx: Ctx, w: FleshWorld, fix: (m: string) => void): FleshTables {
  const a = allowed(oc);
  const p = oc.plan;
  const raw = oc.flesh;
  const st = oc.streets;
  const set = oc.settings;
  const itemIds = new Set(w.items.map((i) => i.id));
  const item = (ref: unknown, kinds?: string[]) => {
    const id = ctx.t.item.resolve(ref, kinds ? w.items.filter((i) => kinds.includes(i.kind)).map((i) => i.id) : undefined, 0.75);
    return id && itemIds.has(id) ? id : "";
  };

  /* ----------------------------------------------------------- settings */
  const explore = set ? set.explore : p.explore ? { ...p.explore, collectible: "", loot: [] as string[] } : null;
  if (explore) {
    w.open.explore = {
      interiors: int(explore.interiors, 0, 0, 5), roofs: int(explore.roofs, 0, 0, 5), secrets: int(explore.secrets, 0, 0, 5),
      collectible: "", loot: set?.explore ? uniq((set.explore.loot ?? []).map((x) => item(x)).filter(Boolean)) : [],
    };
  }
  const life = set ? set.life : p.life ? { ...p.life, eventKinds: [] as string[] } : null;
  if (life) {
    w.open.life = { talk: !!life.talk, rob: !!life.rob && !!life.talk, events: int(life.events, 0, 0, 5), eventKinds: [], companions: [] };
    // Kinds are settled against the finished spec (settle.ts); a compiled game's kinds are the candidates.
    if (raw) raw.eventKinds = set ? [...(life.eventKinds ?? [])] : undefined;
  }
  const needs = set ? set.needs : p.needs;
  if (needs && (needs.hunger > 0 || needs.warmth > 0)) w.open.needs = { hunger: int(needs.hunger, 0, 0, 5), warmth: int(needs.warmth, 0, 0, 5) };

  /* ---------------------------------------------------------- abilities */
  const abilities = set ? [...(w.open.explore?.roofs ? ["climb"] : [])] : p.abilities;
  for (const ab of abilities) if (!w.player.abilities.includes(ab as never)) w.player.abilities.push(ab as never);

  /* --------------------------------------------------------- bystanders */
  if (w.peds.length && (a.talk || set?.peds?.length)) {
    if (set?.peds) {
      for (const s of set.peds) {
        const ped = w.peds.find((x) => x.id === s.id);
        if (!ped) continue;
        if (s.lines.length) ped.lines = s.lines.map((l) => clip(l, 100)).slice(0, 6);
        if (NERVES.has(s.nerve)) ped.nerve = s.nerve as Ped["nerve"];
      }
    } else {
      const free = [...w.peds];
      for (const t of list(st.talk).slice(0, 8)) {
        const id = ctx.t.ped.resolve(t.who, free.map((x) => x.id), 0.6);
        const ped = (id ? free.find((x) => x.id === id) : undefined) ?? free[0];
        if (!ped) break;
        free.splice(free.indexOf(ped), 1);
        const lines = uniq((Array.isArray(t.lines) ? t.lines : []).map((l) => clip(str(l).replace(/\s+/g, " ").trim(), 100)).filter(Boolean)).slice(0, 4);
        if (lines.length) ped.lines = lines;
        const nerve = slug(t.nerve, "");
        if (NERVES.has(nerve)) ped.nerve = nerve as Ped["nerve"];
      }
    }
  }

  /* -------------------------------------------------------------- notes */
  const finds = list(st.notes).length || str(o(st.collectible).name) ? st : oc.wild;
  for (const n of list(finds.notes)) {
    const id = item(n.name, ["note"]);
    const it = w.items.find((x) => x.id === id);
    if (it && str(n.text)) it.desc = clip(str(n.text).replace(/\s+/g, " ").trim(), 140);
  }
  if (w.open.explore) {
    const col = set?.explore?.collectible ? item(set.explore.collectible, ["collectible"]) : item(o(finds.collectible).name, ["collectible"]);
    if (col && w.open.explore.secrets > 0) w.open.explore.collectible = col;
  }

  /* ------------------------------------------------------------- armour */
  if (a.armor) {
    for (const x of list(st.armor)) {
      const id = item(x.name, ["armor"]);
      if (!id) continue;
      const sellers = w.npcs.filter((n) => n.shop.length);
      if (w.npcs.some((n) => n.shop.some((s) => s.item === id))) continue;
      // The shop named, else the first with room: armour nobody sells could never be worn.
      const named = w.npcs.find((n) => n.id === ctx.t.npc.resolve(x.seller, sellers.map((s) => s.id))) ?? sellers[0];
      const seller = named && named.shop.length < SHOP_MAX_OPEN ? named : sellers.find((n) => n.shop.length < SHOP_MAX_OPEN);
      if (!seller) {
        fix(`armour ${id}: every shop is full; nobody sells it`);
        continue;
      }
      seller.shop.push({ item: id, price: ECONOMY.price[3]! });
      fix(`npc ${seller.id}: sells the armour ${id}`);
    }
  }

  /* ------------------------------------------------------------ animals */
  const districts = w.regions.filter(isDistrict);
  const creatures: Creature[] = [];
  const kinds = new Set<string>(available(CREATURE_KINDS));
  (raw?.creatures ?? []).forEach((c, i) => {
    const id = ctx.t.creature.ids[i]!;
    const kind = slug(c.kind, "prey");
    if (!kinds.has(kind)) return fix(`creature ${id}: kind ${kind} is not one the engine runs; dropped`);
    // Animals keep out of street districts; an empty list means every district without streets.
    const asked = uniq([...(Array.isArray(c.regions) ? c.regions : []), str(c.region)].map((r) => ctx.t.region.resolve(r)).filter(Boolean));
    let regions = asked.filter((r) => districts.some((d) => d.id === r));
    if (kind !== "fish") {
      const off = regions.filter((r) => isStreet(w.regions.find((x) => x.id === r)));
      if (off.length) (regions = regions.filter((r) => !off.includes(r))), fix(`creature ${id}: kept out of street districts ${off.join(", ")}`);
      if (!regions.length && !districts.some((d) => !isStreet(d) && !d.district?.safe)) return fix(`creature ${id}: no district without streets to live in; dropped`);
    }
    const drops = list(c.drops).map((d) => ({ item: item(d.item), n: int(d.n, 1, 1, 8) })).filter((d) => d.item).slice(0, 3);
    if ((kind === "prey" || kind === "fish") && !drops.length) return fix(`creature ${id}: a ${kind} that gives nothing; dropped`);
    const tamable = kind === "herd" || kind === "pet" || kind === "steed";
    // Anything the player can carry and hand over: food, a material, a seed, or berries that heal.
    let food = tamable ? item(c.food, ["food", "material", "seed", "heal"]) : "";
    if (tamable && !food && !(kind === "herd" && (set || isWatched(oc, c)))) {
      food = w.items.find((x) => x.kind === "food")?.id ?? "";
      if (!food) return fix(`creature ${id}: nothing to tame it with; dropped`);
      fix(`creature ${id}: tamed with ${food}`);
    }
    const vehicle = kind === "steed" ? ctx.t.vehicle.resolve(raw?.mounts.get(str(c.name)) ?? c.vehicle) : "";
    const mount = w.vehicles.find((v) => v.id === vehicle && v.kind === "mount");
    if (kind === "steed" && !mount) return fix(`creature ${id}: a steed with no mount to become; dropped`);
    creatures.push({
      id, name: clip(str(c.name) || titleish(id), 40), kind: kind as Creature["kind"], look: { tags: clip(str(c.lookTags) || str(c.look && o(c.look).tags) || str(c.name), 160) },
      regions, abundance: int(c.abundance, 2, 1, 5), hp: int(c.hp, 1, 1, 5), drops, food,
      gives: kind === "herd" ? item(c.gives) : "", vehicle: mount?.id ?? "", bite: kind === "pet" ? int(c.bite, 2, 1, 5) : 0, night: !!c.night,
    });
  });

  /* -------------------------------------------------------------- crops */
  for (const c of raw?.crops ?? []) {
    const bid = ctx.t.block.resolve(c.block, undefined, 0.9);
    const b = w.blocks.find((x) => x.id === bid);
    if (!b) continue;
    const seed = w.items.find((x) => x.kind === "seed" && x.ref === b.id);
    const gives = item(c.gives);
    b.kind = "crop";
    b.solid = false;
    b.abundance = 0;
    b.grow = c.grow;
    // A harvest gives the crop's food and one seed to plant again (the crafting section keeps only the first drop).
    const n = b.drops.find((d) => d.item === gives)?.n ?? 2;
    b.drops = [...(gives ? [{ item: gives, n: set ? n : 2 }] : []), ...(seed ? [{ item: seed.id, n: 1 }] : [])];
    if (!seed) continue;
    if (w.blocks.some((x) => x.kind !== "crop" && x.drops.some((d) => d.item === seed.id)) || w.player.items.some((x) => x.item === seed.id)) continue;
    // The seed comes from somewhere other than its own crop: a wild plant, else the player starts with some.
    const plants = w.blocks.filter((x) => x.kind !== "crop" && x.abundance > 0 && (x.kind === "plant" || x.kind === "soil" || x.kind === "tree"));
    const wid = ctx.t.block.resolve(c.wild, plants.map((x) => x.id), 0.6);
    const wild = plants.find((x) => x.id === wid) ?? plants.find((x) => x.kind === "plant") ?? plants[0];
    if (wild && wild.drops.length < 3) {
      if (!wild.drops.some((d) => d.item === seed.id)) wild.drops.push({ item: seed.id, n: 1 });
    } else if (!w.player.items.some((x) => x.item === seed.id)) {
      w.player.items.push({ item: seed.id, n: 3 });
      fix(`crop ${b.id}: no wild plant drops ${seed.id}; the player starts with some`);
    }
  }

  /* ----------------------------------------------------------------- rod */
  const rod = w.items.find((x) => x.kind === "tool" && x.ref === "rod");
  const crafted = (id: string) => (oc.raw.recipes ?? []).some((r) => ctx.t.item.resolve(r.item, undefined, 0.9) === id);
  if (rod && !crafted(rod.id) && !w.player.items.some((x) => x.item === rod.id)) {
    w.player.items.push({ item: rod.id, n: 1 });
    fix(`item ${rod.id}: nothing makes the rod; the player starts with it`);
  }

  /* ------------------------------------------------- side jobs, property */
  const used = new Set<string>();
  const homeRegion = w.regions.find((r) => r.landmarks.some((l) => l.id === w.open.home))?.id ?? w.start;
  /** A district landmark for a job or a place to buy: the one named, else a new one, else a plain one; null when none. */
  const placeFor = (rec: Rec, poi: "job" | "property", name: string): { region: Region; landmark: Landmark } | null => {
    const named = ctx.t.landmark.resolve(rec.at, undefined, 0.7);
    const region = (named ? districts.find((r) => r.landmarks.some((l) => l.id === named)) : undefined)
      ?? districts.find((r) => r.id === ctx.t.region.resolve(rec.region))
      ?? (poi === "property" ? districts.find((r) => r.id === homeRegion) : undefined)
      ?? districts.find((r) => !(poi === "job" && used.has(r.id)));
    if (!region) return null;
    const busy = new Set(w.npcs.filter((n) => n.region === region.id && n.at).map((n) => n.at));
    const ok = (l: Landmark) => l.id !== w.open.home && !busy.has(l.id) && (!l.poi || l.poi === "landmark" || l.poi === poi || l.poi === "hangout");
    const exact = named ? region.landmarks.find((l) => l.id === named) : undefined;
    // A place to buy that is the home itself (a story that has the player buy the loft they live in) is bought
    // at the home's door, not at a second place of the same name (issue #79).
    const home = poi === "property" && exact?.id === w.open.home;
    if (exact && (exact.poi === poi || ok(exact) || home)) return { region, landmark: exact };
    const lname = clip(str(rec.at) && !named ? titleish(str(rec.at)) : name, 40);
    // A landmark of that name already in the district is that place (one "Drip Loft", not two), unless someone
    // stands there or it is already a place of another trade (a side job, a race start, the safehouse).
    const same = region.landmarks.find((l) => l.name.toLowerCase() === lname.toLowerCase());
    const free = (l: Landmark) => !busy.has(l.id) && !["job", "race_start", "safehouse", "garage", "shop"].includes(l.poi ?? "");
    if (same && (same.poi === poi || ok(same) || (poi === "property" && same.id === w.open.home) || (same.id !== w.open.home && free(same)))) return { region, landmark: same };
    if (region.landmarks.length < MAX_LANDMARKS) {
      const id = ctx.t.landmark.add(slug(lname), lname);
      const l: Landmark = { id, name: lname, tags: poi === "job" ? `${lname.toLowerCase()} with a painted sign` : `${lname.toLowerCase()} with a for sale sign`, poi };
      region.landmarks.push(l);
      fix(`${poi} ${name}: made the landmark ${id} in ${region.id}`);
      return { region, landmark: l };
    }
    const plain = region.landmarks.find(ok);
    return plain ? { region, landmark: plain } : null;
  };

  const jobs: SideJob[] = [];
  const law = w.open.wanted.faction;
  const gangs = w.factions.filter((f) => f.id !== law && f.kind !== "crew" && f.members.length);
  const jobKinds = new Set<string>(available(JOB_KINDS));
  (raw?.jobs ?? []).forEach((j, i) => {
    const id = ctx.t.job.ids[i]!;
    const kind = slug(j.kind, "");
    if (!jobKinds.has(kind)) return fix(`job ${id}: kind ${kind || "(none)"} is not one the engine runs; dropped`);
    const name = clip(str(j.name) || titleish(id), 40);
    let vehicle = ctx.t.vehicle.resolve(j.vehicle);
    let faction = ctx.t.faction.resolve(j.faction);
    let target = ctx.t.enemy.resolve(j.target);
    if (kind === "taxi" && !w.vehicles.some((v) => v.id === vehicle && v.kind === "car")) vehicle = w.vehicles.find((v) => v.kind === "car" && !v.siren)?.id ?? "";
    if (kind === "taxi" && !vehicle) return fix(`job ${id}: a taxi job with no car; dropped`);
    if (kind === "courier" && vehicle && !w.vehicles.some((v) => v.id === vehicle)) vehicle = "";
    if (kind === "vigilante") {
      if (!law) return fix(`job ${id}: vigilante work needs the law; dropped`);
      faction = law;
      const lawMembers = new Set(w.factions.find((f) => f.id === law)?.members ?? []);
      if (!target || lawMembers.has(target)) target = gangs[0]?.members[0] ?? w.enemies.find((e) => !lawMembers.has(e.id))?.id ?? "";
    }
    if (kind === "rampage") {
      if (!gangs.some((g) => g.id === faction)) faction = gangs[0]?.id ?? "";
      if (!faction) return fix(`job ${id}: a rampage needs a gang with members; dropped`);
      target = "";
    }
    if (kind === "bounty") {
      if (!target) target = gangs[0]?.members[0] ?? w.enemies[0]?.id ?? "";
      if (!target) return fix(`job ${id}: a bounty with nobody to hunt; dropped`);
      if (faction && !w.factions.some((f) => f.id === faction)) faction = "";
    }
    if (kind === "taxi" || kind === "courier") faction = "", (target = "");
    if (["vigilante", "bounty", "rampage"].includes(kind) && !w.enemies.length) return fix(`job ${id}: nothing to hunt; dropped`);
    const place = placeFor(j, "job", name);
    if (!place) return fix(`job ${id}: no district has room for its place; dropped`);
    if (used.has(place.region.id)) return fix(`job ${id}: ${place.region.id} already has a side job; dropped`);
    used.add(place.region.id);
    place.landmark.poi = "job";
    jobs.push({ id, name, kind: kind as SideJob["kind"], vehicle, at: place.landmark.id, faction, target, item: kind === "courier" ? item(j.item) : "", pay: int(j.pay, kind === "bounty" || kind === "vigilante" ? 3 : 2, 1, 5), regions: [] });
  });

  const properties: Property[] = [];
  (raw?.properties ?? []).forEach((pr, i) => {
    const id = ctx.t.property.ids[i]!;
    const name = clip(str(pr.name) || titleish(id), 40);
    const place = placeFor(pr, "property", name);
    if (!place || properties.some((x) => x.at === place.landmark.id)) return fix(`property ${id}: no place for it; dropped`);
    // The home keeps what it is (the safehouse the player starts in); any other place shows it is for sale.
    if (place.landmark.id !== w.open.home) place.landmark.poi = "property";
    const vehicle = ctx.t.vehicle.resolve(pr.vehicle);
    properties.push({
      id, name, at: place.landmark.id,
      // The first place is cheap; later ones cost more.
      price: properties.length ? int(pr.price, 3, 1, 5) : int(pr.price, 1, 1, 2),
      income: int(pr.income, 1, 0, 2), safehouse: true, vehicle: w.vehicles.some((v) => v.id === vehicle && !v.siren) ? vehicle : "",
    });
  });

  /* ---------------------------------------------------------- companions */
  if (w.open.life && a.companions) {
    const story = w.quests.filter((q) => q.mission?.kind === "story");
    const rival = ctx.t.npc.resolve(o(oc.story.rival).name ?? oc.story.rival, undefined, 0.8);
    const rawComps = [...list(st.companions), ...(oc.family === "survival" ? list(oc.wild.companions) : [])];
    const roles = new Set<string>(available(COMPANION_ROLES));
    const out: Companion[] = [];
    for (const c of rawComps) {
      if (out.length >= Math.min(4, a.companions)) break;
      const npc = ctx.t.npc.resolve(c.npc, undefined, 0.7);
      if (!npc || !w.npcs.some((n) => n.id === npc) || out.some((x) => x.npc === npc) || npc === rival) continue;
      const role = roles.has(slug(c.role, "")) ? (slug(c.role) as Companion["role"]) : "fighter";
      let weapon = ctx.t.weapon.resolve(c.weapon);
      if (!w.weapons.some((x) => x.id === weapon)) weapon = "";
      // A fighter fights with a melee weapon, a gunner with a gun: the game's own when the one named is missing.
      if (!weapon && role === "gunner") weapon = w.weapons.find((x) => !!x.ammo || x.kind.startsWith("ranged"))?.id ?? "";
      if (!weapon && role === "fighter") weapon = w.weapons.find((x) => x.kind.startsWith("melee"))?.id ?? "";
      const asked = ctx.t.quest.resolve(c.after);
      const after = w.quests.some((q) => q.id === asked) ? asked : (story[Math.min(1, story.length - 1)]?.id ?? "");
      out.push({ npc, role, weapon, after });
    }
    w.open.life.companions = out;
  }

  return { creatures, jobs, properties };
}

/** Loot searched buildings and stashes may hold: ordinary goods, never keys or quest items, most useful first. */
export function lootFor(items: Item[], max = 4): string[] {
  // Placeable blocks (torches, planks) are ordinary goods too, after everything else.
  const rank: Record<string, number> = { heal: 0, consumable: 1, ammo: 2, food: 3, currency: 4, material: 5, block: 6 };
  return items.filter((i) => i.kind in rank).sort((x, y) => rank[x.kind]! - rank[y.kind]!).map((i) => i.id).slice(0, max);
}
