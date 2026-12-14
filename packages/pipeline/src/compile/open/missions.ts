/**
 * Missions: the missions section becomes quests with `mission` metadata, and
 * code fills what the design says compile owns (docs/OPENWORLD.md, "What
 * compile fills in"): requirement chains, one finale, givers, timers only on
 * route objectives with a time_out fail, the begin actions objectives need,
 * and the fail conditions escorts and chases need.
 */
import { ECONOMY, MISSION_FAILS, ids, placeInSentence, type Action, type GameSpec, type Mission, type MissionFailRef, type Quest, type QuestStage, type Rule } from "@gen/spec";
import { BEGIN_ACTIONS, callsEnabled } from "../../authoring/open";
import { normActions, type Ctx } from "../logic";
import { bool, int, slug, str } from "../../util/text";
import { list, o, type OpenCtx, type Rec } from "./context";
import { stageRemoved, talkAddsNothing } from "./stagedrop";
import { openingDistricts } from "@gen/verify";

/** Objectives that are a route from one place to another: the only ones that may carry a stage timer. */
export const TIMED_OBJECTIVES = new Set(["race", "drive", "reach", "deliver", "steal", "escort", "chase", "destroy"]);

/** The missions section as raw quest records (the shape skeleton quests have), each carrying its mission. */
export function missionQuests(oc: OpenCtx): Rec[] {
  return list(oc.missions.missions).map((m) => ({
    id: m.id || m.title,
    title: m.title,
    desc: m.desc,
    main: ["story", "finale"].includes(str(m.kind)),
    auto: false,
    stages: list(m.stages).map((s) => {
      const b = o(s.begin);
      // Mid-mission chatter (a call when the stage begins) compiles only once the simulation plays calls.
      const call = o(s.call);
      const calls = callsEnabled() && str(call.from) && str(call.text) ? [{ do: "call", ref: call.from, text: call.text }] : [];
      return {
        text: s.text,
        objective: { type: s.type, ref: s.ref, to: s.to, n: s.n },
        then: list(s.then),
        begin: [...(str(b.do) ? [b] : []), ...calls],
        timer: s.timer,
        fail: str(s.fail) ? [{ kind: s.fail, ref: s.failRef }] : [],
      };
    }),
    // A call when the mission is done rides with its rewards, like a stage's call with its begin actions.
    rewards: [...list(m.rewards), ...(callsEnabled() && str(o(m.call).from) && str(o(m.call).text) ? [{ do: "call", ref: o(m.call).from, text: o(m.call).text }] : [])],
    next: "",
    mission: { kind: m.kind, giver: m.giver, at: m.at, requires: m.requires, reward: m.reward, rep: m.rep, repeat: m.repeat, act: m.act },
  }));
}

/** Begin actions, timer and fail conditions of one stage (open worlds only). */
export function stageExtras(raw: Rec, objective: QuestStage["objective"], ctx: Ctx, winText: string): Pick<QuestStage, "begin" | "timer" | "fail"> {
  // At most two actions that change the world, plus one call (a line on screen, safe to run twice).
  const allowed = list(raw.begin).filter((a) => (BEGIN_ACTIONS as readonly string[]).includes(slug(a.do, "")));
  const begin = [
    ...normActions(allowed.filter((a) => slug(a.do, "") !== "call"), ctx, 2, { winText }),
    ...normActions(allowed.filter((a) => slug(a.do, "") === "call"), ctx, 1, { winText }),
  ];
  const timer = TIMED_OBJECTIVES.has(objective.type) ? int(raw.timer, 0, 0, 5) : 0;
  const fails: string[] = ids(MISSION_FAILS);
  const fail: MissionFailRef[] = [];
  for (const f of list(raw.fail)) {
    const kind = slug(f.kind, "");
    if (!fails.includes(kind) || fail.some((x) => x.kind === kind)) continue;
    const ref = failRef(kind, f.ref, ctx);
    if (ref === null) continue;
    fail.push({ kind: kind as MissionFailRef["kind"], ref, n: kind === "wanted" ? int(f.n, 3, 1, 5) : 0 });
  }
  return { ...(begin.length ? { begin } : {}), ...(timer ? { timer } : {}), ...(fail.length ? { fail: fail.slice(0, 3) } : {}) };
}

/** A fail condition's ref by kind; null when a required ref does not resolve. */
function failRef(kind: string, ref: unknown, ctx: Ctx): string | null {
  const { t } = ctx;
  switch (kind) {
    case "npc_dies":
      return t.npc.resolve(ref) || null;
    case "vehicle_wrecked":
      return t.vehicle.resolve(ref);
    case "target_escapes":
      return t.vehicle.resolve(ref) || t.enemy.resolve(ref);
    case "object_destroyed":
      return t.object.resolve(ref) || null;
    case "spotted":
      return t.faction.resolve(ref) || null;
    case "left_area":
      return t.region.resolve(ref) || null;
    default:
      return "";
  }
}

/** Mission metadata of a raw quest; undefined when it has none. Requirements are resolved later (closeMissions). */
export function missionMeta(raw: Rec, ctx: Ctx): (Mission & { rawRequires: unknown[] }) | undefined {
  if (!raw.mission) return undefined;
  const m = o(raw.mission);
  const kind = ["story", "side", "activity", "finale"].includes(str(m.kind)) ? (str(m.kind) as Mission["kind"]) : "story";
  return {
    kind,
    giver: ctx.t.npc.resolve(m.giver),
    at: ctx.t.landmark.resolve(m.at),
    requires: [],
    rawRequires: Array.isArray(m.requires) ? m.requires : [],
    reward: int(m.reward, kind === "finale" ? 5 : kind === "story" ? 2 : 1, 0, 5),
    rep: list(m.rep)
      .map((r) => ({ faction: ctx.t.faction.resolve(r.faction), n: int(r.n, 1, -3, 3) }))
      .filter((r) => r.faction && r.n !== 0)
      .slice(0, 3),
    repeat: kind === "activity" ? (m.repeat === undefined ? true : bool(m.repeat)) : false,
    // The story act (1-based) the per-act missions call wrote it for; settled against the bible's acts later.
    ...(int(m.act, 0, 0, 5) > 0 ? { act: int(m.act, 0, 0, 5) } : {}),
  };
}

interface World {
  spec: Pick<GameSpec, "npcs" | "regions" | "items" | "enemies" | "bosses" | "objects" | "start" | "player"> & { vehicles: NonNullable<GameSpec["vehicles"]>; dialogues?: GameSpec["dialogues"]; rules?: Rule[] };
  home: string;
  startVehicle: string;
  /** Survival: items natural blocks drop, and items recipes make. */
  drops?: Set<string>;
  crafted?: Set<string>;
}

/**
 * Close the mission graph: requirements (resolved, acyclic, with defaults),
 * exactly one finale, a giver or place for every mission, timers and begin
 * actions the objectives need.
 */
export function closeMissions(quests: Quest[], ctx: Ctx, w: World, fix: (m: string) => void): void {
  const missions = quests.filter((q) => q.mission);
  if (!missions.length) return;
  const meta = (q: Quest) => q.mission as Mission & { rawRequires?: unknown[] };
  // Kinds: story and finale are the main chain.
  const finales = missions.filter((q) => q.mission!.kind === "finale");
  if (!finales.length) {
    const last = [...missions].reverse().find((q) => q.mission!.kind === "story") ?? missions[missions.length - 1]!;
    last.mission!.kind = "finale";
    fix(`mission ${last.id} became the finale (none was marked)`);
  }
  for (const q of finales.slice(1)) (q.mission!.kind = "story"), fix(`mission ${q.id}: only one finale; it is a story mission`);
  const story = missions.filter((q) => q.mission!.kind === "story");
  const finale = missions.find((q) => q.mission!.kind === "finale")!;
  for (const q of missions) {
    q.main = q.mission!.kind === "story" || q.mission!.kind === "finale";
    q.auto = false;
    if (q.mission!.kind !== "activity") q.mission!.repeat = false;
  }

  // Requirements: resolved mission ids, then defaults, then no cycles.
  const req = new Map<string, string[]>();
  for (const q of missions) {
    const given = (meta(q).rawRequires ?? []).map((x) => ctx.t.quest.resolve(typeof x === "object" && x ? o(x).ref : x)).filter((x) => x && x !== q.id && missions.some((m) => m.id === x));
    let r = [...new Set(given)];
    if (!r.length) {
      const k = q.mission!.kind;
      const prev = k === "story" ? story[story.indexOf(q) - 1] : k === "finale" ? story[story.length - 1] : story[0];
      if (prev && prev !== q) r = [prev.id];
    }
    req.set(q.id, r.slice(0, 3));
  }
  // Drop edges that close a cycle (depth-first, in list order).
  const state = new Map<string, number>();
  const visit = (id: string) => {
    state.set(id, 1);
    const keep: string[] = [];
    for (const d of req.get(id) ?? []) {
      if (state.get(d) === 1) {
        fix(`mission ${id}: requirement ${d} made a cycle; dropped`);
        continue;
      }
      if (!state.has(d)) visit(d);
      keep.push(d);
    }
    req.set(id, keep);
    state.set(id, 2);
  };
  for (const q of missions) if (!state.has(q.id)) visit(q.id);
  for (const q of missions) {
    q.mission!.requires = (req.get(q.id) ?? []).map((ref) => ({ kind: "quest" as const, ref, n: 1 }));
    delete meta(q).rawRequires;
  }
  // The finale needs the chain before it.
  if (story.length && !finale.mission!.requires.length) finale.mission!.requires = [{ kind: "quest", ref: story[story.length - 1]!.id, n: 1 }];

  // A giver or a place for every mission.
  const firstGiver = missions.find((q) => q.mission!.giver)?.mission!.giver || w.spec.npcs.find((n) => n.region === w.spec.start)?.id || w.spec.npcs[0]?.id || "";
  for (const q of missions) {
    if (q.mission!.giver || q.mission!.at) continue;
    if (firstGiver) q.mission!.giver = firstGiver;
    else q.mission!.at = w.home;
    fix(`mission ${q.id}: no giver or place; offered by ${q.mission!.giver || q.mission!.at}`);
  }

  // One payout: a mission's money is its own reward tier, paid when it passes and shown on the offer card. A
  // give_money among its rewards paid it a second time that the card never showed (issue #15). A fine (a negative
  // give_money) stays.
  for (const q of missions) {
    if (!(q.mission!.reward > 0)) continue;
    const n = q.rewards.length;
    q.rewards = q.rewards.filter((a) => a.do !== "give_money" || a.n < 0);
    if (q.rewards.length < n) fix(`mission ${q.id}: its give_money reward dropped; the mission's own reward pays it`);
  }

  // A first stage that asks to talk to the mission's own giver repeats the conversation the player just had to
  // accept the offer: dropped when the mission has other stages and the talk carries no actions of its own,
  // unless the giver has something new to say once the mission runs (a conversation that waits on it, such
  // as a choice put to the player): then the talk is a step of its own.
  const saysMore = (q: Quest, npc: string) => (w.spec.dialogues ?? []).some((d) =>
    d.starts.some((s) => s.if.some((c) => c.test === "quest" && c.ref === q.id && c.op === "active") && d.nodes.find((n) => n.id === s.node)?.who === npc));
  for (const q of missions) {
    const st = q.stages[0];
    if (!st || q.stages.length < 2 || st.objective.type !== "talk" || !q.mission!.giver || st.objective.ref !== q.mission!.giver) continue;
    if ((st.then ?? []).length || !onlyCalls(st) || saysMore(q, q.mission!.giver)) continue;
    q.stages.shift();
    passCalls(st, q.stages[0]!);
    for (const m of stageRemoved(w.spec.rules, q.id, 0, "before")) fix(m);
    fix(`mission ${q.id}: its first stage asked to talk to its own giver ${q.mission!.giver}, whose offer starts it; dropped`);
  }
  // Likewise a first stage that asks to reach the place the mission is taken at (its giver's spot, or its own
  // place): the player is there when it begins, so it passes at once and is never played (round A, "Two Crews").
  for (const q of missions) {
    const st = q.stages[0];
    const at = q.mission!.at || w.spec.npcs.find((n) => n.id === q.mission!.giver)?.at || "";
    if (!st || q.stages.length < 2 || !at || st.objective.type !== "reach" || st.objective.ref !== at) continue;
    if ((st.then ?? []).length || !onlyCalls(st)) continue;
    q.stages.shift();
    passCalls(st, q.stages[0]!);
    for (const m of stageRemoved(w.spec.rules, q.id, 0, "before")) fix(m);
    fix(`mission ${q.id}: its first stage asked to reach ${at}, where the mission is taken; dropped`);
  }

  // A stage that repeats the one before it is never played (mergeRepeats): the two become one.
  const bossIds = new Set(w.spec.bosses.map((b) => b.id));
  for (const q of missions) mergeRepeats(q, fix, bossIds, w.spec.rules);

  // Stages: timers only on routes (with time_out), begin actions the objective needs, the fail it needs.
  const fastest = [...w.spec.vehicles].filter((v) => !v.siren).sort((a, b) => b.speed - a.speed)[0];
  const startV = w.spec.vehicles.find((v) => v.id === w.startVehicle);
  const landmarks = w.spec.regions.flatMap((r) => r.landmarks.map((l) => l.id));
  const elsewhere = (not: string) => landmarks.find((l) => l !== not && l !== w.home) ?? landmarks[0] ?? "";
  const chaseFrom = (q: Quest, to: string) => chaseStartPlace(w.spec, w.home, q, to, districtsOpenFor(w.spec, w.home, q, quests));
  const fairChaseStart = (q: Quest, at: string, to: string) => fairChasePlace(w.spec, w.home, q, at, to, districtsOpenFor(w.spec, w.home, q, quests));
  for (const q of missions) {
    for (const st of q.stages) {
      const ob = st.objective;
      if (st.timer && !TIMED_OBJECTIVES.has(ob.type)) delete st.timer;
      if (st.timer && !(st.fail ?? []).some((f) => f.kind === "time_out")) st.fail = [...(st.fail ?? []), { kind: "time_out" as const, ref: "", n: 0 }].slice(0, 3);
      const begins = st.begin ?? [];
      const has = (d: string, ref?: string) => begins.some((a) => a.do === d && (!ref || a.ref === ref));
      // Two world actions at most; a call rides along without taking a place.
      const add = (a: Action) => {
        const cur = st.begin ?? [];
        st.begin = [...cur.filter((x) => x.do !== "call"), a].slice(0, 2).concat(cur.filter((x) => x.do === "call"));
      };
      if ((ob.type === "steal" || ob.type === "chase") && w.spec.vehicles.some((v) => v.id === ob.ref) && !has("spawn_vehicle", ob.ref)) {
        add({ do: "spawn_vehicle", ref: ob.ref, n: 1, at: ob.type === "chase" ? chaseFrom(q, ob.to) || elsewhere(ob.to) : elsewhere(ob.to), text: "" });
        fix(`mission ${q.id}: ${ob.type} stage spawns its vehicle ${ob.ref}`);
      } else if (ob.type === "chase") {
        // A chase run from where the mission is taken, or from beside its finish line, is over before the player
        // has a ride or a ram in (round A, ringside-couriers-04): the target starts in another district.
        const sp = begins.find((a) => a.do === "spawn_vehicle" && a.ref === ob.ref);
        const from = sp && !fairChaseStart(q, sp.at, ob.to) ? chaseFrom(q, ob.to) : "";
        if (sp && from) {
          fix(`mission ${q.id}: chase of ${ob.ref} starts at ${from}, not ${sp.at || "beside the player"}, a district away from where it ends`);
          sp.at = from;
        }
      }
      if (ob.type === "chase" && w.spec.enemies.some((e) => e.id === ob.ref) && !has("spawn_enemy", ob.ref)) {
        add({ do: "spawn_enemy", ref: ob.ref, n: 1, at: elsewhere(ob.to), text: "" });
      }
      if (ob.type === "race" && fastest && !has("give_vehicle") && !(startV && startV.speed >= fastest.speed)) {
        add({ do: "give_vehicle", ref: fastest.id, n: 0, at: ob.ref, text: "" });
        fix(`mission ${q.id}: the race gives ${fastest.id} at the start line`);
      }
      if (ob.type === "destroy" && ob.ref) ensureTargets(ob, ctx, w, q, st, fix);
      // A timer on a destroy stage is fair only when its targets stand together: targets at several places of one
      // district are gathered at the first one's place; targets in different districts lose the timer.
      if (ob.type === "destroy" && st.timer) {
        const targets = w.spec.objects.filter((x) => x.id === ob.ref || x.id.startsWith(`${ob.ref}_`));
        const first = targets[0];
        if (first && targets.some((x) => x.region !== first.region)) {
          delete st.timer;
          st.fail = (st.fail ?? []).filter((f) => f.kind !== "time_out");
          fix(`mission ${q.id}: destroy ${ob.ref} targets stand in several districts; the stage has no timer`);
        } else if (first && targets.some((x) => x.at !== first.at)) {
          for (const x of targets) x.at = first.at;
          fix(`mission ${q.id}: timed destroy ${ob.ref} targets gathered at ${first.at || first.region}`);
        }
      }
      // Places outside the open districts (a dungeon or arena region) have no roads, no block
      // layer and no traffic: route, build and escort objectives must end in the open world.
      const lmRegion = (id: string) => w.spec.regions.find((r) => r.landmarks.some((l) => l.id === id));
      const outside = (id: string) => {
        const r = id ? lmRegion(id) ?? w.spec.regions.find((x) => x.id === id) : undefined;
        return !!r && r.layout !== "top_open";
      };
      if (ob.type === "build" && ob.to && outside(ob.to)) {
        fix(`mission ${q.id}: build ${ob.ref} at ${ob.to}, outside the open districts, moved to the home`);
        ob.to = "";
      }
      if ((ob.type === "drive" || ob.type === "race" || ob.type === "escort" || ob.type === "steal" || ob.type === "chase") && ob.to && outside(ob.to)) {
        const r = lmRegion(ob.to) ?? w.spec.regions.find((x) => x.id === ob.to)!;
        if (ob.type === "drive" || ob.type === "race") {
          fix(`mission ${q.id}: ${ob.type} to ${ob.to} in ${r.id} (no roads there) became reach ${r.id}`);
          Object.assign(ob, { type: "reach", ref: r.id, to: "", n: 1 });
          delete st.timer;
          st.fail = (st.fail ?? []).filter((f) => f.kind !== "time_out");
        } else {
          // Escort, steal and chase end at the open district's door to that region instead.
          const door = w.spec.regions.find((x) => x.layout === "top_open" && x.connections.some((c) => c.to === r.id));
          const lm = door?.landmarks[door.landmarks.length - 1]?.id ?? w.home;
          fix(`mission ${q.id}: ${ob.type} to ${ob.to} in ${r.id} now ends at ${lm} in the open world`);
          ob.to = lm;
        }
      }
      // An escort follows the player on foot through the open world: one waiting inside an interior is brought out to its door.
      if (ob.type === "escort") {
        const n = w.spec.npcs.find((x) => x.id === ob.ref);
        const lm = n ? w.spec.regions.find((r) => r.id === n.region)?.landmarks.find((l) => l.id === n.at) : undefined;
        if (lm?.interior) {
          lm.interior = false;
          fix(`mission ${q.id}: ${ob.ref} waits at ${lm.id}, which has no interior now, so the escort starts outside`);
        }
      }
      // Gathering counts what is mined; an item no block drops but a recipe makes is crafted (V1: open.stage_invalid).
      if (ob.type === "gather" && w.drops && !w.drops.has(ob.ref) && w.crafted?.has(ob.ref)) {
        ob.type = "craft";
        fix(`mission ${q.id}: gather ${ob.ref}, which no block drops, became craft`);
      }
      const fails = st.fail ?? [];
      if (ob.type === "escort" && !fails.some((f) => f.kind === "npc_dies")) st.fail = [...fails, { kind: "npc_dies" as const, ref: ob.ref, n: 0 }].slice(0, 3);
      if (ob.type === "chase" && !fails.some((f) => f.kind === "target_escapes")) st.fail = [...(st.fail ?? []), { kind: "target_escapes" as const, ref: ob.ref, n: 0 }].slice(0, 3);
    }
  }
}

type SourceSpec = Pick<GameSpec, "player" | "npcs" | "quests" | "objects" | "enemies" | "bosses" | "regions"> & { recipes?: GameSpec["recipes"]; blocks?: GameSpec["blocks"] };

/** Where each item comes from: "shop" when only shops sell it, "other" for any other source. */
function itemSources(s: SourceSpec): Map<string, Set<"shop" | "other">> {
  const out = new Map<string, Set<"shop" | "other">>();
  const add = (item: string, k: "shop" | "other") => item && (out.get(item) ?? out.set(item, new Set()).get(item)!).add(k);
  for (const i of s.player.items) add(i.item, "other");
  for (const n of s.npcs) for (const x of n.shop) add(x.item, "shop");
  for (const q of s.quests) for (const a of [...q.rewards, ...q.stages.flatMap((st) => [...(st.then ?? []), ...(st.begin ?? [])])]) if (a.do === "give_item" || a.do === "spawn_item") add(a.ref, "other");
  for (const o of s.objects) if (o.item) add(o.item, "other");
  for (const e of [...s.enemies, ...s.bosses]) for (const d of (e as { drops?: { item: string }[] }).drops ?? []) add(d.item, "other");
  for (const r of s.recipes ?? []) add(r.item, "other");
  for (const b of s.blocks ?? []) for (const d of b.drops) add(d.item, "other");
  return out;
}

/**
 * The items the main chain must have (V1's `quest.item_unobtainable` and `open.unaffordable`), settled in
 * code: an item a collect or deliver stage of a story mission needs that nothing gives is put down at the
 * stage's place (collect) or at the giver's (deliver) when the stage begins; one that only shops sell, which a
 * story mission or a gate on its way needs, costs the lowest price tier, so story rewards can pay for it.
 */
export function settleMissionItems(s: SourceSpec, home: string, fix: (m: string) => void, animals: readonly string[] = []): void {
  const src = itemSources(s);
  // Hunting gives what animals drop (settle.ts puts down only what a crop or a fish alone gives, which the bot cannot get).
  for (const id of animals) src.set(id, new Set(["other"]));
  const placeOf = (q: Quest, to: string): string => {
    if (to && s.regions.some((r) => r.landmarks.some((l) => l.id === to))) return to;
    const giver = s.npcs.find((n) => n.id === q.mission?.giver);
    return giver?.at || q.mission?.at || home;
  };
  for (const q of s.quests) {
    if (!q.mission || (q.mission.kind !== "story" && q.mission.kind !== "finale")) continue;
    for (const st of q.stages) {
      const ob = st.objective;
      if ((ob.type !== "collect" && ob.type !== "deliver") || !ob.ref || src.has(ob.ref)) continue;
      const earlier = q.stages.slice(0, q.stages.indexOf(st)).some((x) => x.objective.type === "collect" && x.objective.ref === ob.ref);
      if (earlier) continue;
      if ((st.begin ?? []).filter((a) => a.do !== "call").length >= 2) continue;
      const at = placeOf(q, ob.type === "collect" ? ob.to : "");
      st.begin = [...(st.begin ?? []), { do: "spawn_item", ref: ob.ref, n: Math.max(1, ob.n), at, text: "" }];
      src.set(ob.ref, new Set(["other"]));
      fix(`mission ${q.id}: nothing gave ${ob.ref}; the stage puts it down at ${at}`);
    }
  }
  const critical = new Set<string>();
  for (const q of s.quests) {
    if (!q.mission || (q.mission.kind !== "story" && q.mission.kind !== "finale")) continue;
    for (const st of q.stages) if (st.objective.type === "collect" || st.objective.type === "deliver") critical.add(st.objective.ref);
  }
  for (const g of [...s.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...s.objects.map((o) => o.gate)]) if (g && (g.kind === "key" || g.kind === "items")) critical.add(g.ref);
  for (const item of critical) {
    const k = src.get(item);
    if (!k || k.has("other")) continue;
    for (const n of s.npcs) for (const x of n.shop) {
      if (x.item !== item || x.price <= ECONOMY.price[1]!) continue;
      x.price = ECONOMY.price[1]!;
      fix(`npc ${n.id}: ${item} is needed by the story and only shops sell it; it costs the lowest price tier`);
    }
  }
}

/**
 * Every recipe input can be had (V1's `open.recipe_input`, an error no ladder step can act on). An input
 * nothing gives is usually an animal part written without its source ("wolf_fur" in a game with a Snow
 * Wolf): the enemy whose name shares a word with the item drops it, always. With no such enemy the input
 * is taken out of the recipe; when it is the recipe's only input, the first natural material stands in.
 */
export function settleRecipeInputs(s: SourceSpec, fix: (m: string) => void, animals: readonly string[] = []): void {
  const recipes = s.recipes ?? [];
  const blocks = s.blocks ?? [];
  const src = itemSources(s);
  // What the animals will give (built later, with the rest of the wild): cooking raw meat or fish is not missing.
  for (const id of animals) src.set(id, new Set(["other"]));
  const words = (id: string) => id.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
  const natural = () => blocks.find((b) => b.abundance > 0 && b.drops.length)?.drops[0]!.item ?? "";
  const missing = new Set(recipes.flatMap((r) => r.inputs.map((x) => x.item)).filter((item) => item && !src.has(item)));
  for (const item of missing) {
    const w = new Set(words(item));
    const from = s.enemies.find((e) => [...words(e.id), ...words(e.name)].some((x) => w.has(x)));
    if (from) {
      from.drops = [...from.drops, { item, chance: 1 }];
      src.set(item, new Set(["other"]));
      fix(`recipes: nothing gave ${item}; ${from.id} drops it`);
      continue;
    }
    for (const r of recipes) {
      if (!r.inputs.some((x) => x.item === item)) continue;
      const rest = r.inputs.filter((x) => x.item !== item);
      const stand = natural();
      if (rest.length) r.inputs = rest;
      else if (stand && stand !== r.item) r.inputs = [{ item: stand, n: r.inputs[0]!.n }];
      else continue;
      fix(`recipe ${r.id}: nothing gave ${item}; ${rest.length ? "the recipe no longer asks for it" : `it asks for ${stand} instead`}`);
    }
  }
}

/**
 * A mission's choice stage waits on a flag a dialogue choice sets; when no dialogue offers that choice the
 * stage could never finish (`quest.choice_flag_unset`). Compile makes it a talk with the mission's giver (the
 * person the choice is put to), which the static phase's code fix also does but only when time allows.
 */
export function settleChoices(s: Pick<GameSpec, "quests" | "npcs" | "dialogues">, fix: (m: string) => void): void {
  const offered = new Set<string>();
  for (const d of s.dialogues) for (const n of d.nodes) for (const c of n.choices) for (const a of c.do) if (a.do === "set_flag") offered.add(a.ref);
  for (const q of s.quests) {
    if (!q.mission) continue;
    for (const st of q.stages) {
      if (st.objective.type !== "choice" || offered.has(st.objective.ref)) continue;
      const npc = q.mission.giver || q.stages.map((x) => x.objective).find((o) => (o.type === "talk" || o.type === "escort") && s.npcs.some((n) => n.id === o.ref))?.ref || "";
      if (!npc) continue;
      fix(`mission ${q.id}: no dialogue offers the choice ${st.objective.ref}; the stage is a talk with ${npc}`);
      st.objective = { type: "talk", ref: npc, to: "", n: 1 };
    }
  }
}

/**
 * Mission stages V1 would reject (`open.stage_invalid`, `open.fail_invalid`, a choice no dialogue and no person
 * can settle) are repaired at the stage, so the ladder never has to cut a story mission for them:
 * - a fail condition that cannot happen or names the wrong thing is dropped (a chase's escape names its target);
 * - gathering an item no natural block drops (and no recipe makes: closeMissions turned those into crafts) gives
 *   that drop to an ore or rock block of the mission's district (any natural block when it has none);
 * - a craft nothing makes, or a choice nobody can be asked, is dropped when the mission has other stages; a
 *   lone choice becomes reaching the mission's place.
 */
export function settleStages(s: SourceSpec & { factions?: GameSpec["factions"]; vehicles?: GameSpec["vehicles"]; dialogues?: GameSpec["dialogues"]; rules?: Rule[] }, fix: (m: string) => void): void {
  const blocks = s.blocks ?? [];
  const recipes = s.recipes ?? [];
  const crew = new Set((s.factions ?? []).filter((f) => f.kind === "crew").map((f) => f.id));
  const offered = new Set<string>();
  for (const d of s.dialogues ?? []) for (const n of d.nodes) for (const c of n.choices) for (const a of c.do) if (a.do === "set_flag") offered.add(a.ref);
  const natural = (b: (typeof blocks)[number]) => b.abundance > 0 && b.kind !== "built" && b.kind !== "station" && b.kind !== "light" && b.kind !== "seal";
  const regionOf = (q: Quest): string => {
    const giver = s.npcs.find((n) => n.id === q.mission?.giver);
    if (giver) return giver.region;
    const at = q.mission?.at ?? "";
    return s.regions.find((r) => r.id === at || r.landmarks.some((l) => l.id === at))?.id ?? "";
  };
  for (const q of s.quests) {
    if (!q.mission) continue;
    for (let si = 0; si < q.stages.length; si++) {
      const st = q.stages[si]!;
      const o = st.objective;
      const begin = st.begin ?? [];
      // Fail conditions (the same tests as V1's checkFails).
      const vehicleStage = ["drive", "race", "steal"].includes(o.type) || begin.some((a) => a.do === "give_vehicle");
      const spawns = (id: string) => begin.some((a) => (a.do === "spawn_vehicle" || a.do === "give_vehicle") && a.ref === id);
      const keep = (st.fail ?? []).filter((f) => {
        if (f.kind === "time_out") return !!st.timer;
        if (f.kind === "npc_dies") {
          const n = s.npcs.find((x) => x.id === f.ref);
          return !n || (o.type === "escort" && o.ref === f.ref) || (!!n.faction && crew.has(n.faction));
        }
        if (f.kind === "target_escapes") {
          if (o.type !== "chase") return false;
          if (f.ref && f.ref !== o.ref) f.ref = o.ref;
          return true;
        }
        if (f.kind === "vehicle_wrecked") {
          if (!f.ref) return vehicleStage || begin.some((a) => a.do === "spawn_vehicle");
          return (o.type === "steal" && o.ref === f.ref) || spawns(f.ref) || (o.type === "chase" && o.ref === f.ref) || f.ref === (s as { open?: { startVehicle?: string } }).open?.startVehicle;
        }
        return true;
      });
      if (keep.length !== (st.fail ?? []).length) {
        fix(`mission ${q.id} stage ${si + 1}: fail conditions that cannot happen there dropped (${(st.fail ?? []).filter((f) => !keep.includes(f)).map((f) => `${f.kind}${f.ref ? ` ${f.ref}` : ""}`).join(", ")})`);
        if (keep.length) st.fail = keep;
        else delete st.fail;
      }
      // Gathering what nothing yields: an ore or rock block of the district yields it.
      if (o.type === "gather" && o.ref && blocks.length && !blocks.some((b) => natural(b) && b.drops.some((d) => d.item === o.ref)) && !recipes.some((r) => r.item === o.ref)) {
        const region = regionOf(q);
        const rank = (b: (typeof blocks)[number]) => (b.kind === "ore" ? 0 : b.kind === "rock" ? 1 : 2) + ((b.regions ?? []).includes(region) ? 0 : 3);
        const b = blocks.filter(natural).sort((a, c) => rank(a) - rank(c))[0];
        if (b) {
          b.drops = [...b.drops, { item: o.ref, n: 1 }];
          fix(`mission ${q.id} stage ${si + 1}: nothing yielded ${o.ref}; ${b.id} now drops it`);
        }
      }
      // Delivering to an object that is not an altar: the sim hands items over only to people and altars (V1
      // accepts any usable object), so the stage could never finish in play (ice-shelf, study round A: "Bring the
      // Mast Coil to the Ridge Seal", a door). It goes to the altar that takes that item (or one at the same place),
      // else to the mission's giver.
      const target = o.type === "deliver" && o.to && !s.npcs.some((n) => n.id === o.to) ? s.objects.find((x) => x.id === o.to) : undefined;
      if (target && target.type !== "altar") {
        const altars = s.objects.filter((x) => x.type === "altar");
        const alt = altars.find((x) => x.gate?.kind === "key" && x.gate.ref === o.ref) ?? altars.find((x) => x.item === o.ref)
          ?? altars.find((x) => x.region === target.region && (!x.at || x.at === target.at));
        if (alt) {
          fix(`mission ${q.id} stage ${si + 1}: ${o.ref} was to be brought to ${target.id}, a ${target.type}, which takes nothing; it goes to the altar ${alt.id}`);
          o.to = alt.id;
        } else if (q.mission.giver && s.npcs.some((n) => n.id === q.mission!.giver)) {
          fix(`mission ${q.id} stage ${si + 1}: ${o.ref} was to be brought to ${target.id}, a ${target.type}, which takes nothing; it goes to ${q.mission.giver}`);
          o.to = q.mission.giver;
        }
      }
      const dead = (o.type === "craft" && o.ref && !recipes.some((r) => r.item === o.ref)) || (o.type === "choice" && o.ref && !offered.has(o.ref));
      if (!dead) continue;
      if (q.stages.length > 1) {
        q.stages.splice(si, 1);
        for (const m of stageRemoved(s.rules, q.id, si, "before")) fix(m);
        si--;
        fix(`mission ${q.id} stage ${si + 2}: ${o.type} ${o.ref} could never finish; dropped`);
      } else if (o.type === "choice" && q.mission.at) {
        st.objective = { type: "reach", ref: q.mission.at, to: "", n: 1 };
        fix(`mission ${q.id}: a choice nobody offers became reaching ${q.mission.at}`);
      }
    }
  }
}

/** Object types whose use sets their flag in the sim (objects/index.ts in @gen/sim). */
const FLAG_OBJECTS = new Set(["switch", "pressure_plate", "altar", "torch", "campfire"]);

/**
 * Gates on district and region connections that nothing opens (a flag nothing sets, a key nothing gives:
 * V1's `flag.never_set`, `item.unobtainable` behind a gate) are repaired: the opener becomes a reward of the
 * story mission before the first story mission that needs what is behind the gate; with no such mission (the
 * first one needs it, or none does) the gate is removed. Tool gates are closed by the survival closure.
 */
export function openOrphanGates(s: SourceSpec, fix: (m: string) => void): void {
  const flags = new Set<string>();
  for (const q of s.quests) for (const a of [...q.rewards, ...q.stages.flatMap((st) => [...(st.then ?? []), ...(st.begin ?? [])])]) if (a.do === "set_flag") flags.add(a.ref);
  for (const o of s.objects) if (o.flag && FLAG_OBJECTS.has(o.type)) flags.add(o.flag);
  for (const d of (s as Partial<GameSpec>).dialogues ?? []) for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "set_flag") flags.add(a.ref);
  for (const r of (s as Partial<GameSpec>).rules ?? []) for (const a of r.do) if (a.do === "set_flag") flags.add(a.ref);
  const items = itemSources(s);
  for (const d of (s as Partial<GameSpec>).dialogues ?? []) for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "give_item") items.set(a.ref, new Set(["other"]));
  const main = s.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale"));
  const regionOf = (id: string): string => {
    if (!id) return "";
    if (s.regions.some((r) => r.id === id)) return id;
    const lm = s.regions.find((r) => r.landmarks.some((l) => l.id === id));
    if (lm) return lm.id;
    const npc = s.npcs.find((n) => n.id === id);
    if (npc) return npc.region;
    const boss = s.regions.find((r) => r.boss === id);
    if (boss) return boss.id;
    return s.objects.find((o) => o.id === id)?.region ?? "";
  };
  // Regions behind a connection: the target and everything reached only through it (for the first-need test).
  const needs = (q: Quest, region: string): boolean => {
    const giver = s.npcs.find((n) => n.id === q.mission?.giver);
    if (giver?.region === region || regionOf(q.mission?.at ?? "") === region) return true;
    return q.stages.some((st) => regionOf(st.objective.ref) === region || regionOf(st.objective.to) === region);
  };
  for (const r of s.regions) for (const c of r.connections) {
    const g = c.gate;
    if (!g || !(g.kind === "flag" || g.kind === "key" || g.kind === "items")) continue;
    const opened = g.kind === "flag" ? flags.has(g.ref) : !!items.get(g.ref)?.size;
    if (opened) continue;
    const first = main.find((q) => needs(q, c.to));
    const pre = first?.mission?.requires.find((x) => x.kind === "quest")?.ref;
    const before = pre ? s.quests.find((q) => q.id === pre) : undefined;
    if (before) {
      const a: Action = g.kind === "flag" ? { do: "set_flag", ref: g.ref, n: 0, at: "", text: "" } : { do: "give_item", ref: g.ref, n: Math.max(1, g.n), at: "", text: "" };
      before.rewards = [...before.rewards, a];
      if (g.kind === "flag") flags.add(g.ref);
      else items.set(g.ref, new Set(["other"]));
      fix(`gate ${r.id} -> ${c.to}: nothing gave ${g.kind} ${g.ref}; mission ${before.id} now does, before ${first!.id} needs it`);
    } else {
      delete c.gate;
      fix(`gate ${r.id} -> ${c.to}: nothing gave ${g.kind} ${g.ref} and no mission comes before the way is needed; the gate is removed`);
    }
  }
}

/**
 * A destroy stage needs its targets: an object, a vehicle, or objects sharing
 * the ref as a prefix (the sim's `destroyObjects`). Settled here (issue #46):
 * - a ref that names one of a lettered family ("relay_box_a" beside relay_box_b and relay_box_c) asks for the
 *   family: the stage counts every one of them, and no copies of the first are made;
 * - targets nobody wrote stand where the mission is (`missionPlace`), never at a fallback district: breakables
 *   already standing there that the stage's words name (the model's "Stash Barrel A/B" for a Krall Stash) are
 *   the targets when they form a family of their own, and only the shortfall is added;
 * - fewer than the stage asks for: copies of the first one, at its place, lettered on.
 */
/** A stage whose begin actions are only calls (a call rides along with whichever stage begins then). */
const onlyCalls = (st: QuestStage) => (st.begin ?? []).every((a) => a.do === "call");

/** A dropped first stage's calls go to the stage that now begins when the mission is taken. */
function passCalls(from: QuestStage, to: QuestStage): void {
  const calls = (from.begin ?? []).filter((a) => a.do === "call");
  if (calls.length) to.begin = [...calls, ...(to.begin ?? [])];
}

/**
 * Objective kinds whose second stage in a row with the same ref and destination asks for nothing new: the
 * same place reached again, the same pursuit lost again, the same state held. A second talk with the same
 * person is a conversation of its own and is merged only when it asks nothing new (`talkAddsNothing`).
 * Counted kinds (defeat of enemies, activate, deliver, gather, craft, build, destroy, the routes...) ask
 * for more each time and are never merged.
 */
const REPEATABLE_STATE = new Set(["reach", "escape", "drive", "choice", "clear", "buy"]);

function repeats(sa: QuestStage, sb: QuestStage, bosses: ReadonlySet<string>): boolean {
  const a = sa.objective;
  const b = sb.objective;
  if (a.type !== b.type || a.ref !== b.ref || (a.to ?? "") !== (b.to ?? "")) return false;
  // Each talk in a mission is a conversation of its own (the stage rule): a second one is merged only when it
  // asks nothing new (code review 5, e11).
  if (b.type === "talk") return talkAddsNothing(sa, sb);
  if (REPEATABLE_STATE.has(b.type)) return true;
  // Holding an item, or a boss that is down, stays true: a second stage asking for no more is already met.
  if (b.type === "collect") return b.n <= a.n;
  return b.type === "defeat" && bosses.has(b.ref);
}

/**
 * A stage that repeats the stage before it (same objective, ref and destination) passed in the moment it
 * began, so the player never played it (study round A: "Reach the Coolant Pump" then "Reach the Coolant
 * Pump unseen"; two plain "Talk to Sal" in a row). The two become one stage: the later one's begin actions, fail
 * conditions and timer apply from the start of the first (its text too when it carries them: it says what
 * the step asks), and both stages' completion actions run when it is done.
 */
export function mergeRepeats(q: Quest, fix: (m: string) => void, bosses: ReadonlySet<string> = new Set(), rules?: Rule[]): void {
  for (let i = 1; i < q.stages.length; i++) {
    const a = q.stages[i - 1]!;
    const b = q.stages[i]!;
    if (!repeats(a, b, bosses)) continue;
    const strict = (b.begin ?? []).length > 0 || (b.fail ?? []).length > 0 || !!b.timer;
    const begin = [...(a.begin ?? []), ...(b.begin ?? [])];
    const fail = [...(a.fail ?? [])];
    for (const f of b.fail ?? []) if (!fail.some((x) => x.kind === f.kind && x.ref === f.ref)) fail.push(f);
    const timer = b.timer || a.timer;
    const merged: QuestStage = {
      text: strict ? b.text : a.text,
      objective: { ...a.objective, n: Math.max(a.objective.n, b.objective.n) },
      then: [...a.then, ...b.then],
    };
    if (begin.length) merged.begin = begin;
    if (timer) merged.timer = timer;
    if (fail.length) merged.fail = fail.slice(0, 3);
    q.stages.splice(i - 1, 2, merged);
    for (const m of stageRemoved(rules, q.id, i - 1, "with_next")) fix(m);
    fix(`mission ${q.id} stage ${i + 1}: repeated stage ${i} (${b.objective.type} ${b.objective.ref || b.objective.to}); the two are one stage`);
    i--;
  }
}

function ensureTargets(ob: QuestStage["objective"], ctx: Ctx, w: World, q: Quest, st: QuestStage, fix: (m: string) => void): void {
  const objs = w.spec.objects;
  if (w.spec.vehicles.some((v) => v.id === ob.ref)) return;
  const want = Math.min(6, Math.max(1, ob.n));
  // Targets the ref names, as the sim counts them: the object itself, or objects whose id starts with `<ref>_`.
  const named = (ref: string) => objs.filter((x) => x.id === ref || x.id.startsWith(`${ref}_`) || x.type === ref);
  let have = named(ob.ref);
  const family = have.length === 1 && have[0]!.id === ob.ref && ob.n > 1 ? letteredFamily(objs, have[0]!) : "";
  if (family) {
    fix(`mission ${q.id}: destroy ${ob.n} ${ob.ref} names one of the ${family} family; the stage counts all of them`);
    ob.ref = family;
    have = named(family);
  }
  if (!have.length) {
    const place = missionPlace(q, st, w);
    const standing = standingFamily(objs, ob.ref, place);
    if (standing) {
      fix(`mission ${q.id}: destroy ${ob.ref} became ${standing}, the breakables already standing at ${place.at || place.region}`);
      ob.ref = standing;
      have = named(standing);
    } else {
      const name = ob.ref.split("_").filter(Boolean).map((x) => x[0]!.toUpperCase() + x.slice(1)).join(" ");
      for (let i = 0; i < want; i++) {
        const id = ctx.t.object.add(`${ob.ref}_${String.fromCharCode(97 + i)}`, name);
        objs.push({ id, type: "breakable", name: name.slice(0, 40), region: place.region, at: place.at, item: "", flag: "", text: "", hidden: false });
      }
      fix(`mission ${q.id}: added ${want} ${ob.ref} targets at ${place.at || place.region}, where the mission is`);
      return;
    }
  }
  // Fewer than the stage asks for: copies of the first one, at its place, lettered after the last.
  if (have.length >= want) return;
  const base = have[0]!;
  for (let i = have.length; i < want; i++) {
    const letter = String.fromCharCode(97 + i);
    const id = ctx.t.object.add(`${ob.ref}_${letter}`, base.name);
    // "Relay Mast A" copied is "Relay Mast C", not a third "Relay Mast A".
    const name = /\s[A-Z]$/.test(base.name) ? `${base.name.slice(0, -1)}${letter.toUpperCase()}` : base.name;
    objs.push({ ...base, id, name });
  }
  fix(`mission ${q.id}: destroy ${ob.n} ${ob.ref} had ${have.length}; added ${want - have.length} more at ${base.at || base.region}`);
}

/** Ids of a lettered family: "relay_box_a" gives "relay_box" when relay_box_b (or _2) of the same type stands in the same district. */
function letteredFamily(objs: World["spec"]["objects"], one: World["spec"]["objects"][number]): string {
  const m = /^(.+)_([a-z0-9])$/.exec(one.id);
  if (!m) return "";
  const stem = m[1]!;
  const kin = objs.filter((x) => x.id.startsWith(`${stem}_`));
  // Every object the stem would count is a sibling of the same kind in the same district, and there is more than one.
  if (kin.length < 2 || kin.some((x) => x.type !== one.type || x.region !== one.region) || objs.some((x) => x.id === stem || x.type === stem)) return "";
  return stem;
}

const GENERIC = new Set(["the", "and", "with", "box", "big", "small", "old", "new", "one", "two", "three"]);
const wordsOf = (s: string) => new Set(s.toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 2 && !GENERIC.has(x)));

/**
 * Breakables already standing at the mission's place that the stage's words name, when they form a family the
 * sim can count (ids sharing a stem nothing else has): that stem, or "".
 */
function standingFamily(objs: World["spec"]["objects"], ref: string, place: { region: string; at: string }): string {
  const want = wordsOf(ref);
  const here = objs.filter((x) => x.type === "breakable" && x.region === place.region && (!place.at || x.at === place.at)
    && [...wordsOf(`${x.id} ${x.name} ${x.look?.tags ?? ""}`)].some((k) => want.has(k)));
  if (!here.length) return "";
  const m = /^(.+)_[a-z0-9]$/.exec(here[0]!.id);
  const stem = here.length === 1 ? here[0]!.id : m?.[1] ?? "";
  if (!stem) return "";
  const counted = objs.filter((x) => x.id === stem || x.id.startsWith(`${stem}_`) || x.type === stem);
  return counted.length === here.length && counted.every((x) => here.includes(x)) ? stem : "";
}

/**
 * Where a mission's stage happens, for targets nobody placed: the stage's own destination, a place its line
 * names, where its begin actions put things, the places of the mission's other stages (nearest first, earlier
 * before later), the giver's place; the first district that is not the start only when nothing says.
 */
export function missionPlace(q: Quest, st: QuestStage, w: Pick<World, "spec" | "home">): { region: string; at: string } {
  const regions = w.spec.regions;
  const open = (r: (typeof regions)[number] | undefined) => !!r && r.layout === "top_open";
  const landmark = (id: string) => {
    const r = id ? regions.find((x) => x.landmarks.some((l) => l.id === id)) : undefined;
    return r ? { region: r.id, at: id } : undefined;
  };
  const region = (id: string) => {
    const r = id ? regions.find((x) => x.id === id) : undefined;
    // A district names no single spot: its first place that is not the player's home.
    return r ? { region: r.id, at: r.landmarks.find((l) => l.id !== w.home)?.id ?? "" } : undefined;
  };
  const place = (id: string) => landmark(id) ?? region(id);
  const fromTo = landmark(st.objective.to);
  if (fromTo) return fromTo;
  const text = st.text.toLowerCase();
  const inText = regions.flatMap((r) => r.landmarks.map((l) => ({ region: r.id, at: l.id, name: l.name.toLowerCase() })))
    .filter((l) => l.name.length > 2 && text.includes(l.name)).sort((a, b) => b.name.length - a.name.length)[0];
  if (inText) return { region: inText.region, at: inText.at };
  for (const a of st.begin ?? []) {
    const p = landmark(a.at);
    if (p) return p;
  }
  const si = q.stages.indexOf(st);
  const others = q.stages.map((s, i) => ({ s, d: i < si ? si - i : i > si ? i - si + 0.5 : Infinity })).filter((x) => x.d !== Infinity).sort((a, b) => a.d - b.d);
  for (const { s } of others) {
    const o = s.objective;
    // A place the stage goes to, or a person or object it is about (where they stand).
    const npc = w.spec.npcs.find((n) => n.id === o.ref);
    const obj = w.spec.objects.find((x) => x.id === o.ref);
    const p = place(o.to) ?? place(o.ref) ?? (npc ? landmark(npc.at) ?? region(npc.region) : undefined) ?? (obj ? landmark(obj.at) ?? region(obj.region) : undefined)
      ?? (s.begin ?? []).map((a) => landmark(a.at)).find(Boolean);
    if (p && open(regions.find((r) => r.id === p.region))) return p;
  }
  const giver = w.spec.npcs.find((n) => n.id === q.mission?.giver);
  const g = (giver ? landmark(giver.at) ?? region(giver.region) : undefined) ?? place(q.mission?.at ?? "");
  if (g) return g;
  const r = regions.find((x) => x.id !== w.spec.start && x.layout === "top_open") ?? regions[0]!;
  return { region: r.id, at: r.landmarks[0]?.id ?? "" };
}

/** A plain stage line for an open-world objective the model left without one. */
export function openStageText(ob: { type: string; ref: string; to: string; n: number }, name: (kind: "region" | "npc" | "item" | "landmark" | "vehicle" | "block" | "object" | "creature" | "job" | "property", id: string) => string): string {
  const to = ob.to ? placeInSentence(name("landmark", ob.to)) : "";
  switch (ob.type) {
    case "escape": return "Lose the pursuit";
    case "chase": return `Catch the ${name("vehicle", ob.ref) || "target"}`;
    case "race": return `Race to ${to}`;
    case "escort": return `Take ${name("npc", ob.ref)} to ${to}`;
    case "steal": return `Steal the ${name("vehicle", ob.ref)}${to ? ` and drive it to ${to}` : ""}`;
    case "destroy": return `Destroy ${ob.n > 1 ? `${ob.n} ` : "the "}${name("object", ob.ref) || "targets"}`;
    case "gather": return `Gather ${ob.n} ${name("item", ob.ref)}`;
    case "craft": return `Make ${ob.n > 1 ? `${ob.n} ` : "a "}${name("item", ob.ref)}`;
    case "build": return `Place ${ob.n > 1 ? `${ob.n} ` : "a "}${name("block", ob.ref) || "block"}${to ? ` at ${to}` : " at home"}`;
    case "drive": return `Drive to ${to}`;
    // The fleshed-out objectives (docs/FLESHOUT.md); the text pass writes the full line with places (text/open.ts).
    case "tail": return `Follow ${name("npc", ob.ref) || "them"}${to ? ` to ${to}` : ""} without being seen`;
    case "discover": return ob.ref === "secret" ? (ob.n > 1 ? `Find ${ob.n} hidden stashes` : "Find a hidden stash") : `Find ${ob.n > 1 ? `${ob.n} new places` : "a new place"} on the map`;
    case "tame": return ob.n > 1 ? `Tame ${ob.n} ${(name("creature", ob.ref) || "animal").replace(/([^s])$/, "$1s")} by feeding them` : `Tame a ${name("creature", ob.ref) || "animal"} by feeding it`;
    case "job": return `Finish ${ob.n > 1 ? `${ob.n} runs` : "a run"} for ${name("job", ob.ref) || "the side job"}`;
    case "buy": return `Buy the ${name("property", ob.ref) || "place"}`;
    default: return "";
  }
}

/**
 * An open world is won by finishing its finale (compile's win rule): a `win` action a model wrote into a
 * mission's stage, begin actions or rewards ends the game early. On a stage before the finale's last one it skips
 * what comes after (ice-shelf, study round A: "Switch on Ridge Mast" carried `win`, compile then appended the
 * boss stage behind it, and the solver called the win unreachable); on any other mission it wins around the story.
 * Each goes; the finale's last stage keeps its own (finishing it wins anyway).
 */
export function finaleOnlyWins(quests: Quest[], fix: (m: string) => void): void {
  const finale = quests.find((q) => q.mission?.kind === "finale");
  if (!finale) return;
  const last = finale.stages[finale.stages.length - 1];
  const drop = (acts: Action[] | undefined, where: string): Action[] | undefined => {
    if (!acts?.some((a) => a.do === "win")) return acts;
    fix(`${where}: its win action went (an open world is won by finishing the finale ${finale.id})`);
    return acts.filter((a) => a.do !== "win");
  };
  for (const q of quests) {
    if (!q.mission) continue;
    q.stages.forEach((st, i) => {
      if (q === finale && st === last) return;
      st.then = drop(st.then, `mission ${q.id} stage ${i + 1}`)!;
      if (st.begin) st.begin = drop(st.begin, `mission ${q.id} stage ${i + 1}`);
    });
    if (q !== finale) q.rewards = drop(q.rewards, `mission ${q.id}`)!;
  }
}

/** What the chase helpers read of a spec. */
type ChaseWorld = Pick<GameSpec, "regions" | "npcs">;

/** The open district a route objective ends in: a region off the roads ends at the open district's door to it. */
function endDistrict(spec: ChaseWorld, to: string): string | undefined {
  const r = spec.regions.find((x) => x.id === to || x.landmarks.some((l) => l.id === to));
  if (!r || r.layout === "top_open") return r?.id;
  return spec.regions.find((x) => x.layout === "top_open" && x.connections.some((c) => c.to === r.id))?.id;
}

/**
 * Is `at` a fair place for a chase target to start: a named place in an open district other than the one the
 * chase ends in and the one the mission is taken in, and not the home? A chase run from where the mission is
 * taken, or from beside its finish line, is over before the player has a ride or a ram in (round A,
 * ringside-couriers-04). Judged from the spec's districts, before the world is built. With `open` (the districts
 * the player can be in when the mission is offered, `districtsOpenFor`), a place in any other district is not fair:
 * a target waiting behind a seal never sets off, and the ladder then turned the chase into a drive (review M6).
 */
export function fairChasePlace(spec: ChaseWorld, home: string, q: Quest, at: string, to: string, open?: ReadonlySet<string>): boolean {
  const districtOf = (id: string) => spec.regions.find((r) => r.id === id || r.landmarks.some((l) => l.id === id));
  const r = districtOf(at);
  if (!at || !r || r.layout !== "top_open" || at === home) return false;
  if (open && !open.has(r.id)) return false;
  const start = spec.npcs.find((n) => n.id === q.mission?.giver)?.at || q.mission?.at || "";
  return at !== start && r.id !== endDistrict(spec, to) && r.id !== districtOf(start)?.id;
}

/**
 * The first fair place for a chase target to start (fairChasePlace), or "" when the world has none. With `open`,
 * a fair place in an open district first; else any other place in an open district but the finish and the home;
 * never a place behind a seal.
 */
export function chaseStartPlace(spec: ChaseWorld, home: string, q: Quest, to: string, open?: ReadonlySet<string>): string {
  for (const r of spec.regions) {
    if (r.layout !== "top_open") continue;
    const l = r.landmarks.find((x) => fairChasePlace(spec, home, q, x.id, to, open));
    if (l) return l.id;
  }
  if (!open) return "";
  for (const r of spec.regions) {
    if (r.layout !== "top_open" || !open.has(r.id)) continue;
    const l = r.landmarks.find((x) => x.id !== to && x.id !== home);
    if (l) return l.id;
  }
  return "";
}

/**
 * The districts the player can be in when mission `q` is offered: those reached from the home's district (and the
 * giver's) through ways with no gate, or with a gate the missions before `q` (its quest requirements, followed back)
 * open: a quest gate on one of them, a flag or a key one of them gives. A district a later story mission promises to
 * open in its description (the seal `sealPromised` adds after this) is left out. Other gates count as shut.
 */
export function districtsOpenFor(spec: ChaseWorld, home: string, q: Quest, quests: readonly Quest[]): Set<string> {
  const byId = new Map(quests.map((x) => [x.id, x]));
  const before = new Set<string>();
  const walk = (id: string) => {
    for (const r of byId.get(id)?.mission?.requires ?? []) {
      if (r.kind !== "quest" || before.has(r.ref)) continue;
      before.add(r.ref);
      walk(r.ref);
    }
  };
  walk(q.id);
  const flags = new Set<string>();
  const items = new Set<string>();
  for (const id of before) {
    const b = byId.get(id);
    if (!b) continue;
    const acts = [...b.rewards, ...b.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])];
    for (const a of acts) {
      if (a.do === "set_flag") flags.add(a.ref);
      if (a.do === "give_item") items.add(a.ref);
    }
  }
  const promised = new Set<string>();
  for (const m of quests) {
    if (m.id === q.id || before.has(m.id) || m.mission?.kind !== "story") continue;
    if (m.rewards.some((a) => a.do === "set_flag")) for (const d of openingDistricts({ regions: spec.regions }, m.desc)) promised.add(d);
  }
  const districtOf = (id: string) => spec.regions.find((r) => r.id === id || r.landmarks.some((l) => l.id === id))?.id ?? "";
  const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
  const starts = [districtOf(home), giver?.region ?? "", districtOf(q.mission?.at ?? "")].filter(Boolean);
  if (!starts.length) {
    const first = spec.regions.find((r) => r.layout === "top_open");
    if (first) starts.push(first.id);
  }
  const passes = (gate: { kind: string; ref?: string } | undefined) =>
    !gate || (gate.kind === "quest" && before.has(gate.ref ?? "")) || (gate.kind === "flag" && flags.has(gate.ref ?? "")) || (gate.kind === "item" && items.has(gate.ref ?? ""));
  const byRegion = new Map(spec.regions.map((r) => [r.id, r]));
  const seen = new Set(starts);
  const queue = [...starts];
  while (queue.length) {
    const r = queue.shift()!;
    for (const c of byRegion.get(r)?.connections ?? []) {
      if (seen.has(c.to) || !passes(c.gate) || promised.has(c.to)) continue;
      // A crossing written on both sides holds shut while either side's gate does (the sim's rule).
      const back = byRegion.get(c.to)?.connections.find((x) => x.to === r);
      if (back && !passes(back.gate)) continue;
      seen.add(c.to);
      queue.push(c.to);
    }
  }
  return seen;
}
