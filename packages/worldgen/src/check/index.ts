/**
 * Static checks on a built world, used by the tests and available to
 * @gen/verify: nothing spawns inside solids, areas stay within size limits,
 * anchors exist, and the whole world is completable by a progression search.
 *
 * The progression search plays the game abstractly. From the start anchor it
 * computes what is reachable in each area with the doors that are currently
 * closed, collects what that reach yields (chest, pickup and breakable items
 * with counts, ability items, switch and plate flags, bosses met with their
 * drops, NPC dialogue grants and shop stock), opens every door and exit whose
 * gate is now satisfied (key and item gates by count), enters areas through
 * exits it can use, and repeats until nothing changes. Everything is then
 * judged against that final state, so a door whose only lever is behind it, a
 * key behind its own door, or an item gate whose items come from beyond it
 * all fail.
 */
import type { Action, Area, BuiltWorld, GameSpec, Spawn } from "@gen/spec";
import { isFlying } from "../content";
import { jumper } from "../physics";
import { planWorld, type RegionPlan } from "../plan";
import { objectType, platesReached } from "../top/push";
import { sideInSolid, sideReach, sideTouch, type Reach } from "./side";
import { topInSolid, topReach, topTouch } from "./top";
import { checkOpenWorldAll } from "./open";
import { crossedWays, ownStairs } from "../top/ways";
import { hiddenPeople, peopleAt, peopleAway, peopleSeen } from "../top/people";

export interface CheckIssue {
  area: string;
  /** "seal", "road", "door" and "supply" come from the open-world check (check/open.ts). */
  kind: "size" | "in_solid" | "unreachable" | "missing_anchor" | "exit" | "start" | "seal" | "road" | "door" | "supply" | "hidden" | "away";
  what: string;
}
export interface CheckReport {
  ok: boolean;
  issues: CheckIssue[];
}

export const LIMITS = {
  side: { w: 270, h: 60 },
  sideVertical: { w: 64, h: 200 },
  top: { w: 110, h: 90 },
};

type Gate = { kind: string; ref: string; n: number };
const ON_GROUND = -0.4;

type Touch = (x: number, y: number, far: boolean) => boolean;

/** World progression state. */
export interface Progress {
  items: Map<string, number>;
  abilities: Set<string>;
  flags: Set<string>;
  bosses: Set<string>;
  /** Arrival points per area that the player has used. */
  arrivals: Map<string, { x: number; y: number }[]>;
  /** Final reach per area. */
  touch: Map<string, Touch>;
  collected: Set<string>;
}

export interface ProgressOptions {
  without?: string;
  provenPlates?: boolean;
  blocksHold?: boolean;
  gatedFlags?: boolean;
  onGround?: boolean;
  before?: { quest: string; stage: number };
}

export function checkWorld(spec: GameSpec, world: BuiltWorld): CheckReport {
  if (world.areas.open?.open) return checkOpenWorldAll(spec, world);
  const plan = planWorld(spec);
  const issues: CheckIssue[] = [];
  if (!world.areas[world.startArea]) issues.push({ area: world.startArea, kind: "start", what: "start area missing" });
  else if (!world.areas[world.startArea]!.anchors[world.startAnchor]) issues.push({ area: world.startArea, kind: "start", what: "start anchor missing" });
  const prog = progress(spec, world);
  for (const r of spec.regions) {
    const area = world.areas[r.id];
    if (!area) { issues.push({ area: r.id, kind: "missing_anchor", what: "no area for region" }); continue; }
    issues.push(...staticIssues(spec, world, area, plan.regions.get(r.id)!));
    issues.push(...reachIssues(spec, area, prog));
    issues.push(...peopleIssues(spec, area));
  }
  return { ok: issues.length === 0, issues };
}

const personName = (spec: GameSpec, id: string) => spec.npcs.find((n) => n.id === id)?.name ?? id;

export function hiddenIssues(spec: GameSpec, area: Area): CheckIssue[] {
  return hiddenPeople(area, spec).map((p): CheckIssue => ({ area: area.id, kind: "hidden", what: `${personName(spec, p.spawn.ref)} at ${p.spawn.x},${p.spawn.y} is ${Math.round(p.share * 100)}% covered by ${[...new Set(p.by)].join(", ")}` }));
}

function peopleIssues(spec: GameSpec, area: Area): CheckIssue[] {
  const hidden = peopleSeen(spec) ? hiddenIssues(spec, area) : [];
  const away = peopleAt(spec) ? peopleAway(area, spec) : [];
  return [
    ...hidden,
    ...away.map((p): CheckIssue => ({ area: area.id, kind: "away", what: `${personName(spec, p.spawn.ref)} stands ${Math.round(p.tiles)} tiles from ${p.at}, the place the game names` })),
  ];
}

/** Issues for one area, under the progression of the whole world. */
export function checkArea(spec: GameSpec, world: BuiltWorld, area: Area, rp: RegionPlan): CheckIssue[] {
  return [...staticIssues(spec, world, area, rp), ...reachIssues(spec, area, progress(spec, world))];
}

export const staticIssuesOf = (spec: GameSpec, world: BuiltWorld, area: Area, rp: RegionPlan): CheckIssue[] => staticIssues(spec, world, area, rp);
export const reachIssuesOf = (spec: GameSpec, area: Area, prog: Progress): CheckIssue[] => reachIssues(spec, area, prog);

function staticIssues(spec: GameSpec, world: BuiltWorld, area: Area, rp: RegionPlan): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const add = (kind: CheckIssue["kind"], what: string) => issues.push({ area: area.id, kind, what });
  const lim = area.view === "top" ? LIMITS.top : area.layout === "side_vertical" ? LIMITS.sideVertical : LIMITS.side;
  if (area.w > lim.w || area.h > lim.h) add("size", `${area.w}x${area.h} exceeds ${lim.w}x${lim.h}`);
  if (area.tiles.length !== area.w * area.h || area.mat.length !== area.w * area.h) add("size", "grid length mismatch");
  for (const e of area.exits) {
    const dest = world.areas[e.toArea];
    if (!dest) add("exit", `exit ${e.id} to missing area ${e.toArea}`);
    else if (!dest.anchors[e.toAnchor]) add("missing_anchor", `${e.toArea} lacks ${e.toAnchor}`);
    if (!area.anchors[`to:${e.toArea}`]) add("missing_anchor", `to:${e.toArea}`);
  }
  for (const l of rp.region.landmarks) if (!area.anchors[l.id]) add("missing_anchor", `landmark ${l.id}`);
  if (ownStairs(spec)) for (const c of crossedWays(area)) add("exit", `the way from ${c.from} to ${c.to} runs through another exit`);
  if (rp.region.boss && !area.anchors.boss) add("missing_anchor", "boss");
  for (const s of area.spawns) if ((area.view === "side" ? sideInSolid : topInSolid)(area, s)) add("in_solid", `${s.kind} ${s.ref} (${s.uid}) at ${s.x},${s.y}`);
  return issues;
}

function reachIssues(spec: GameSpec, area: Area, prog: Progress): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const add = (what: string) => issues.push({ area: area.id, kind: "unreachable", what });
  const touch = prog.touch.get(area.id);
  if (!touch) { add("area never entered"); return issues; }
  const flyingIds = new Set(spec.enemies.filter(isFlying).map((e) => e.id));
  for (const s of area.spawns) {
    const far = (s.kind === "enemy" && flyingIds.has(s.ref)) || s.kind === "boss";
    if (!touch(s.x, s.y, far)) add(`${s.kind} ${s.ref} (${s.uid}${s.objectType ? " " + s.objectType : ""}) at ${s.x},${s.y}`);
  }
  for (const [name, p] of Object.entries(area.anchors)) {
    if (name.startsWith("wave_spawn:")) continue;
    if (!touch(p.x, p.y, name === "boss")) add(`anchor ${name} at ${p.x},${p.y}`);
  }
  for (const e of area.exits) if (!exitTouched(area, e.rect, touch)) add(`exit to ${e.toArea}`);
  return issues;
}

function exitTouched(area: Area, r: { x: number; y: number; w: number; h: number }, touch: Touch): boolean {
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (touch(x + 0.5, area.view === "side" ? y + 1 : y + 0.5, false)) return true;
  return false;
}

/** Doors block their cells; other gated objects (altars, portals) only refuse to work. */
export function isDoorSpawn(spec: GameSpec, s: Spawn): boolean {
  if (s.kind !== "object") return false;
  if (s.objectType) return s.objectType === "door";
  return spec.objects.find((o) => o.id === s.ref)?.type === "door";
}

/** Run the abstract playthrough to a fixed point. */
export function progress(spec: GameSpec, world: BuiltWorld, opts: ProgressOptions = {}): Progress {
  const { without, before } = opts;
  const unpaid = new Set(before ? [before.quest] : []);
  for (const id of unpaid) {
    const next = spec.quests.find((q) => q.id === id)?.next;
    if (next) unpaid.add(next);
  }
  const waitsFor = (r: GameSpec["rules"][number]) => {
    if (!before || !unpaid.has(r.ref)) return false;
    if (r.on === "quest_stage" && r.ref === before.quest) return (r.n || 1) > before.stage;
    return r.on === "quest_stage" || r.on === "quest_done" || (r.on === "quest_started" && r.ref !== before.quest);
  };
  const waitsAt = (q: GameSpec["quests"][number]) => unpaid.has(q.id) ? (q.id === before!.quest ? before!.stage : 0) : (without ? q.stages.findIndex((s) => s.objective.ref === without) : -1);
  const itemDef = new Map(spec.items.map((i) => [i.id, i]));
  const items = new Map<string, number>();
  const abilities = new Set<string>(spec.player.abilities);
  const flags = new Set<string>();
  const bosses = new Set<string>();
  const gain = (id: string, n = 1) => {
    if (id === without) return;
    items.set(id, (items.get(id) ?? 0) + n);
    const it = itemDef.get(id);
    if (it?.kind === "ability" && it.ref) abilities.add(it.ref);
  };
  const apply = (acts: Action[]) => {
    for (const a of acts) {
      if (a.do === "give_item" && a.ref) gain(a.ref, Math.max(1, a.n));
      else if (a.do === "set_flag" && a.ref) flags.add(a.ref);
      else if (a.do === "grant_ability" && a.ref) abilities.add(a.ref);
    }
  };
  for (const it of spec.player.items) gain(it.item, it.n);
  // Rules and quest rewards fire on events this search does not model; treat their grants as available.
  for (const r of spec.rules) if ((!without || r.ref !== without) && !waitsFor(r)) apply(r.do);
  for (const q of spec.quests) {
    const waits = waitsAt(q);
    if (waits < 0) apply(q.rewards);
    for (const s of waits < 0 ? q.stages : q.stages.slice(0, waits)) apply(s.then);
  }

  // Flags that something in the world can set; a gate on a flag nothing sets is a spec fault, not geometry.
  const flagSources = new Set<string>();
  for (const a of Object.values(world.areas)) for (const s of a.spawns) if (s.props?.flag && (!s.props.gate || opts.gatedFlags)) flagSources.add(s.props.flag);
  for (const d of spec.dialogues) for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "set_flag") flagSources.add(a.ref);
  for (const a of [...spec.rules.flatMap((r) => r.do), ...spec.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((s) => s.then)])]) if (a.do === "set_flag") flagSources.add(a.ref);
  const bossSpawned = new Set(Object.values(world.areas).flatMap((a) => a.spawns.filter((s) => s.kind === "boss").map((s) => s.ref)));

  const open = (g: Gate | undefined): boolean => {
    if (!g) return true;
    switch (g.kind) {
      case "key": return (items.get(g.ref) ?? 0) >= 1;
      case "items": return (items.get(g.ref) ?? 0) >= Math.max(1, g.n);
      case "ability": return abilities.has(g.ref);
      case "flag": return flags.has(g.ref) || !flagSources.has(g.ref);
      case "boss": return bosses.has(g.ref) || !bossSpawned.has(g.ref);
      case "quest": return !spec.quests.some((q) => q.id === g.ref && waitsAt(q) >= 0);
      default: return true;
    }
  };

  const arrivals = new Map<string, { x: number; y: number }[]>();
  const addArrival = (areaId: string, p: { x: number; y: number } | undefined) => {
    if (!p) return false;
    const l = arrivals.get(areaId) ?? [];
    if (l.some((q) => q.x === p.x && q.y === p.y)) return false;
    l.push(p);
    arrivals.set(areaId, l);
    return true;
  };
  addArrival(world.startArea, world.areas[world.startArea]?.anchors[world.startAnchor]);

  const heldPlates = new Set<string>();
  if (opts.provenPlates) for (const [id, a] of Object.entries(world.areas)) if (a.view === "top") {
    const reached = platesReached(a, spec);
    for (const s of a.spawns) if (objectType(spec, s) === "pressure_plate" && !reached.has(s.uid)) heldPlates.add(`${id}/${s.uid}`);
  }
  const collected = new Set<string>();
  const touch = new Map<string, Touch>();
  for (let iter = 0; iter < 40; iter++) {
    let changed = false;
    for (const [areaId, points] of arrivals) {
      const area = world.areas[areaId];
      if (!area) continue;
      const closed = new Set(area.spawns.filter((s) => s.props?.gate && isDoorSpawn(spec, s) && !open(s.props.gate)).map((s) => s.uid));
      const t = reachUnion(spec, area, abilities, closed, points, opts);
      touch.set(areaId, t);
      for (const s of area.spawns) {
        const key = `${areaId}/${s.uid}`;
        if (collected.has(key) || closed.has(s.uid)) continue;
        if (!t(s.x, s.y, s.kind === "boss")) continue;
        if (s.props?.gate && !isDoorSpawn(spec, s) && !open(s.props.gate)) continue;
        collected.add(key);
        changed = true;
        const giver = s.kind === "pickup" || (s.kind === "object" && (s.objectType === "chest" || s.objectType === "breakable" || s.objectType === "pickup" || ["chest", "breakable", "pickup"].includes(spec.objects.find((o) => o.id === s.ref)?.type ?? "")));
        const item = s.kind === "pickup" ? s.ref : giver ? s.props?.item : undefined;
        if (item) gain(item);
        if (s.props?.flag && (!s.props.gate || opts.gatedFlags) && !heldPlates.has(key)) flags.add(s.props.flag);
        if (s.kind === "boss") {
          bosses.add(s.ref);
          for (const d of spec.bosses.find((b) => b.id === s.ref)?.drops ?? []) gain(d.item);
        }
        if (s.kind === "npc") {
          const npc = spec.npcs.find((n) => n.id === s.ref);
          const dlg = spec.dialogues.find((d) => d.id === npc?.dialogue);
          for (const n of dlg?.nodes ?? []) { apply(n.do); for (const c of n.choices) apply(c.do); }
          for (const sh of npc?.shop ?? []) if (!items.has(sh.item)) gain(sh.item);
        }
      }
      for (const e of area.exits) {
        if (!open(e.gate) || !exitTouched(area, e.rect, t)) continue;
        if (addArrival(e.toArea, world.areas[e.toArea]?.anchors[e.toAnchor])) changed = true;
      }
    }
    if (!changed) break;
  }
  return { items, abilities, flags, bosses, arrivals, touch, collected };
}

function reachUnion(spec: GameSpec, area: Area, abilities: Set<string>, closed: Set<string>, points: { x: number; y: number }[], { blocksHold = false, onGround = false }: ProgressOptions): Touch {
  if (area.view === "side") {
    const j = jumper(spec.player, [...abilities].sort());
    const reaches: Reach[] = points.map((p) => sideReach(area, j, { abilities, closed }, p));
    return (x, y, far) => reaches.some((r) => sideTouch(r, x, y, onGround ? ON_GROUND : j.H, far));
  }
  const seen = points.map((p) => topReach(area, { abilities, closed, blocksHold }, p));
  return (x, y, far) => seen.some((s) => topTouch(s, area, x, y, far ? 3 : 1));
}
