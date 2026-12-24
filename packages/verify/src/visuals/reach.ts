/**
 * Which visual states a game's mechanics can reach (feedback round, stream B; the visual plan).
 *
 * A pure, fast walk over the compiled spec: for every state in `VISUAL_STATES` (packages/spec/src/visuals.ts)
 * that something in this game can put on screen, one need naming the subject (a spec id, or "*" for
 * "anything of that family"), the mechanic that reaches it, a rough weight of how often a player sees it,
 * and the slot keys whose art would cover it, most specific first.
 *
 * It lives in @gen/verify, not in the pipeline, because the static check `visual.state_uncovered` needs it
 * and verify cannot import the pipeline; it needs only @gen/spec. The pipeline re-exports it
 * (packages/pipeline/src/visuals/reach.ts) and classes each need against the resolved assets.
 *
 * The vocabulary tables below are keyed by every vocab id, with an explicit "none" for ids that reach no
 * state, so a new archetype, pattern, weapon kind, object type, element or block kind fails to compile
 * here (and fails reach.test.ts) until someone decides what it shows.
 */
import type {
  AnimName, BlockKind, BossPattern, ElementId, EnemyArchetype, FxName, GameSpec, ObjectType, WeaponKind,
} from "@gen/spec";
import { WRECK_CLASS_OF, isOpenWorld, openTables, slot } from "@gen/spec";
import { usedEnemies } from "../structure";

/** One state a game can reach, for one subject. */
export interface VisualNeed {
  /** `VisualStateDef.id`, such as "vehicle.wreck". */
  state: string;
  /** A spec id (vehicle, enemy, boss, object, block id), "player", or "*" for the family as a whole. */
  subject: string;
  /** The mechanic, in a few words: "vehicles take damage from crashes and guns". */
  why: string;
  /** Rough weight of how often a player sees it; only used for ordering. */
  seen: number;
  /** Slot keys whose art covers it, most specific first (`slot.state`, `slot.wreck`, `slot.fx`, a base slot with `frame`). */
  slots: string[];
  /** For a state drawn as a frame of the base asset: the frame. A base slot covers the state only when its asset has it. */
  frame?: AnimName;
}

type Reach<K extends string> = Record<K, readonly string[] | "none">;

/** Explosions and broken walls a player weapon kind makes. Ranged kinds that arc in the top view lob and explode too (see `arcs`). */
export const WEAPON_REACH: Reach<WeaponKind> = {
  melee_swing: "none", melee_thrust: "none", melee_spin: "none",
  ranged_shot: "none", ranged_charge: "none", ranged_auto: "none", ranged_spray: "none", auto_shot: "none",
  thrown_bomb: ["world.explosion", "object.broken"],
  boomerang: "none", orbit: "none", aura: "none", heal_pulse: "none", none: "none",
};
/** Weapon kinds that fire through the shared shot (sim combat/weapons.ts `shoot`): with `arc` in the top view the shot is lobbed and explodes where it lands. */
const ARC_LOBS = new Set<WeaponKind>(["ranged_shot", "ranged_charge", "ranged_auto", "auto_shot"]);

/** States an enemy archetype reaches besides hurt and dead (which every enemy has). */
export const ARCHETYPE_REACH: Reach<EnemyArchetype> = {
  walker: "none", chaser: "none", swarm: "none", splitter: "none",
  charger: ["enemy.tell"], hopper: ["enemy.tell"], flyer: ["enemy.tell"], shooter: ["enemy.tell"], turret: ["enemy.tell"],
  shielded: ["enemy.tell"], ambusher: ["enemy.tell"], spawner: ["enemy.tell"], brute: ["enemy.tell"], sniper: ["enemy.tell"],
  teleporter: ["enemy.tell"], healer: ["enemy.tell"], orbiter: ["enemy.tell"], guard: ["enemy.tell"],
  lobber: ["enemy.tell", "world.explosion"],
  exploder: ["enemy.tell", "world.explosion"],
};

/** States a boss pattern reaches besides the boss's hurt, tell and dead. */
export const PATTERN_REACH: Reach<BossPattern> = {
  charge: "none", slam: "none", fan: "none", ring: "none", spiral: "none", aimed_burst: "none", summon: "none",
  laser_sweep: "none", leap: "none", teleport_strike: "none", wall: "none", spikes: "none", shield_phase: "none",
  sweep_melee: "none", dash_combo: "none",
  rain: ["world.explosion"],
  bomb_lob: ["world.explosion"],
  enrage: ["boss.enraged"],
};

/** The status state an element puts its target in (`<family>.<status>`). */
export const ELEMENT_REACH: Record<ElementId, "burning" | "chilled" | "poisoned" | "shocked" | "none"> = {
  none: "none", arcane: "none", fire: "burning", ice: "chilled", poison: "poisoned", electric: "shocked",
};

/** States an object type shows (sim objects/index.ts: which anims it sets, which break). */
export const OBJECT_REACH: Reach<ObjectType> = {
  chest: ["object.open", "object.closed"],
  door: ["object.open", "object.closed"],
  switch: ["object.on", "object.off"],
  pressure_plate: ["object.on", "object.off"],
  torch: ["object.on", "object.off"],
  flame_jet: ["object.on", "object.off"],
  laser_gate: ["object.on", "object.off"],
  checkpoint: ["object.on"], portal: ["object.on"], altar: ["object.on"], bounce_pad: ["object.on"], campfire: ["object.on"],
  breakable: ["object.broken"],
  pylon: ["object.broken", "object.on"],
  push_block: "none", sign: "none", pickup: "none", spikes: "none", saw: "none", crusher: "none",
  moving_platform: "none", falling_platform: "none", ladder: "none", safehouse: "none", bed: "none",
  storage: "none", garage: "none", race_gate: "none",
};

/** What breaking a block of a kind shows, and the debris it throws. Plants and crops are picked in one go: no cracks. */
export const BLOCK_REACH: Record<BlockKind, { states: readonly string[]; debris?: FxName }> = {
  tree: { states: ["block.cracked", "block.mined"], debris: "debris_wood" },
  built: { states: ["block.cracked", "block.mined"], debris: "debris_wood" },
  station: { states: ["block.cracked", "block.mined"], debris: "debris_wood" },
  rock: { states: ["block.cracked", "block.mined"], debris: "debris_stone" },
  ore: { states: ["block.cracked", "block.mined"], debris: "debris_stone" },
  seal: { states: ["block.cracked", "block.mined"], debris: "debris_stone" },
  soil: { states: ["block.cracked", "block.mined"] },
  light: { states: ["block.mined"] },
  plant: { states: ["block.mined"] },
  crop: { states: ["block.mined"] },
};

/** Behaviour steps (spec.behaviors) that reach a state. */
const STEP_REACH: Record<string, readonly string[]> = {
  shoot_at_player: ["enemy.tell"], shoot_ring: ["enemy.tell"], explode: ["enemy.tell", "world.explosion"], play_tell: ["enemy.tell"],
};

/** Rough weights for ordering: the player's own states most, a rare object state least. */
const SEEN: Record<string, number> = {
  "player.hurt": 100, "enemy.hurt": 90, "enemy.dead": 80, "enemy.tell": 70, "boss.hurt": 60, "boss.tell": 60,
  "world.explosion": 55, "vehicle.dented": 50, "vehicle.smoking": 40, "block.cracked": 45, "block.mined": 45,
  "vehicle.burning": 30, "vehicle.explode": 30, "vehicle.wreck": 35, "player.dead": 30, "boss.dead": 20, "boss.phase": 20,
  "object.broken": 25, "object.open": 15, "object.closed": 15, "object.on": 15, "object.off": 10,
};
const seenOf = (state: string, k = 1) => Math.round((SEEN[state] ?? 20) * k);

const listOf = (r: readonly string[] | "none" | undefined): readonly string[] => (r && r !== "none" ? r : []);

/** Every state the game's mechanics can reach, most seen first. Pure; a few hundred microseconds on the reference games. */
export function reachableStates(spec: GameSpec): VisualNeed[] {
  const out: VisualNeed[] = [];
  const add = (n: VisualNeed) => out.push(n);
  const fx = (...names: (FxName | undefined)[]) => names.filter((x): x is FxName => !!x).map((x) => slot.fx(x));
  const top = spec.meta.view === "top";
  const regionBiome = new Map(spec.regions.map((r) => [r.id, r.biome]));

  /* ---------------------------------------------------------------- vehicles */
  const { vehicles, blocks } = isOpenWorld(spec) ? openTables(spec) : { vehicles: [], blocks: [] };
  const wrecking = vehicles.filter((v) => WRECK_CLASS_OF[v.kind]);
  for (const v of wrecking) {
    const { cls, legacy } = WRECK_CLASS_OF[v.kind]!;
    const base = slot.vehicle(v.id);
    const k = 1 + v.traffic / 5;
    const why = "vehicles take damage from crashes and guns";
    add({ state: "vehicle.dented", subject: v.id, why, seen: seenOf("vehicle.dented", k), slots: [slot.state(base, "dented")] });
    add({ state: "vehicle.smoking", subject: v.id, why, seen: seenOf("vehicle.smoking", k), slots: [slot.state(base, "smoking"), ...fx("smoke")] });
    add({ state: "vehicle.burning", subject: v.id, why: "a vehicle at no health burns before it blows", seen: seenOf("vehicle.burning", k), slots: [slot.state(base, "burning"), ...fx("fire")] });
    add({ state: "vehicle.explode", subject: v.id, why: "a burning vehicle explodes", seen: seenOf("vehicle.explode", k), slots: [slot.state(base, "explode"), ...fx(v.kind === "boat" ? "water_blast" : undefined, "explosion")] });
    add({
      state: "vehicle.wreck", subject: v.id, why: "the hulk stays where the vehicle blew", seen: seenOf("vehicle.wreck", k),
      slots: [slot.state(base, "wreck"), slot.wreck(cls), ...(legacy !== cls ? [slot.wreck(legacy)] : [])],
    });
  }

  /* ----------------------------------------------------- elements and blasts */
  const weapons = new Map(spec.weapons.map((w) => [w.id, w]));
  const behaviors = new Map(spec.behaviors.map((b) => [b.id, b]));
  const stepStates = (behaviorId: string): string[] => {
    const b = behaviors.get(behaviorId);
    if (!b) return [];
    return b.states.flatMap((s) => [...s.enter, ...s.tick]).flatMap((st) => [...(STEP_REACH[st.do] ?? [])]);
  };
  /** Elements the player's side deals (to enemies and bosses), and the explosions they cause. */
  const playerElements = new Set<string>();
  const explosionWhy: string[] = [];
  let playerBreaks = false;
  for (const w of spec.weapons) {
    playerElements.add(w.element);
    const r = listOf(WEAPON_REACH[w.kind]);
    const lobs = top && w.arc && ARC_LOBS.has(w.kind);
    if (r.includes("world.explosion") || lobs) {
      explosionWhy.push(`weapon ${w.id} explodes`);
      playerBreaks = true;
    }
  }
  if (spec.player.abilities.includes("ground_pound")) playerBreaks = true;
  if (wrecking.length) {
    explosionWhy.push("vehicles explode");
    playerElements.add("fire");
  }
  /** Elements that reach the player. */
  const hostileElements = new Set<string>();
  if (wrecking.length) hostileElements.add("fire");

  /* ------------------------------------------------------------------ enemies */
  const appears = usedEnemies(spec);
  for (const e of spec.enemies) {
    if (!appears.has(e.id)) continue;
    const base = slot.enemy(e.id);
    const extra = new Set([...listOf(ARCHETYPE_REACH[e.archetype]), ...(e.behavior ? stepStates(e.behavior) : [])]);
    hostileElements.add(e.element);
    add({ state: "enemy.hurt", subject: e.id, why: "enemies are hit", seen: seenOf("enemy.hurt"), slots: [slot.state(base, "hurt"), base], frame: "hurt" });
    add({ state: "enemy.dead", subject: e.id, why: "enemies die", seen: seenOf("enemy.dead"), slots: [slot.state(base, "dead"), base], frame: "dead" });
    if (extra.has("enemy.tell")) add({ state: "enemy.tell", subject: e.id, why: `${e.archetype} winds up before it attacks`, seen: seenOf("enemy.tell"), slots: [slot.state(base, "tell"), base], frame: "tell" });
    if (extra.has("world.explosion")) explosionWhy.push(`enemy ${e.id} explodes`);
  }

  /* -------------------------------------------------------------------- bosses */
  for (const b of spec.bosses) {
    const base = slot.boss(b.id);
    add({ state: "boss.hurt", subject: b.id, why: "bosses are hit", seen: seenOf("boss.hurt"), slots: [slot.state(base, "hurt"), base], frame: "hurt" });
    add({ state: "boss.tell", subject: b.id, why: "every boss attack is telegraphed", seen: seenOf("boss.tell"), slots: [slot.state(base, "tell"), base], frame: "tell" });
    add({ state: "boss.dead", subject: b.id, why: "bosses are defeated", seen: seenOf("boss.dead"), slots: [slot.state(base, "dead"), base], frame: "dead" });
    if (b.phases.length > 1) add({ state: "boss.phase", subject: b.id, why: `${b.phases.length} phases`, seen: seenOf("boss.phase"), slots: [slot.state(base, "phase")] });
    const patterns = new Set(b.phases.flatMap((p) => p.attacks.map((a) => a.pattern)));
    for (const p of b.phases) for (const a of p.attacks) hostileElements.add(a.element);
    for (const p of patterns) {
      const r = listOf(PATTERN_REACH[p]);
      if (r.includes("world.explosion")) explosionWhy.push(`boss ${b.id} ${p}`);
      if (r.includes("boss.enraged")) add({ state: "boss.enraged", subject: b.id, why: "the enrage pattern", seen: seenOf("boss.enraged"), slots: [slot.state(base, "enraged")] });
    }
  }

  /* ------------------------------------------------------------------ statuses */
  // An element's status shows on whatever it hits: the player's side hits enemies and bosses (bosses are never
  // stunned), the hostile side hits the player.
  for (const el of [...playerElements].sort()) {
    const st = ELEMENT_REACH[el as ElementId] ?? "none";
    if (st === "none") continue;
    if (spec.enemies.length) add({ state: `enemy.${st}`, subject: "*", why: `${el} damage from the player's side`, seen: seenOf(`enemy.${st}`), slots: [] });
    if (spec.bosses.length && st !== "shocked") add({ state: `boss.${st}`, subject: "*", why: `${el} damage from the player's side`, seen: seenOf(`boss.${st}`), slots: [] });
  }
  for (const el of [...hostileElements].sort()) {
    const st = ELEMENT_REACH[el as ElementId] ?? "none";
    if (st !== "none") add({ state: `player.${st}`, subject: "player", why: `${el} damage from enemies or hazards`, seen: seenOf(`player.${st}`), slots: [] });
  }

  /* ------------------------------------------------------------------- the hero */
  const hazards = spec.objects.some((o) => ["spikes", "saw", "flame_jet", "crusher", "laser_gate"].includes(o.type));
  if (spec.enemies.length || spec.bosses.length || hazards || wrecking.length) {
    add({ state: "player.hurt", subject: "player", why: "the hero takes damage", seen: seenOf("player.hurt"), slots: [slot.state(slot.player(), "hurt"), slot.player()], frame: "hurt" });
    add({ state: "player.dead", subject: "player", why: "the hero can die", seen: seenOf("player.dead"), slots: [slot.state(slot.player(), "dead"), slot.player()], frame: "dead" });
  }

  /* ---------------------------------------------------------------- explosions */
  if (explosionWhy.length) {
    add({ state: "world.explosion", subject: "*", why: [...new Set(explosionWhy)].slice(0, 4).join("; "), seen: seenOf("world.explosion", Math.min(2, 0.5 + explosionWhy.length / 4)), slots: fx("explosion", "smoke") });
  }

  /* ------------------------------------------------------------------- objects */
  const FRAME: Record<string, AnimName> = { "object.open": "open", "object.closed": "closed", "object.on": "on", "object.off": "off" };
  for (const o of spec.objects) {
    const biome = regionBiome.get(o.region);
    const bases = [...(o.look ? [slot.object(o.id)] : []), ...(biome ? [slot.objectType(o.type, biome)] : [])];
    for (const st of listOf(OBJECT_REACH[o.type])) {
      const frame = FRAME[st];
      const why = st === "object.broken" ? `a ${o.type} breaks when hit` : `a ${o.type.replace(/_/g, " ")} changes state`;
      add({
        state: st, subject: o.id, why, seen: seenOf(st),
        slots: [...bases.map((b) => slot.state(b, st.slice("object.".length))), ...(frame ? bases : fx("debris_wood"))],
        ...(frame ? { frame } : {}),
      });
    }
  }
  // Weak wall tiles (regional layouts) break to the player's blasts and ground pounds.
  if (playerBreaks && spec.regions.some((r) => r.layout !== "top_open" && r.layout !== "top_interior")) {
    add({ state: "object.broken", subject: "*", why: "blasts and ground pounds break weak walls", seen: seenOf("object.broken"), slots: fx("debris_stone") });
  }

  /* -------------------------------------------------------------------- blocks */
  for (const b of blocks) {
    const r = BLOCK_REACH[b.kind];
    for (const st of r.states) {
      const s = st.slice("block.".length);
      add({
        state: st, subject: b.id, why: st === "block.cracked" ? `${b.kind} takes hits before it breaks` : `${b.kind} is ${b.kind === "tree" ? "felled" : "mined or picked"}`,
        seen: seenOf(st, 0.5 + b.abundance / 5), slots: [slot.state(slot.block(b.id), s), ...(st === "block.mined" ? fx(r.debris) : [])],
      });
    }
  }

  return dedupe(out).sort((a, b) => b.seen - a.seen || a.state.localeCompare(b.state) || a.subject.localeCompare(b.subject));
}

function dedupe(xs: VisualNeed[]): VisualNeed[] {
  const seen = new Set<string>();
  return xs.filter((x) => {
    const k = `${x.state}|${x.subject}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
}
