/**
 * Static checks on a built world, used by the tests and available to
 * @gen/verify: nothing spawns inside solids, everything is reachable from the
 * arrival point with the abilities held at that point, gates open in an order
 * the player can achieve (lock-and-key), and areas stay within size limits.
 *
 * Gates are solved iteratively: closed doors block, everything reachable is
 * collected (chest and pickup items, ability items, switch flags, bosses
 * met), doors whose gate is now satisfied open, repeat until nothing changes.
 */
import type { Area, BuiltWorld, GameSpec, Spawn } from "@gen/spec";
import { jumper } from "../physics";
import { planWorld, type RegionPlan } from "../plan";
import { sideInSolid, sideReach, sideTouch, type Reach } from "./side";
import { topInSolid, topReach, topTouch } from "./top";

export interface CheckIssue {
  area: string;
  kind: "size" | "in_solid" | "unreachable" | "missing_anchor" | "exit" | "start";
  what: string;
}
export interface CheckReport {
  ok: boolean;
  issues: CheckIssue[];
}

export const LIMITS = {
  side: { w: 260, h: 60 },
  sideVertical: { w: 64, h: 160 },
  top: { w: 110, h: 90 },
};

export function checkWorld(spec: GameSpec, world: BuiltWorld): CheckReport {
  const plan = planWorld(spec);
  const issues: CheckIssue[] = [];
  if (!world.areas[world.startArea]) issues.push({ area: world.startArea, kind: "start", what: "start area missing" });
  else if (!world.areas[world.startArea]!.anchors[world.startAnchor]) issues.push({ area: world.startArea, kind: "start", what: "start anchor missing" });
  for (const r of spec.regions) {
    const area = world.areas[r.id];
    if (!area) { issues.push({ area: r.id, kind: "missing_anchor", what: "no area for region" }); continue; }
    issues.push(...checkArea(spec, world, area, plan.regions.get(r.id)!));
  }
  return { ok: issues.length === 0, issues };
}

export function checkArea(spec: GameSpec, world: BuiltWorld, area: Area, rp: RegionPlan): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const add = (kind: CheckIssue["kind"], what: string) => issues.push({ area: area.id, kind, what });

  const lim = area.view === "top" ? LIMITS.top : area.layout === "side_vertical" ? LIMITS.sideVertical : LIMITS.side;
  if (area.w > lim.w || area.h > lim.h) add("size", `${area.w}x${area.h} exceeds ${lim.w}x${lim.h}`);
  if (area.tiles.length !== area.w * area.h || area.mat.length !== area.w * area.h) add("size", "grid length mismatch");

  // Anchors other areas rely on.
  for (const e of area.exits) {
    const dest = world.areas[e.toArea];
    if (!dest) add("exit", `exit ${e.id} to missing area ${e.toArea}`);
    else if (!dest.anchors[e.toAnchor]) add("missing_anchor", `${e.toArea} lacks ${e.toAnchor}`);
    if (!area.anchors[`to:${e.toArea}`]) add("missing_anchor", `to:${e.toArea}`);
  }
  for (const l of rp.region.landmarks) if (!area.anchors[l.id]) add("missing_anchor", `landmark ${l.id}`);
  if (rp.region.boss && !area.anchors.boss) add("missing_anchor", "boss");

  for (const s of area.spawns) if ((area.view === "side" ? sideInSolid : topInSolid)(area, s)) add("in_solid", `${s.kind} ${s.ref} (${s.uid}) at ${s.x},${s.y}`);

  const arrival = area.anchors.start && (spec.start === area.id || !rp.from) ? area.anchors.start : area.anchors[`from:${rp.from}`] ?? area.anchors.start;
  if (!arrival) { add("missing_anchor", "arrival"); return issues; }

  const solved = solve(spec, area, rp, arrival);
  const flyingIds = new Set(spec.enemies.filter((e) => e.flying || e.archetype === "flyer" || e.archetype === "swarm").map((e) => e.id));
  for (const s of area.spawns) {
    const far = (s.kind === "enemy" && flyingIds.has(s.ref)) || s.kind === "boss";
    if (!solved.touch(s.x, s.y, far)) add("unreachable", `${s.kind} ${s.ref} (${s.uid}${s.objectType ? " " + s.objectType : ""}) at ${s.x},${s.y}`);
  }
  for (const [name, p] of Object.entries(area.anchors)) {
    if (name.startsWith("wave_spawn:")) continue;
    if (!solved.touch(p.x, p.y, name === "boss")) add("unreachable", `anchor ${name} at ${p.x},${p.y}`);
  }
  for (const e of area.exits) {
    const r = e.rect;
    let ok = false;
    for (let y = r.y; y < r.y + r.h && !ok; y++) for (let x = r.x; x < r.x + r.w && !ok; x++) if (solved.touch(x + 0.5, area.view === "side" ? y + 1 : y + 0.5, false)) ok = true;
    if (!ok) add("unreachable", `exit to ${e.toArea}`);
  }
  return issues;
}

interface Solved {
  touch: (x: number, y: number, far: boolean) => boolean;
  abilities: Set<string>;
}

/** Iterate reachability and gate opening to a fixed point. */
export function solve(spec: GameSpec, area: Area, rp: RegionPlan, arrival: { x: number; y: number }): Solved {
  const abilities = new Set(rp.abilities);
  const items = new Set(rp.itemsOnEntry);
  const flags = new Set<string>();
  const bosses = new Set<string>();
  const switchFlags = new Set(area.spawns.map((s) => s.props?.flag).filter((f): f is string => !!f));
  const bossHere = new Set(area.spawns.filter((s) => s.kind === "boss").map((s) => s.ref));
  const doors = area.spawns.filter((s) => s.kind === "object" && s.props?.gate);
  const itemKind = new Map(spec.items.map((i) => [i.id, i]));

  const open = (s: Spawn) => {
    const g = s.props!.gate!;
    switch (g.kind) {
      case "key":
      case "items":
        return items.has(g.ref);
      case "ability":
        return abilities.has(g.ref);
      case "flag":
        return flags.has(g.ref) || !switchFlags.has(g.ref);
      case "boss":
        return bosses.has(g.ref) || !bossHere.has(g.ref);
      default:
        return true;
    }
  };

  let touch: Solved["touch"] = () => false;
  for (let iter = 0; iter < 12; iter++) {
    const closed = new Set(doors.filter((d) => !open(d)).map((d) => d.uid));
    if (area.view === "side") {
      const j = jumper(spec.player, [...abilities].sort());
      const r: Reach = sideReach(area, j, { abilities, closed }, arrival);
      touch = (x, y, far) => sideTouch(r, x, y, j.H, far);
    } else {
      const seen = topReach(area, { abilities, closed }, arrival);
      touch = (x, y, far) => topTouch(seen, area, x, y, far ? 3 : 1);
    }
    let changed = false;
    for (const s of area.spawns) {
      if (closed.has(s.uid)) continue;
      const far = s.kind === "boss";
      if (!touch(s.x, s.y, far)) continue;
      const item = s.kind === "pickup" ? s.ref : s.props?.item;
      if (item && !items.has(item)) {
        items.add(item);
        const it = itemKind.get(item);
        if (it?.kind === "ability" && it.ref) abilities.add(it.ref);
        changed = true;
      }
      if (s.props?.flag && !s.props.gate && !flags.has(s.props.flag)) { flags.add(s.props.flag); changed = true; }
      if (s.kind === "boss" && !bosses.has(s.ref)) { bosses.add(s.ref); changed = true; }
    }
    if (!changed) break;
  }
  return { touch, abilities };
}
