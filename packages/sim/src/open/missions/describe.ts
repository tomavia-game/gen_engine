/**
 * Instructions and targets for the ten open-world objective types, registered into the
 * guide's objective registry (guide/registry.ts). Each says, in one plain sentence built
 * from the game's names, what to do and where, and gives the spot the HUD points at:
 *
 *   escape   "Lose the Harbor Watch: get out of sight and leave the search circle."  (no target)
 *   chase    "Wreck the Syndicate Runner before it reaches Lighthouse Point in Harbor Row."  (the target, live;
 *            "Take down the Syndicate Driver before they reach ..." for a person: the verb is what completes it)
 *   race     "Race to checkpoint 3 of 6."  (the next checkpoint)
 *   escort   "Take Ines Larkspur to Gull Hall in Harbor Row." / "Go back for Ines Larkspur."
 *   steal    "Steal the Courier Van at Pier Four in Harbor Row." then "Drive the Courier Van to Rook's Garage in the Old Quarter."
 *   destroy  "Smash 3 Relay Boxes at Relay Yard in the Cinder Yards (1 of 3)."  (the nearest one left)
 *   gather   "Mine 14 Stones in Stonebarrow Hills (6 so far)."  (the nearest block that drops it, or its district)
 *   craft    "Make a Stone Pick at a Workbench. You need 2 more Stones."  (the nearest station, or none)
 *   build    "Place 10 Plank Walls at Fennick's Clearing (4 so far)."  (the home or the `to` landmark)
 *   drive    "Drive to Palm Gazebo in Palm Heights. Get in a vehicle first."  (the destination; "Ride to ... Get on
 *            a mount first." in a game of mounts: the words follow the vehicle, guide/ride.ts)
 *
 * In guide mode the planner also works back through what the step needs (a tool to mine
 * with, a recipe's inputs and station, the blocks to place).
 */
import { Flag, MISSION, placeInSentence, type Objective } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Entity } from "../../entity";
import { blockDef, canMine, craftPlan, homeSpot, mineVerb, reachableBlock, shutOff, shutWords, sourcesOf, stationSpot, toolItem } from "../../guide/open";
import { openReach } from "../../guide/walk";
import type { Plan, Planner, Spot } from "../../guide/plan";
import { ITEM_SOURCES, OBJECTIVE_GUIDES, QUEST_STARTERS } from "../../guide/registry";
import { itemCount, itemName, itemOne, itemPlural, landmarkName, npcName } from "../../guide/names";
import { rideWords } from "../../guide/ride";

/** Vehicle flags of one that burns or is a burnt wreck: out of the game for every lookup below. */
const DEAD_VEHICLE = Flag.Wrecking | Flag.Wrecked;
import { capitalize, count, definite, indefinite, plural, progressOf, sentence } from "../../guide/words";
import { missions, stageOf } from "./data";
import { missionDeps } from "./deps";
import { isLawFaction } from "./objectives";
import { escortEntity } from "./escort";
import { offerable } from "./offers";
import { beginOf, destroyObjects, destroyVehicles, isVehicleId, landmarkPoint, tagged, thingName, type Point } from "./places";
import { raceGates, raceTier } from "./race";

/** " (6 so far)" once something is done, for counted gathering and building. */
const soFar = (have: number, goal: number) => (goal > 1 && have > 0 ? ` (${Math.min(have, goal)} so far)` : "");

/** "at Pier Four in Harbor Row" for a point near a landmark, else "in Harbor Row". */
function placeOf(p: Planner, pt: Point, landmark = ""): string {
  const c = p.c;
  if (landmark) return atPlace(landmarkName(p.k, landmark), c.where(pt.area, pt));
  const a = p.g.world.areas[pt.area];
  let best = "";
  let bd = 14 * 14;
  for (const poi of a?.open?.pois ?? []) {
    const d = (poi.x - pt.x) ** 2 + (poi.y - pt.y) ** 2;
    if (d < bd) (bd = d), (best = poi.id);
  }
  return best ? atPlace(landmarkName(p.k, best), c.where(pt.area, pt)) : c.where(pt.area, pt);
}

/** "at Relay Yard in the Cinder Yards", but not "at Sorting Shed in Sorting Shed ..." when the place is the building's inside. */
function atPlace(name: string, where: string): string {
  return where.toLowerCase().startsWith(`in ${name.toLowerCase()}`) ? where : `at ${name} ${where}`;
}

/**
 * The name several objects share: "Lamp Sorter" for "Lamp Sorter A" and "Lamp Sorter B";
 * their common leading words, or the first name when they share none.
 */
export function sharedName(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  const words = names.map((n) => n.trim().split(/\s+/));
  const out: string[] = [];
  for (let i = 0; i < words[0]!.length; i++) {
    const w = words[0]![i]!;
    if (!words.every((x) => x[i]?.toLowerCase() === w.toLowerCase())) break;
    out.push(w);
  }
  return out.length ? out.join(" ") : names[0]!;
}

function landmarkSpot(p: Planner, id: string): Spot | null {
  const pt = landmarkPoint(p.g, id);
  return pt ? { ...pt, label: landmarkName(p.k, id) } : null;
}

function liveSpot(p: Planner, e: Entity, label: string): Spot {
  return { area: p.g.area.id, x: e.x, y: e.y, entity: e.id, label };
}

/**
 * The live entity a stage tracks for a ref: its own spawn first, else the nearest of that
 * ref. When the stage's begin actions spawn that ref, only that spawn counts: before it
 * exists (the offer card, a begin waiting for its area) a parked world vehicle of the same
 * kind elsewhere is not the target, and the caller names the place the begin puts it.
 */
function trackedEntity(p: Planner, q: QuestData | null, ref: string, kinds: string[]): Entity | undefined {
  const g = p.g;
  // A burning vehicle or a burnt wreck is no longer the thing to get back to or to wreck (Flag.Wrecking, Flag.Wrecked).
  if (q) for (const e of tagged(g, q.id)) if (e.ref === ref && e.alive && kinds.includes(e.kind) && !(e.flags & DEAD_VEHICLE)) return e;
  if (q && beginOf(p.k.quests.get(q.id)?.stages[q.stage]?.begin, ref)?.at) return undefined;
  let best: Entity | undefined;
  let bd = Infinity;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.ref !== ref || !e.alive || e.gone || !kinds.includes(e.kind) || e.flags & DEAD_VEHICLE) continue;
    const d = (e.x - p.c.px) ** 2 + (e.y - p.c.py) ** 2;
    if (d < bd) (bd = d), (best = e);
  }
  return best;
}

/** Where a stage's begin action puts a thing (before it has spawned, or on the offer card). */
function beginSpot(p: Planner, q: QuestData | null, ref: string, label: string): { spot: Spot; at: string } | null {
  if (!q) return null;
  const st = p.k.quests.get(q.id)?.stages[q.stage];
  const a = beginOf(st?.begin, ref);
  if (!a?.at) return null;
  const pt = landmarkPoint(p.g, a.at);
  return pt ? { spot: { ...pt, label }, at: a.at } : null;
}

const counter = (p: Planner, q: QuestData | null, key: string) => (q ? stageOf(p.g, q.id)?.c[key] ?? 0 : 0);

function lawName(p: Planner, ref: string): string {
  const g = p.g;
  const id = ref || g.spec.open?.wanted?.faction || g.spec.factions?.find((f) => f.kind === "law")?.id || "";
  const f = g.spec.factions?.find((x) => x.id === id);
  return f ? definite(f.name) : "the pursuit";
}

/* ---------------------------------------------------------- describers */

function escape(p: Planner, o: Objective): Plan {
  const who = lawName(p, o.ref);
  // The law's pursuit is its stars (objectives.ts, escaped): losing them is the instruction.
  if (o.ref && !isLawFaction(p.g, o.ref)) return { text: sentence(`Get out of sight of ${who}`), reason: "", spot: null };
  const n = Math.max(1, o.n);
  const goal = n > 1 ? ` until you are under ${n} stars` : "";
  return { text: sentence(`Lose ${who}${goal}: get out of sight and leave the search circle`), reason: "", spot: null };
}

function chase(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const name = definite(thingName(p.g.spec, o.ref));
  const vehicle = isVehicleId(p.g.spec, o.ref);
  const dest = o.to ? landmarkSpot(p, o.to) : null;
  const until = dest ? ` before ${vehicle ? "it reaches" : "they reach"} ${dest.label} ${p.c.where(dest.area, dest)}` : "";
  // The verb says what completes the stage: a vehicle counts once wrecked, a person once down.
  const text = sentence(`${vehicle ? "Wreck" : "Take down"} ${name}${until}`);
  const e = trackedEntity(p, q, o.ref, ["vehicle", "enemy"]);
  if (e) return { text, reason: "", spot: liveSpot(p, e, name) };
  const at = beginSpot(p, q, o.ref, name);
  return p.go({ text, reason: "", spot: at?.spot ?? dest });
}

function race(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const s = q ? stageOf(p.g, q.id) : undefined;
  const finish = landmarkSpot(p, o.to);
  const n = Math.max(1, o.n);
  if (!s) {
    const start = landmarkSpot(p, o.ref);
    const from = start ? ` from ${start.label}` : "";
    const to = finish ? ` to ${finish.label} ${p.c.where(finish.area, finish)}` : "";
    return p.go({ text: sentence(`Race${from}${to} through ${count(n, "checkpoint")}`), reason: "", spot: start ?? finish });
  }
  const gates = s.gates.length ? s.gates : raceGates(p.g, o, p.g.player, raceTier(p.g, s.quest));
  const i = Math.min(s.c.gate ?? 0, gates.length - 1);
  const pt = gates[i];
  const area = finish?.area ?? p.g.area.id;
  if (!pt) return finish ? { text: sentence(`Race to ${finish.label}`), reason: "", spot: finish } : null;
  if (i >= gates.length - 1 && finish) return { text: sentence(`Race to the finish at ${finish.label}`), reason: "", spot: { area, x: pt.x, y: pt.y, label: finish.label } };
  return { text: sentence(`Race to checkpoint ${i + 1} of ${gates.length}`), reason: "", spot: { area, x: pt.x, y: pt.y, label: `checkpoint ${i + 1}` } };
}

function escort(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const name = npcName(p.k, o.ref);
  const dest = landmarkSpot(p, o.to);
  const e = escortEntity(p.g, o.ref, false);
  if (e && q && stageOf(p.g, q.id) && !counter(p, q, "riding") && Math.hypot(e.x - p.c.px, e.y - p.c.py) > MISSION.escortWait) {
    return { text: sentence(`Go back for ${name}`), reason: `${capitalize(name)} waits when you get too far ahead.`, spot: liveSpot(p, e, name) };
  }
  const to = dest ? ` to ${dest.label} ${p.c.where(dest.area, dest)}` : "";
  return p.go({ text: sentence(`Take ${name}${to}`), reason: "", spot: dest });
}

function steal(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const g = p.g;
  const name = definite(thingName(g.spec, o.ref));
  const dest = landmarkSpot(p, o.to);
  const inIt = missionDeps().vehicle(g)?.ref === o.ref;
  const w = rideWords(g, o.ref);
  if (inIt || counter(p, q, "got")) {
    if (inIt) {
      const to = dest ? ` to ${dest.label} ${p.c.where(dest.area, dest)}` : "";
      return p.go({ text: sentence(`${w.Go} ${name}${to}`), reason: "", spot: dest });
    }
    const e = trackedEntity(p, q, o.ref, ["vehicle"]);
    if (e) return { text: sentence(`Get back ${w.on} ${name} ${placeOf(p, { area: g.area.id, x: e.x, y: e.y })}`), reason: "", spot: liveSpot(p, e, name) };
  }
  const e = trackedEntity(p, q, o.ref, ["vehicle"]);
  if (e) return { text: sentence(`Steal ${name} ${placeOf(p, { area: g.area.id, x: e.x, y: e.y })}`), reason: "", spot: liveSpot(p, e, name) };
  const at = beginSpot(p, q, o.ref, name);
  if (at) return p.go({ text: sentence(`Steal ${name} ${placeOf(p, at.spot, at.at)}`), reason: "", spot: at.spot });
  return p.go({ text: sentence(`Steal ${indefinite(thingName(g.spec, o.ref))}`), reason: "", spot: null });
}

function destroy(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const g = p.g;
  const k = p.k;
  const objs = destroyObjects(g.spec, o.ref);
  const vehicles = destroyVehicles(g.spec, o.ref);
  const n = Math.max(1, o.n);
  const progress = q?.progress ?? 0;
  // The nearest one left: live objects and vehicles, then world spawns not yet broken.
  let best: Spot | null = null;
  let bd = Infinity;
  for (const e of g.d.state.entities as Entity[]) {
    // A vehicle counts once it burns (objectives.ts): the burning one and its wreck are done, not the next target.
    if (!e.alive || e.gone || !(objs.includes(e.ref) || vehicles.includes(e.ref)) || (e.kind === "vehicle" && e.flags & DEAD_VEHICLE)) continue;
    const d = (e.x - p.c.px) ** 2 + (e.y - p.c.py) ** 2;
    if (d < bd) (bd = d), (best = liveSpot(p, e, definite(e.kind === "vehicle" ? thingName(g.spec, e.ref) : g.spec.objects.find((x) => x.id === e.ref)?.name ?? "it")));
  }
  if (!best) {
    const list = objs.flatMap((id) => p.alive(id, "object"));
    const pl = p.c.nearest(list);
    if (pl) best = p.spot(pl, definite(k.objectName(pl)));
  }
  const objNames = g.spec.objects.filter((x) => objs.includes(x.id)).map((x) => x.name);
  const one = vehicles.length && !objs.length ? thingName(g.spec, vehicles[0]!) : sharedName(objNames) || o.ref.replace(/_/g, " ");
  const verb = objs.length ? "Smash" : "Wreck";
  const what = n > 1 ? `${n} ${plural(one)}` : definite(one);
  const objDef = g.spec.objects.find((x) => objs.includes(x.id));
  const where = best ? ` ${placeOf(p, best, objDef?.at && landmarkPoint(g, objDef.at) ? objDef.at : "")}` : "";
  return p.go({ text: sentence(`${verb} ${what}${where}${progressOf(progress, n)}`), reason: "", spot: best });
}

function gather(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const g = p.g;
  const k = p.k;
  const n = Math.max(1, o.n);
  const have = q?.progress ?? 0;
  const left = Math.max(1, n - have);
  const blocks = sourcesOf(g.spec, o.ref);
  const what = itemCount(k, o.ref, n);
  if (!blocks.length) {
    // Not mined from the world: whatever else gives it, counted as gathered.
    const src = p.acquire(o.ref, p.c.inv(o.ref) + left);
    return { text: sentence(`Gather ${what}${soFar(have, n)}`), reason: src?.reason ?? "", spot: src?.spot ?? null };
  }
  const ok = blocks.filter((b) => canMine(g, b));
  const use = ok.length ? ok : blocks;
  const b0 = use[0]!;
  if (p.guiding && !ok.length) {
    const b = blocks.reduce((a, x) => (x.tier < a.tier ? x : a));
    const tool = toolItem(g.spec, b.tool, b.tier);
    if (tool) {
      const why = () => `${capitalize(plural(b.name))} need ${itemOne(k, tool)} to mine.`;
      const plan = p.sub(`item:${tool}`, why, () => p.acquire(tool, 1));
      if (plan) return plan;
      // No way to the tool: on a recipe cycle it is made of what it mines (issue #280, a Hatchet of Scrap to chop
      // Scrap). Another source of the item itself (a drop, a shop, a container) is a step the player can take.
      const other = p.sub(`item:${o.ref}`, why, () => p.acquire(o.ref, p.c.inv(o.ref) + left));
      if (other) return other;
    }
  }
  let spot: Spot | null = null;
  if (g.area.open) {
    const hit = reachableBlock(g, new Set(use.map((b) => b.id)), p.c.px, p.c.py);
    if (hit) spot = { area: g.area.id, x: hit.x, y: hit.y, label: indefinite(blockDef(g.spec, hit.block)?.name ?? b0.name) };
  }
  let where = spot ? p.c.where(spot.area, spot) : "";
  if (!spot) {
    // None in sight: the nearest district that grows it.
    const regions = new Set(use.flatMap((b) => b.regions));
    let bd = Infinity;
    for (const aid in g.world.areas) {
      for (const d of g.world.areas[aid]!.open?.districts ?? []) {
        if (!regions.has(d.regionId)) continue;
        const dd = aid === p.c.area ? (d.center.x - p.c.px) ** 2 + (d.center.y - p.c.py) ** 2 : 1e12;
        const far = openReach(g) && shutOff(g, { area: p.c.area, x: p.c.px, y: p.c.py }, { area: aid, ...d.center }) ? dd + 1e13 : dd;
        if (far < bd) (bd = far), (spot = { area: aid, x: d.center.x, y: d.center.y, label: placeInSentence(p.k.regionName(d.regionId)) }), (where = p.c.where(aid, d.center));
      }
    }
  }
  // Nothing found that gets the tool or the item: the stage's own words, with the plain truth of what is missing.
  const low = !ok.length ? blocks.reduce((a, x) => (x.tier < a.tier ? x : a)) : null;
  const lowTool = low ? toolItem(g.spec, low.tool, low.tier) : "";
  const reason = p.guiding && low && lowTool ? `${capitalize(plural(low.name))} need ${itemOne(k, lowTool)} to mine.` : "";
  const own: Plan = { text: sentence(`${mineVerb(b0)} ${what}${where ? ` ${where}` : ""}${soFar(have, n)}`), reason, spot };
  const plan = p.go(own);
  if (plan || !spot || !openReach(g)) return plan;
  const shut = shutWords(p, spot);
  return shut ? p.acquire(o.ref, p.c.inv(o.ref) + left) ?? { ...own, reason: shut, spot: null } : plan;
}

function craft(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const g = p.g;
  const k = p.k;
  const r = g.spec.recipes?.find((x) => x.item === o.ref);
  const n = Math.max(1, o.n);
  const have = q?.progress ?? 0;
  const left = Math.max(1, n - have);
  const what = n > 1 ? itemCount(k, o.ref, n) : itemOne(k, o.ref);
  if (!r) return { text: sentence(`Make ${what}${soFar(have, n)}`), reason: "", spot: null };
  const crafts = Math.ceil(left / r.n);
  const station = r.station ? stationSpot(p, r.station) : null;
  const stationName = blockDef(g.spec, r.station)?.name ?? r.station;
  const at = r.station ? ` at ${station ? `your ${stationName}` : indefinite(stationName)}` : "";
  let text = sentence(`Make ${what}${at}${soFar(have, n)}`);
  // Say what is missing, so the player knows before opening the crafting menu.
  for (const input of r.inputs) {
    const short = input.n * crafts - p.c.inv(input.item);
    if (short > 0) {
      text += ` ${sentence(`You need ${short} more ${short === 1 ? itemName(k, input.item) : itemPlural(k, input.item)}`)}`;
      break;
    }
  }
  if (p.guiding) return craftPlan(p, r, crafts, text);
  // No station placed yet: point at the home, where stations belong.
  return { text, reason: "", spot: station ?? (r.station ? homeSpot(p)?.spot ?? null : null) };
}

function build(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const g = p.g;
  const k = p.k;
  const n = Math.max(1, o.n);
  const have = q?.progress ?? 0;
  const left = Math.max(1, n - have);
  const b = o.ref ? blockDef(g.spec, o.ref) : undefined;
  const name = b?.name ?? "block";
  const site = o.to ? landmarkSpot(p, o.to) : homeSpot(p)?.spot ?? null;
  const at = site ? ` at ${site.label}` : "";
  const what = n > 1 ? `${n} ${plural(name)}` : definite(name);
  const text = sentence(`Place ${what}${at}${soFar(have, n)}`);
  if (p.guiding && b?.item && p.c.inv(b.item) < left) {
    const short = left - p.c.inv(b.item);
    const plan = p.sub(`item:${b.item}`, () => `You need ${short} more ${short === 1 ? itemName(k, b.item) : itemPlural(k, b.item)} to place.`, () => p.acquire(b.item, left));
    if (plan) return plan;
  }
  return p.go({ text, reason: "", spot: site });
}

/**
 * The nearest ride in sight the player may take that a drive stage accepts: their own first, then any they
 * can start. Null when none is in the area (the stage's own line then says a vehicle is needed).
 */
function nearestRide(p: Planner, want: string): Entity | null {
  const g = p.g;
  let best: Entity | null = null;
  let bd = Infinity;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "vehicle" || !e.alive || e.gone || e.ai.drv === "ai") continue;
    const owned = (e.flags & Flag.Owned) !== 0;
    if (!owned && !g.has("hotwire")) continue;
    if (want && e.ref !== want && g.spec.vehicles?.find((x) => x.id === e.ref)?.kind !== want) continue;
    // One's own ride counts as nearer than a stranger's: a person walks back to their car.
    const d = Math.sqrt((e.x - p.c.px) ** 2 + (e.y - p.c.py) ** 2) + (owned ? 0 : 12);
    if (d < bd) (bd = d), (best = e);
  }
  return best;
}

function drive(p: Planner, o: Objective): Plan | null {
  const dest = landmarkSpot(p, o.to);
  const to = dest ? ` to ${dest.label} ${p.c.where(dest.area, dest)}` : "";
  const v = missionDeps().vehicle(p.g);
  const kindOk = !!v && (!o.ref || v.kind === o.ref || v.ref === o.ref);
  const w = rideWords(p.g, o.ref);
  const need = indefinite(o.ref ? o.ref.replace(/_/g, " ") : w.noun);
  const text = sentence(`${w.Go}${to}`) + (kindOk ? "" : ` ${sentence(`${w.getIn} ${need} first`)}`);
  // On foot, the next step is the ride itself: the guide points at one the player may take, not at a
  // destination they cannot reach the way the stage wants.
  if (!kindOk && !v && p.guiding && p.g.area.open) {
    const ride = nearestRide(p, o.ref);
    if (ride) {
      const name = definite(thingName(p.g.spec, ride.ref));
      const rw = rideWords(p.g, ride.ref);
      const plan: Plan = { text: sentence(`${rw.getIn} ${name} ${placeOf(p, { area: p.g.area.id, x: ride.x, y: ride.y })}`), reason: sentence(`The ${w.trip}${to} needs ${need}`), spot: liveSpot(p, ride, name) };
      return p.withHow(plan, "drive", name);
    }
  }
  return p.go({ text, reason: "", spot: dest });
}

/* ------------------------------------------------------------- starters */

/**
 * An item an active stage's begin actions will put at a place in another area: the
 * actions wait until the player is in that area (a giver inside a building hands out a
 * stage whose item lies at the building's door), so the way there is the way to the item.
 */
function pendingSpawn(p: Planner, item: string): Plan | null {
  const g = p.g;
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const s = stageOf(g, q.id);
    if (!s?.pending) continue;
    const st = g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage];
    const a = st?.begin?.find((x) => x.do === "spawn_item" && x.ref === item && x.at);
    if (!a) continue;
    const spot = landmarkSpot(p, a.at);
    if (!spot || spot.area === g.area.id) continue;
    return p.go({ text: sentence(`Go to ${spot.label} for ${itemOne(p.k, item)}`), reason: "", spot });
  }
  return null;
}

/** A mission starts at its giver (or its place) once its requirements hold. */
function startMission(p: Planner, quest: string): Plan | null {
  const g = p.g;
  const qd = p.k.quests.get(quest);
  const ms = qd?.mission;
  if (!qd || !ms) return null;
  if (!offerable(g, qd)) {
    for (const r of ms.requires) {
      const gate = { kind: r.kind, ref: r.ref ?? "", n: r.n ?? 1 };
      const plan = p.need(gate, qd.title);
      if (plan) return plan;
    }
    return null;
  }
  const active = missions(g).active;
  if (active && active !== quest) {
    // One mission at a time: wanted for what the running mission's own stage needs, this one cannot be taken.
    if (p.isPlanning(active)) return null;
    const other = p.questDone(active);
    if (other) return other;
  }
  const reason = `${ms.giver ? `${capitalize(npcName(p.k, ms.giver))} offers` : "This starts"} ${qd.title}.`;
  if (ms.giver) {
    const plan = p.talk(ms.giver);
    if (plan) {
      if (!plan.reason) plan.reason = reason;
      return plan;
    }
  }
  if (ms.at) {
    const s = landmarkSpot(p, ms.at);
    if (s) return p.go({ text: sentence(`Go to ${s.label} ${p.c.where(s.area, s)}`), reason, spot: s });
  }
  return null;
}

let registered = false;

export function registerMissionGuides(): void {
  if (registered) return;
  registered = true;
  OBJECTIVE_GUIDES.escape = { describe: (p, o) => escape(p, o), target: () => null };
  OBJECTIVE_GUIDES.chase = { describe: chase };
  OBJECTIVE_GUIDES.race = { describe: race };
  OBJECTIVE_GUIDES.escort = { describe: escort };
  OBJECTIVE_GUIDES.steal = { describe: steal };
  OBJECTIVE_GUIDES.destroy = { describe: destroy };
  OBJECTIVE_GUIDES.gather = { describe: gather };
  OBJECTIVE_GUIDES.craft = { describe: craft };
  OBJECTIVE_GUIDES.build = { describe: build };
  OBJECTIVE_GUIDES.drive = { describe: (p, o) => drive(p, o) };
  QUEST_STARTERS.push(startMission);
  ITEM_SOURCES.push(pendingSpawn);
}
