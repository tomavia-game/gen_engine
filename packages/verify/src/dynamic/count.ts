/**
 * Item counts in a built world, in progression order.
 *
 * A fixed point over the areas of a BuiltWorld: from the start anchor, flood
 * the reachable cells with the worldgen's own reachability (closed doors block
 * their cells), take every pickup and every chest, breakable or pickup object
 * in reach (one copy each), meet NPCs, objects, enemies and bosses, then open
 * doors and exits whose gate the held counts satisfy (a key gate consumes one
 * key), and enter the areas behind them. Spec-level sources fire as their
 * place is reached: start items; dialogue actions when an owning NPC is met
 * (every branch, once); rule actions when the trigger is met (once, or without
 * bound for `once: false`); quest `then` and rewards as stages complete, with
 * deliveries consuming what they take; boss drops at chance 1 (once); enemy
 * drops (drops.ts: one copy per drop and enemy, without bound only from enemies
 * that come back, and in open worlds); shops (without bound when the currency
 * is, otherwise what the most money ever held buys). Repeat until nothing changes.
 *
 * Open worlds: a mission is accepted once its giver is met and what it requires is done, and pays
 * its stages' `begin`, `then` and rewards like a quest. Whether a mission itself can be finished is
 * the solver's and the bots' question, so a mission is never a shortfall here.
 *
 * What remains closed at the fixed point, with the count held at that moment,
 * is a shortfall: an `items` gate the player stands before with too few
 * copies, or a collect or deliver stage the quest is waiting on.
 *
 * By default the count asks whether any order of play gets there, so it is
 * generous twice over: deliveries wait until nothing else can change (a player
 * may hold copies back, pass a gate, and hand them over later), and every
 * branch of a dialogue choice fires. With `strict`, it plays the way a player
 * following the quests does: a delivery is handed over as soon as its stage
 * asks for it, and of a choice between several committing branches only what
 * every branch gives counts. A requirement short only under `strict` can be
 * met, but only by holding a delivery back or by one particular choice.
 */
import { Tile, type Action, type Area, type BuiltWorld, type GameSpec, type Spawn } from "@gen/spec";
import { jumper } from "@gen/worldgen/physics";
import { sideReach, sideTouch } from "@gen/worldgen/check/side";
import { topReach, topTouch } from "@gen/worldgen/check/top";
import { playerHitDamage } from "../fairness";
import { GIVING_OBJECTS } from "../supply";
import { flagUses } from "../dialogue";
import { forEachActionList } from "../view";
import { enemyDrops, siegeDrops, spawnedAs, unlistedWaves, type Drop } from "./drops";

export interface Shortfall {
  kind: "gate" | "collect" | "deliver";
  item: string;
  need: number;
  /** Copies held when the requirement is met in play order (the fixed point). */
  have: number;
  /** Where the held copies came from at that point: region id or spec source, with counts. */
  heldFrom: Map<string, number>;
  /** Spec path of the count (a gate's n or an objective's n). */
  path: string;
  /** Human place: "door hollow_door in dewdrop_meadow", "quest lantern_post stage 6". */
  where: string;
  region: string;
}

export interface CountResult {
  /** Copies placed in the world per item, per region (reachable or not). */
  placed: Map<string, Map<string, number>>;
  /** Copies the spec adds in play (start items, actions, guaranteed boss drops), per item. */
  specFinite: Map<string, number>;
  /** Highest count held at any point, per item; Infinity when renewable. */
  peak: Map<string, number>;
  renewable: Set<string>;
  usual: Map<string, number>;
  fromEnemies: Map<string, number>;
  shortfalls: Shortfall[];
  /** Areas the fixed point entered. */
  entered: Set<string>;
  /** NPCs met, and gates (door uid or exit id) still closed at the fixed point, with their gate. */
  npcs: Set<string>;
  closed: string[];
}

/** Abilities that change where the player can go (the reach models read only these). */
const MOVEMENT = new Set(["swim", "dash", "ground_pound", "wall_jump", "double_jump", "glide", "sprint", "stomp"]);

/** Work done by the last countWorld call (tests and timing). */
export const stats = { reaches: 0 };

/** Reach answers depend only on the area, arrivals, movement abilities and closed doors, so they can be shared between counts of one world. */
export type ReachCache = Map<string, (x: number, y: number, far: boolean) => boolean>;

/** A choice node commits the player when two or more of its branches do something ("Not yet." does nothing). */
const exclusive = (n: GameSpec["dialogues"][number]["nodes"][number]) => n.choices.filter((c) => c.do.length > 0).length >= 2;

/** Flags only a branch of an exclusive choice sets: a rule on one of them belongs to that branch. */
function choiceFlags(spec: GameSpec, world: BuiltWorld): Set<string> {
  const only = new Map<string, boolean>();
  const set = (f: string, byChoice: boolean) => only.set(f, (only.get(f) ?? true) && byChoice);
  for (const u of flagUses(spec).sets) {
    const m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.choices\[/.exec(u.path);
    set(u.flag, !!m && exclusive(spec.dialogues[Number(m[1])]!.nodes[Number(m[2])]!));
  }
  for (const a of Object.values(world.areas)) for (const s of a.spawns) if (s.props?.flag) set(s.props.flag, false);
  return new Set([...only].filter(([, v]) => v).map(([k]) => k));
}

export function countWorld(spec: GameSpec, world: BuiltWorld, reachCache: ReachCache = new Map(), opts: { strict?: boolean } = {}): CountResult {
  stats.reaches = 0;
  const strict = !!opts.strict;
  const byChoice = strict ? choiceFlags(spec, world) : new Set<string>();
  const items = new Map(spec.items.map((i) => [i.id, i]));
  const objects = new Map(spec.objects.map((o) => [o.id, o]));
  const canDamage = playerHitDamage(spec) > 0;
  const counts = new Map<string, number>();
  const held = new Map<string, Map<string, number>>();
  const peak = new Map<string, number>();
  const renewable = new Set<string>();
  const usual = new Map<string, number>();
  const fromEnemies = new Map<string, number>();
  const bought = new Map<string, number>();
  const abilities = new Set<string>(spec.player.abilities);
  const flags = new Set<string>();
  const bosses = new Set<string>();
  const npcs = new Set<string>();
  const met = new Set<string>(); // spec object ids and enemy ids met
  const taken = new Set<string>();
  const opened = new Set<string>();
  const fired = new Set<string>();
  const quests = new Map<string, number>();
  const entered = new Map<string, Set<string>>();
  const blocked = new Map<string, { gate: { kind: string; ref: string; n: number }; area: Area; label: string; have: number; from: Map<string, number> }>();
  let changed = true;

  const settable = new Set(flagUses(spec).sets.map((s) => s.flag));
  for (const a of Object.values(world.areas)) for (const s of a.spawns) if (s.props?.flag) settable.add(s.props.flag);
  const bossInWorld = new Set(Object.values(world.areas).flatMap((a) => a.spawns.filter((s) => s.kind === "boss").map((s) => s.ref)));

  const have = (item: string) => (renewable.has(item) ? Infinity : counts.get(item) ?? 0);
  const gain = (item: string, n: number, from: string, expected = n) => {
    if (!items.has(item) || n <= 0) return;
    usual.set(item, (usual.get(item) ?? 0) + expected);
    const c = (counts.get(item) ?? 0) + n;
    counts.set(item, c);
    peak.set(item, Math.max(peak.get(item) ?? 0, c));
    const h = held.get(item) ?? new Map<string, number>();
    h.set(from, (h.get(from) ?? 0) + n);
    held.set(item, h);
    const it = items.get(item)!;
    if (it.kind === "ability" && it.ref) abilities.add(it.ref);
    changed = true;
  };
  const forever = (item: string) => {
    if (!items.has(item) || renewable.has(item)) return;
    renewable.add(item);
    peak.set(item, Infinity);
    const it = items.get(item)!;
    if (it.kind === "ability" && it.ref) abilities.add(it.ref);
    changed = true;
  };
  const lastBoss = spec.win.kind === "boss" ? spec.win.ref : spec.win.kind === "quest" ? spec.quests.find((q) => q.id === spec.win.ref)?.stages.filter((st) => st.objective.type === "defeat").at(-1)?.objective.ref ?? "" : "";
  const pay = (drops: Drop[]) => {
    for (const d of drops) {
      if (spec.open || d.most === Infinity) { forever(d.item); continue; }
      if (!items.has(d.item)) continue;
      fromEnemies.set(d.item, (fromEnemies.get(d.item) ?? 0) + d.most);
      gain(d.item, d.most, d.from, d.usual);
    }
  };
  const spend = (item: string, n: number) => {
    if (renewable.has(item)) return;
    counts.set(item, Math.max(0, (counts.get(item) ?? 0) - n));
    // Spent copies leave the "where from" record oldest-first, so it describes what is still held.
    let left = n;
    for (const [k, v] of held.get(item) ?? []) {
      if (left <= 0) break;
      const t = Math.min(v, left);
      held.get(item)!.set(k, v - t);
      left -= t;
    }
  };
  const fromOf = (item: string) => new Map([...(held.get(item) ?? [])].filter(([, v]) => v > 0));

  const gateMet = (g: { kind: string; ref: string; n: number }, _area?: Area): boolean => {
    switch (g.kind) {
      case "items": return have(g.ref) >= Math.max(1, g.n);
      case "key": return have(g.ref) >= 1;
      case "ability": return abilities.has(g.ref);
      case "flag": return flags.has(g.ref) || !settable.has(g.ref);
      case "quest": { const q = spec.quests.find((x) => x.id === g.ref); return !!q && quests.get(q.id) === q.stages.length; }
      case "boss": return bosses.has(g.ref) || !bossInWorld.has(g.ref);
      default: return true;
    }
  };
  /** Try to open a gate held by `key`; consumes a key. */
  const tryOpen = (key: string, g: { kind: string; ref: string; n: number }, area: Area, label: string): boolean => {
    if (opened.has(key)) return true;
    if (!gateMet(g, area)) {
      blocked.set(key, { gate: g, area, label, have: have(g.ref), from: fromOf(g.ref) });
      return false;
    }
    // Keys are not spent here: a door object and its connection share one key, and the
    // static solver already checks key order and consumption.
    opened.add(key);
    blocked.delete(key);
    changed = true;
    return true;
  };

  const spawnGate = (s: Spawn) => (s.props?.gate ?? (s.objectType ? undefined : objects.get(s.ref)?.gate)) as { kind: string; ref: string; n: number } | undefined;
  const objType = (s: Spawn) => (s.objectType ? s.objectType : objects.get(s.ref)?.type ?? s.ref);

  const enter = (areaId: string, anchor: string) => {
    const a = world.areas[areaId];
    if (!a) return;
    const set = entered.get(areaId) ?? new Set<string>();
    const name = a.anchors[anchor] ? anchor : a.anchors.start ? "start" : Object.keys(a.anchors)[0] ?? "";
    if (!set.has(name)) { set.add(name); entered.set(areaId, set); changed = true; }
  };
  const areaOfRegion = (region: string) => (world.areas[region] ? region : Object.values(world.areas).find((a) => a.regionId === region)?.id ?? "");

  /* ---------------------------------------------------------- spec actions */
  /** `noItems`: run a choice branch's effects but not its item grants (strict counts take those from `branchGives`). */
  const run = (actions: Action[], from: string, repeat: boolean, noItems = false, again = repeat) => {
    for (const a of actions) {
      switch (a.do) {
        case "give_item": case "spawn_item":
          if (noItems) break;
          if (repeat) forever(a.ref); else gain(a.ref, Math.max(1, a.n), from);
          break;
        case "set_flag": if (!flags.has(a.ref)) { flags.add(a.ref); changed = true; } break;
        case "start_quest": if (!quests.has(a.ref) && spec.quests.some((q) => q.id === a.ref)) { quests.set(a.ref, 0); changed = true; } break;
        case "grant_ability": if (!abilities.has(a.ref)) { abilities.add(a.ref); changed = true; } break;
        case "open": for (const ar of Object.values(world.areas)) for (const s of ar.spawns) if (s.ref === a.ref && !opened.has(`${ar.id}:${s.uid}`)) { opened.add(`${ar.id}:${s.uid}`); changed = true; } break;
        case "spawn_enemy": if (canDamage) pay(enemyDrops(spec, a.ref, again ? Infinity : Math.max(1, a.n), false)); break;
        case "teleport": enter(areaOfRegion(a.ref), `from:${a.ref}`); break;
        default: break;
      }
    }
  };
  const once = (key: string, fn: () => void) => { if (!fired.has(key)) { fired.add(key); changed = true; fn(); } };
  /** Items a choice branch gives, directly or through rules on the flags it sets. */
  const branchGives = (acts: Action[]): Map<string, number> => {
    const m = new Map<string, number>();
    const add = (list: Action[]) => { for (const a of list) if (a.do === "give_item" || a.do === "spawn_item") m.set(a.ref, (m.get(a.ref) ?? 0) + Math.max(1, a.n)); };
    add(acts);
    for (const a of acts) if (a.do === "set_flag") for (const r of spec.rules) if (r.on === "flag_set" && r.ref === a.ref) add(r.do);
    return m;
  };
  const runDialogue = (d: GameSpec["dialogues"][number], from: string) => {
    for (const node of d.nodes) {
      run(node.do, from, false, false, true);
      if (!strict || !exclusive(node)) { for (const c of node.choices) run(c.do, from, false, false, true); continue; }
      // Only what every committing branch gives is certain.
      const branches = node.choices.filter((c) => c.do.length > 0);
      for (const c of branches) run(c.do, from, false, true, true);
      const gives = branches.map((c) => branchGives(c.do));
      for (const [item, n] of gives[0]!) gain(item, Math.min(...gives.map((g) => g.get(item) ?? 0)), from);
    }
  };

  /* --------------------------------------------------------------- start */
  for (const it of spec.player.items) gain(it.item, it.n, "start items");
  for (const q of spec.quests) if (q.auto) quests.set(q.id, 0);
  enter(world.startArea, world.startAnchor);

  // The worldgen reach models treat breakable tiles as passable. A player with no
  // attack cannot break them (top view), so for them those tiles are walls.
  const solidBreakables = new Map<string, Area>();
  const geometry = (a: Area): Area => {
    if (canDamage || a.view !== "top") return a;
    let g = solidBreakables.get(a.id);
    if (!g) {
      g = { ...a, tiles: a.tiles.map((t) => (t === Tile.Breakable ? Tile.Solid : t)) };
      solidBreakables.set(a.id, g);
    }
    return g;
  };
  const reach = (area: Area, closed: Set<string>): ((x: number, y: number, far: boolean) => boolean) => {
    const a = geometry(area);
    const arrivals = [...entered.get(a.id)!].sort();
    const moves = [...abilities].filter((x) => MOVEMENT.has(x)).sort();
    const key = `${a.id}|${arrivals.join(",")}|${moves.join(",")}|${[...closed].sort().join(",")}`;
    let t = reachCache.get(key);
    if (t) return t;
    stats.reaches++;
    const st = { abilities: new Set(moves), closed };
    // An arrival already inside an earlier arrival's reach adds nothing.
    if (a.view === "side") {
      const j = jumper(spec.player, moves);
      const rs: ReturnType<typeof sideReach>[] = [];
      for (const n of arrivals) {
        const p = a.anchors[n]!;
        if (rs.some((r) => sideTouch(r, p.x, p.y, j.H, false))) continue;
        rs.push(sideReach(a, j, st, p));
      }
      t = (x, y, far) => rs.some((r) => sideTouch(r, x, y, j.H, far));
    } else {
      const seen: Uint8Array[] = [];
      for (const n of arrivals) {
        const p = a.anchors[n]!;
        if (seen.some((sn) => topTouch(sn, a, p.x, p.y, 0))) continue;
        seen.push(topReach(a, st, p));
      }
      t = (x, y, far) => seen.some((sn) => topTouch(sn, a, x, y, far ? 3 : 1));
    }
    // Spawns and exit cells are asked about again on every pass; remember the answers.
    const raw = t;
    const memo = new Map<number, boolean>();
    t = (x, y, far) => {
      const k = (Math.round(x * 4) * 4096 + Math.round(y * 4)) * 2 + (far ? 1 : 0);
      let v = memo.get(k);
      if (v === undefined) { v = raw(x, y, far); memo.set(k, v); }
      return v;
    };
    reachCache.set(key, t);
    return t;
  };

  const referenced = new Set<string>();
  for (const q of spec.quests) for (const st of q.stages) { referenced.add(st.objective.ref); referenced.add(st.objective.to); }
  for (const r of spec.rules) referenced.add(r.ref);
  /** Spawns whose discovery can change a count, a flag, a quest or the map. */
  const relevant = (s: Spawn): boolean => {
    switch (s.kind) {
      case "pickup": case "npc": case "boss": return true;
      case "enemy": return canDamage && (referenced.has(s.ref) || !!spec.enemies.find((e) => e.id === s.ref)?.drops.length);
      case "object": {
        const type = objType(s);
        return !!spawnGate(s) || GIVING_OBJECTS.has(type) || type === "portal" || !!(s.props?.flag ?? objects.get(s.ref)?.flag) || objects.has(s.ref);
      }
      default: return false;
    }
  };
  const districts = new Set(spec.open ? spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id) : []);
  const regionEntered = (region: string) => [...entered.keys()].some((id) => world.areas[id]?.regionId === region || (!!world.areas[id]?.open && districts.has(region)));
  const canMeet = (id: string): boolean => npcs.has(id) || (districts.size > 0 && districts.has(spec.npcs.find((n) => n.id === id)?.region ?? "") && [...entered.keys()].some((a) => !!world.areas[a]?.open));
  const handsOverAt = (to: string): boolean =>
    !!spec.open && spec.regions.some((r) => regionEntered(r.id) && (r.id === to || r.landmarks.some((l) => l.id === to) || objects.get(to)?.region === r.id));
  const objectiveMet = (o: { type: string; ref: string; to: string; n: number }): boolean | "deliver" => {
    switch (o.type) {
      case "reach": {
        if (regionEntered(o.ref)) return true;
        const r = spec.regions.find((x) => x.landmarks.some((l) => l.id === o.ref));
        return !!r && regionEntered(r.id);
      }
      case "defeat": return bosses.has(o.ref) || (canDamage && (met.has(o.ref) || (!!spec.open && spec.enemies.some((e) => e.id === o.ref))));
      case "collect": return have(o.ref) >= o.n;
      case "talk": return canMeet(o.ref);
      case "deliver": return (canMeet(o.to) || met.has(o.to) || handsOverAt(o.to)) && have(o.ref) >= o.n ? "deliver" : false;
      case "activate": return [...met].some((m) => m === o.ref || (!!o.ref && m.startsWith(o.ref) && objects.has(m)));
      case "defend": return met.has(o.ref);
      case "choice": return flags.has(o.ref);
      case "clear": return regionEntered(o.ref);
      default: return true;
    }
  };

  const offered = (q: GameSpec["quests"][number]): boolean =>
    !!spec.open && (!q.mission!.giver || canMeet(q.mission!.giver)) && (q.mission!.requires ?? []).every((r) => {
      if (r.kind === "quest") return quests.get(r.ref) === spec.quests.find((x) => x.id === r.ref)?.stages.length;
      return r.kind !== "flag" || flags.has(r.ref);
    });

  for (let iter = 0; changed && iter < 200; iter++) {
    changed = false;
    for (const id of [...entered.keys()]) {
      const a = world.areas[id]!;
      if (canDamage && !spec.open) once(`waves:${id}`, () => pay(unlistedWaves(spec, spec.regions.find((r) => r.id === a.regionId), a)));
      // Skip areas with nothing left to find: every relevant spawn taken and every exit followed.
      const pending = a.spawns.some((s) => relevant(s) && !taken.has(`${a.id}:${s.uid}`))
        || a.exits.some((e) => !entered.get(e.toArea)?.has(world.areas[e.toArea]?.anchors[e.toAnchor] ? e.toAnchor : "start"));
      if (!pending) continue;
      const closed = new Set<string>();
      for (const s of a.spawns) {
        const g = s.kind === "object" ? spawnGate(s) : undefined;
        if (g && objType(s) === "door" && !opened.has(`${a.id}:${s.uid}`) && !gateMet(g, a)) closed.add(s.uid);
      }
      const touch = reach(a, closed);
      for (const s of a.spawns) {
        // Spawn uids are unique within an area only.
        const uid = `${a.id}:${s.uid}`;
        if (taken.has(uid)) continue;
        if (!touch(s.x, s.y, s.kind === "boss" || (s.kind === "enemy" && !!spec.enemies.find((e) => e.id === s.ref)?.flying))) continue;
        switch (s.kind) {
          case "pickup": taken.add(uid); gain(s.ref, 1, a.regionId); break;
          case "npc": taken.add(uid); if (!npcs.has(s.ref)) { npcs.add(s.ref); changed = true; } break;
          case "enemy":
            if (!canDamage) break;
            taken.add(uid);
            met.add(s.ref);
            pay(enemyDrops(spec, spawnedAs(spec, spec.regions.find((r) => r.id === a.regionId), a, s), 1, !s.dormant));
            changed = true;
            break;
          case "boss":
            if (!canDamage) break;
            taken.add(uid);
            bosses.add(s.ref);
            for (const d of spec.bosses.find((b) => b.id === s.ref)?.drops ?? []) if (d.chance >= 1 && !(s.ref === lastBoss && d.item === spec.progression.currency)) gain(d.item, 1, `boss ${s.ref}`);
            if (s.ref !== lastBoss) for (const m of new Set(spec.bosses.find((b) => b.id === s.ref)?.phases.flatMap((p) => p.attacks.map((x) => x.minion)))) if (m) pay(enemyDrops(spec, m, Infinity, false));
            changed = true;
            break;
          case "object": {
            const type = objType(s);
            const g = spawnGate(s);
            if (g && !tryOpen(uid, g, a, `${type} ${s.ref}`)) break;
            if (type === "door") { taken.add(uid); break; }
            taken.add(uid);
            met.add(s.ref);
            changed = true;
            const item = s.props?.item ?? (s.objectType ? undefined : objects.get(s.ref)?.item);
            if (item && GIVING_OBJECTS.has(type)) gain(item, 1, a.regionId);
            const flag = s.props?.flag ?? (s.objectType ? undefined : objects.get(s.ref)?.flag);
            if (flag) flags.add(flag);
            if (type === "portal") {
              const to = s.props?.toArea || areaOfRegion(objects.get(s.ref)?.text ?? "");
              if (to) enter(to, s.props?.toAnchor || `from:${a.regionId}`);
            }
            break;
          }
          default: break;
        }
      }
      for (const e of a.exits) {
        let ok = false;
        const r = e.rect;
        for (let y = r.y; y < r.y + r.h && !ok; y++) for (let x = r.x; x < r.x + r.w && !ok; x++) if (touch(x + 0.5, a.view === "side" ? y + 1 : y + 0.5, false)) ok = true;
        if (!ok) continue;
        if (e.gate && !tryOpen(`exit:${a.id}:${e.id}`, e.gate, a, `exit of ${a.regionId} to ${e.toArea}`)) continue;
        enter(e.toArea, e.toAnchor);
      }
    }

    // Open worlds: what blocks drop and recipes make is renewable (mined and crafted without limit, as the
    // progression solver treats it); without this a gate asking for a crafted tool or torch iron read as short.
    if (spec.open) {
      for (const b of spec.blocks ?? []) for (const d of b.drops) forever(d.item);
      for (const r of spec.recipes ?? []) forever(r.item);
    }
    // Spec-level sources whose place is now reached.
    for (const n of spec.npcs) {
      if (!npcs.has(n.id)) continue;
      const d = spec.dialogues.find((x) => x.id === n.dialogue);
      if (d) once(`dlg:${d.id}`, () => runDialogue(d, `${n.id}'s dialogue`));
      const cur = spec.progression.currency;
      for (const [si, e] of n.shop.entries()) {
        if (e.price === 0 || (cur && renewable.has(cur))) { forever(e.item); continue; }
        if (!cur || e.item === cur || spec.open) continue;
        const key = `${n.id}:${si}`;
        const can = Math.floor((peak.get(cur) ?? 0) / e.price);
        const more = can - (bought.get(key) ?? 0);
        if (more <= 0) continue;
        bought.set(key, can);
        gain(e.item, more, `${n.id}'s shop`);
      }
    }
    spec.rules.forEach((r, ri) => {
      const ok = (() => {
        switch (r.on) {
          case "enter_region": return regionEntered(r.ref);
          case "enter_landmark": { const reg = spec.regions.find((x) => x.landmarks.some((l) => l.id === r.ref)); return !!reg && regionEntered(reg.id); }
          case "enemy_defeated": return canDamage && (r.ref ? met.has(r.ref) : spec.enemies.some((e) => met.has(e.id)));
          case "boss_phase": case "boss_defeated": return bosses.has(r.ref);
          case "item_collected": return have(r.ref) > 0;
          case "flag_set": return flags.has(r.ref);
          case "quest_started": return quests.has(r.ref);
          case "quest_stage": return (quests.get(r.ref) ?? -1) >= Math.max(1, r.n);
          case "quest_done": { const q = spec.quests.find((x) => x.id === r.ref); return !!q && quests.get(r.ref) === q.stages.length; }
          case "interact": return met.has(r.ref);
          case "dialogue_ended": return fired.has(`dlg:${r.ref}`);
          default: return true;
        }
      })();
      if (ok) once(`rule:${ri}`, () => run(r.do, `rule ${r.id}`, !r.once, r.on === "flag_set" && byChoice.has(r.ref)));
    });
    // Deliveries spend copies, so (unless strict) they wait until everything else has settled:
    // a player can open a door or finish a collect stage first and deliver afterwards.
    const settled = strict || !changed;
    let delivered = false;
    for (const q of spec.quests) {
      if (q.mission && !quests.has(q.id) && offered(q)) (quests.set(q.id, 0), changed = true);
      let k = quests.get(q.id);
      while (k !== undefined && k < q.stages.length) {
        const st = q.stages[k]!;
        if (st.begin?.length) once(`begin:${q.id}:${k}`, () => run(st.begin!, `quest ${q.id} stage ${k! + 1}`, false));
        if (st.objective.type === "defend" && canDamage && !spec.open && met.has(st.objective.ref)) once(`siege:${q.id}:${k}`, () => pay(siegeDrops(spec, st.objective.ref)));
        const m = objectiveMet(st.objective);
        if (!m) break;
        if (m === "deliver") {
          if (!settled || (delivered && !strict)) { changed = true; break; }
          delivered = true;
          spend(st.objective.ref, st.objective.n);
        }
        run(st.then, `quest ${q.id} stage ${k + 1}`, false);
        k++;
        quests.set(q.id, k);
        changed = true;
        if (k === q.stages.length) {
          run(q.rewards, `quest ${q.id} rewards`, false);
          if (q.next && !quests.has(q.next)) quests.set(q.next, 0);
        }
      }
    }
  }

  /* ---------------------------------------------------------- shortfalls */
  const shortfalls: Shortfall[] = [];
  for (const [key, b] of blocked) {
    if (b.gate.kind !== "items" || opened.has(key) || have(b.gate.ref) >= b.gate.n) continue;
    shortfalls.push({
      kind: "gate", item: b.gate.ref, need: b.gate.n, have: b.have, heldFrom: b.from,
      path: gatePath(spec, b.area, key, b.gate), where: `${b.label} in ${b.area.regionId}`, region: b.area.regionId,
    });
  }
  spec.quests.forEach((q, qi) => {
    const k = quests.get(q.id);
    if (k === undefined || k >= q.stages.length || q.mission) return;
    const o = q.stages[k]!.objective;
    if ((o.type === "collect" || o.type === "deliver") && have(o.ref) < o.n) {
      const reached = o.type === "collect" || npcs.has(o.to) || met.has(o.to);
      if (!reached) return; // the stall is not about counts
      shortfalls.push({
        kind: o.type, item: o.ref, need: o.n, have: have(o.ref), heldFrom: fromOf(o.ref),
        path: `quests[${qi}].stages[${k}].objective.n`, where: `quest ${q.id} stage ${k + 1} ("${q.stages[k]!.text}")`,
        region: spec.npcs.find((n) => n.id === o.to)?.region ?? "",
      });
    }
  });

  const placed = new Map<string, Map<string, number>>();
  for (const a of Object.values(world.areas)) for (const s of a.spawns) {
    const type = s.kind === "object" ? objType(s) : "";
    const item = s.kind === "pickup" ? s.ref : GIVING_OBJECTS.has(type) ? (s.props?.item ?? (s.objectType ? undefined : objects.get(s.ref)?.item)) : undefined;
    if (!item) continue;
    const m = placed.get(item) ?? new Map<string, number>();
    m.set(a.regionId, (m.get(a.regionId) ?? 0) + 1);
    placed.set(item, m);
  }
  const specFinite = new Map<string, number>();
  const addF = (item: string, n: number) => specFinite.set(item, (specFinite.get(item) ?? 0) + n);
  for (const it of spec.player.items) addF(it.item, it.n);
  for (const b of spec.bosses) for (const d of b.drops) if (d.chance >= 1) addF(d.item, 1);
  forEachActionList(spec, (arr) => (arr as Action[]).forEach((a) => { if (a.do === "give_item" || a.do === "spawn_item") addF(a.ref, Math.max(1, a.n)); }));
  return {
    placed, specFinite, peak, renewable, usual, fromEnemies, shortfalls, entered: new Set(entered.keys()), npcs,
    closed: [...blocked].map(([k, b]) => `${k} (${b.label}: ${b.gate.kind} ${b.gate.ref} ${b.gate.n})`),
  };
}

/** Spec path of the `n` of the gate a world door or exit came from. */
function gatePath(spec: GameSpec, area: Area, key: string, g: { kind: string; ref: string; n: number }): string {
  const ri = spec.regions.findIndex((r) => r.id === area.regionId);
  if (!key.startsWith("exit:")) {
    const s = area.spawns.find((x) => `${area.id}:${x.uid}` === key);
    const oi = s ? spec.objects.findIndex((o) => o.id === s.ref) : -1;
    if (oi >= 0 && spec.objects[oi]!.gate) return `objects[${oi}].gate.n`;
  }
  if (ri >= 0) {
    const ci = spec.regions[ri]!.connections.findIndex((c) => c.gate?.kind === g.kind && c.gate.ref === g.ref && c.gate.n === g.n);
    if (ci >= 0) return `regions[${ri}].connections[${ci}].gate.n`;
  }
  const oi = spec.objects.findIndex((o) => o.gate?.kind === g.kind && o.gate.ref === g.ref && o.gate.n === g.n);
  return oi >= 0 ? `objects[${oi}].gate.n` : ri >= 0 ? `regions[${ri}]` : "";
}
