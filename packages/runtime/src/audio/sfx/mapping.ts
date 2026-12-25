import { FEEL_LIMITS, type FeelFx, type GameSpec, type ItemKind, type SimEvent, type SimState } from "@gen/spec";
import type { SoundName, SoundParams } from "./sounds";
import { blockMaterial } from "./materials";

export interface SfxCall {
  sound: SoundName;
  priority: number;
  vol: number;
  pan: number;
  params: SoundParams;
  delay?: number;
  duck?: { db: number; s: number };
}

type Handler<E> = (e: E, c: MapContext) => SfxCall[];
type EventSounds = { [K in SimEvent["t"]]: Handler<Extract<SimEvent, { t: K }>> };

export interface MapContext {
  state: SimState;
  now: number;
  playerId: number;
  at(x: number, y: number): { pan: number; vol: number };
  itemKind(id: string): ItemKind | undefined;
  batch: readonly SimEvent[];
  streak(): number;
  isGun(weaponId: string): boolean;
  guns: boolean;
  material(blockId: string): string;
  vehicleKind(ref: string): string;
}

export const PAN_SPAN = 12;
export const PAN_MAX = 0.75;

const call = (sound: SoundName, priority: number, extra: Partial<SfxCall> = {}): SfxCall =>
  ({ sound, priority, vol: 1, pan: 0, params: {}, ...extra });
const placed = (c: MapContext, x: number, y: number, sound: SoundName, priority: number, extra: Partial<SfxCall> = {}): SfxCall => {
  const p = c.at(x, y);
  return call(sound, priority, { ...extra, pan: p.pan, vol: (extra.vol ?? 1) * p.vol });
};

const WEAPON_SOUNDS: Record<string, SoundName | null> = {
  melee_swing: "swing", melee_thrust: "thrust", melee_spin: "spin", ranged_shot: "shot", ranged_charge: "charge_shot",
  thrown_bomb: "bomb_throw", boomerang: "boomerang", orbit: "orbit", aura: "aura", auto_shot: "auto_shot",
  heal_pulse: "heal_pulse", none: null,
  ranged_auto: "gun_auto", ranged_spray: "gun_spray",
};

const PICKUP_SOUNDS: Record<ItemKind, SoundName> = {
  key: "pickup_key", consumable: "pickup_item", quest: "pickup_quest", currency: "pickup_currency",
  ability: "pickup_ability", upgrade: "pickup_upgrade", weapon: "pickup_weapon", collectible: "pickup_collectible", heal: "pickup_heal",
  tool: "pickup_tool", block: "pickup_block", material: "pickup_material", ammo: "pickup_ammo", vehicle: "pickup_vehicle", blueprint: "pickup_blueprint",
  food: "pickup_item", seed: "pickup_material", armor: "pickup_tool", note: "pickup_quest",
};

const VEHICLE_SOUNDS = {
  enter: "veh_enter", exit: "veh_exit", wreck: "veh_wreck", horn: "horn", siren_on: "siren_on", siren_off: "siren_off", skid: "skid",
} as const;
const WEAPON_STATE_SOUNDS = {
  switch: "weapon_switch", reload: "reload", reloaded: "reloaded", empty: "gun_empty", pickup: "pickup_weapon",
} as const;
const MISSION_SOUNDS = {
  offered: "mission_offer", started: "mission_start", passed: "mission_pass", failed: "mission_fail", retry: "mission_retry", abandoned: "ui_back",
} as const;
const MISSION_PRIORITY = { offered: 7, started: 8, passed: 10, failed: 10, retry: 7, abandoned: 5 } as const;
const BLOCK_SOUNDS = { hit: "block_hit", mined: "block_break", placed: "block_place" } as const;

const COMPANION_SOUNDS = { joined: "companion_join", left: "ui_back", down: "companion_down", up: "companion_up" } as const;
const STEALTH_SOUNDS = { hidden: "stealth_hidden", noticed: "stealth_notice", spotted: "stealth_spotted" } as const;
const EVENT_STATE_SOUNDS = { start: "event_start", done: "event_done", missed: "event_missed" } as const;
const FISH_SOUNDS = { cast: "fish_cast", bite: "fish_bite", catch: "fish_catch", miss: "fish_miss" } as const;
const JOB_SOUNDS = { start: "job_start", step: "job_step", done: "job_done", failed: "job_fail" } as const;

const OBJECT_SOUNDS = { open: "obj_open", close: "obj_close", on: "obj_on", off: "obj_off", break: "obj_break", use: "obj_use" } as const;

const FEEL_SOUNDS: Record<FeelFx, { sound: SoundName; priority: number; vol: number; full: number } | null> = {
  crouch: { sound: "feel_crouch", priority: 2, vol: 0.6, full: 1 },
  stand: { sound: "feel_stand", priority: 2, vol: 0.5, full: 1 },
  slide: { sound: "feel_slide", priority: 5, vol: 0.9, full: 10 },
  slide_end: null,
  mantle: { sound: "feel_mantle", priority: 5, vol: 0.9, full: 0.6 },
  hard_land: { sound: "feel_land", priority: 6, vol: 1, full: FEEL_LIMITS.hardLand * 2 },
  aim: { sound: "feel_aim", priority: 3, vol: 0.6, full: 1 },
  unaim: null,
  holster: { sound: "feel_holster", priority: 4, vol: 0.8, full: 0.6 },
  draw: { sound: "feel_draw", priority: 5, vol: 0.9, full: 0.6 },
  round: { sound: "feel_round", priority: 5, vol: 0.9, full: 8 },
  kick: null,
};
const FEEL_SWAPS = new Set<FeelFx>(["holster", "draw"]);

export const BLAST_DUCK = { db: -6, s: 0.4 } as const;
const BLAST_SIZE: Record<string, number> = { heavy: 1, boat: 0.9, cart: 0.6, car: 0.7, fast_car: 0.7, hover: 0.6, bike: 0.4, mount: 0.4 };

type Destruct = Extract<SimEvent, { t: "destruct" }>;

export const DESTRUCT_STAGE_SOUNDS: Record<Destruct["stage"], SoundName | null> = {
  intact: null, dented: "metal_crunch", smoking: "engine_cough", burning: "veh_wreck", wreck: "veh_blast", gone: null,
};

export function destructSounds(e: Destruct, c: MapContext): SfxCall[] {
  const sound = DESTRUCT_STAGE_SOUNDS[e.stage];
  if (!sound) return [];
  if (e.stage === "burning" && c.batch.some((b) => b.t === "vehicle" && b.state === "wreck" && b.id === e.id)) return [];
  if (e.stage === "dented" && c.batch.some((b) => b.t === "crash" && b.id === e.id)) return [];
  if (e.stage === "wreck") {
    const size = BLAST_SIZE[c.vehicleKind(e.ref)] ?? BLAST_SIZE.car!;
    return [placed(c, e.x, e.y, sound, 9, { duck: BLAST_DUCK, params: { strength: size } })];
  }
  const priority = e.stage === "burning" ? 8 : 5;
  return [placed(c, e.x, e.y, sound, priority, { vol: e.stage === "dented" ? 0.8 : e.stage === "smoking" ? 0.7 : 1 })];
}

const POWER_ON: Record<string, SoundName> = {
  gravity_flip: "power_gravity", time_stop: "power_time", recall: "power_recall", world_swap: "power_swap", size_shift: "power_size", pour: "power_pour",
};
const POWER_STATES = { off: "power_off", empty: "power_empty", ready: "power_ready", beat: "power_beat" } as const;
const POWER_LEVEL = { on: 1, use: 0.9, off: 0.7, empty: 0.7, ready: 0.5, beat: 0.45 } as const;

function powerSounds(e: Extract<SimEvent, { t: "power" }>, c: MapContext): SfxCall[] {
  const sound = e.state === "on" || e.state === "use" ? POWER_ON[e.power] ?? "ability" : POWER_STATES[e.state];
  const params: SoundParams = e.power === "pour" ? { element: c.state.power?.substance } : {};
  return [placed(c, e.x, e.y, sound, e.state === "beat" || e.state === "ready" ? 4 : 7, { vol: POWER_LEVEL[e.state], params })];
}

type StuffEvent = Extract<SimEvent, { t: "stuff" }>;
const STUFF_SOUNDS: Record<StuffEvent["what"], { sound: SoundName; priority: number; vol: number }> = {
  ignite: { sound: "stuff_ignite", priority: 5, vol: 0.8 }, douse: { sound: "stuff_douse", priority: 5, vol: 0.8 }, freeze: { sound: "stuff_freeze", priority: 5, vol: 0.8 }, melt: { sound: "stuff_melt", priority: 4, vol: 0.7 },
  charge: { sound: "stuff_charge", priority: 7, vol: 1 }, socket: { sound: "stuff_socket", priority: 8, vol: 1 }, collapse: { sound: "stuff_collapse", priority: 8, vol: 1 }, smoke: { sound: "stuff_smoke", priority: 3, vol: 0.6 },
};

function stuffSounds(e: StuffEvent, c: MapContext): SfxCall[] {
  if (c.batch.find((b) => b.t === "stuff" && b.what === e.what) !== e) return [];
  if (e.what === "collapse" && e.n === 0) return [placed(c, e.x, e.y, "stuff_creak", 7)];
  const { sound, priority, vol } = STUFF_SOUNDS[e.what];
  return [placed(c, e.x, e.y, sound, priority, { vol, params: { strength: Math.min(1, e.n / 8) } })];
}

const SHAPE_SOUNDS: Record<Extract<SimEvent, { t: "shape" }>["what"], SoundName> = {
  intel: "shape_find", clue: "shape_find", approach: "shape_moment", trouble: "shape_trouble", moment: "shape_moment", saved: "shape_saved", round: "wave_start",
  accused: "shape_trouble", raised: "shape_raised", razed: "shape_razed", heart: "shape_trouble",
};

export const EVENT_SOUNDS: EventSounds = {
  hit: (e, c) => {
    if (e.target === c.playerId) return [];
    const params = { element: e.element, strength: Math.min(1, e.dmg / 30) };
    const out = [placed(c, e.x, e.y, e.crit ? "crit" : "hit", e.crit ? 7 : 5, { params })];
    if (e.killed) out.push(placed(c, e.x, e.y, "kill", 7, { params }));
    return out;
  },
  player_hurt: (e, c) => [placed(c, e.x, e.y, "player_hurt", 9, { params: { strength: Math.min(1, e.dmg / 30) } })],
  blocked: (e, c) => [placed(c, e.x, e.y, "blocked", 6)],
  death: (e, c) => {
    if (e.kind === "player") return [call("player_death", 10)];
    if (e.kind !== "enemy") return [];
    if (c.batch.some((b) => b.t === "hit" && b.target === e.id && b.killed)) return [];
    return [placed(c, e.x, e.y, "enemy_death", 4)];
  },
  spawn: (e, c) => (e.kind === "enemy" ? [placed(c, e.x, e.y, "spawn", 1, { vol: 0.6 })] : []),
  move_fx: (e, c) => {
    const mine = e.id === c.playerId;
    const pri = e.fx === "step" ? 1 : mine ? 5 : 2;
    return [placed(c, e.x, e.y, e.fx, pri, { vol: mine ? 1 : 0.5 })];
  },
  attack: (e, c) => {
    if (e.id !== c.playerId) return [placed(c, e.x, e.y, "enemy_attack", 3, { vol: 0.8 })];
    if (e.kind === "ranged_shot" && c.isGun(e.weapon)) return [placed(c, e.x, e.y, "gunshot", 6)];
    const sound = e.kind in WEAPON_SOUNDS ? WEAPON_SOUNDS[e.kind] : "swing";
    return sound ? [placed(c, e.x, e.y, sound, 5, { params: { combo: e.combo } })] : [];
  },
  shoot: (e, c) => {
    if (e.id === c.playerId) {
      if (c.batch.some((b) => b.t === "attack" && b.id === c.playerId)) return [];
      return [placed(c, e.x, e.y, "shot", 4)];
    }
    if (c.guns) return [placed(c, e.x, e.y, "gunshot", 4, { vol: 0.6, params: { strength: 0.3 } })];
    return [placed(c, e.x, e.y, "enemy_shot", 3, { vol: 0.8 })];
  },
  tell: (e, c) => {
    const ent = c.state.entities.find((x) => x.id === e.id);
    return ent?.kind === "boss" ? [placed(c, e.x, e.y, "boss_tell", 8)] : [placed(c, e.x, e.y, "tell", 6)];
  },
  explosion: (e, c) => {
    if (e.source !== undefined && c.batch.some((b) => b.t === "destruct" && b.stage === "wreck" && b.id === e.source)) return [];
    return [placed(c, e.x, e.y, "explosion", 7, { params: { element: e.element, strength: Math.min(1, e.r / 4) } })];
  },
  pickup: (e, c) => {
    const kind = c.itemKind(e.item) ?? "consumable";
    const params: SoundParams = kind === "currency" ? { streak: c.streak() } : {};
    return [placed(c, e.x, e.y, PICKUP_SOUNDS[kind], 6, { params })];
  },
  object: (e, c) => [placed(c, e.x, e.y, OBJECT_SOUNDS[e.state], 5)],
  checkpoint: (e, c) => [placed(c, e.x, e.y, "checkpoint", 7)],
  quest: (e, c) => {
    if (e.state !== "advanced" && c.batch.some((b) => b.t === "mission" && b.quest === e.quest)) return [];
    return [call(e.state === "started" ? "quest_start" : e.state === "advanced" ? "quest_advance" : "quest_done", 8)];
  },
  toast: () => [call("toast", 4)],
  power: (e, c) => powerSounds(e, c),
  stuff: (e, c) => stuffSounds(e, c),
  scar: () => [call("banner", 8)],
  remember: () => [call("hint", 5)],
  shape: (e) => [call(SHAPE_SOUNDS[e.what], e.what === "trouble" || e.what === "moment" ? 9 : 7)],
  banner: () => [call("banner", 7)],
  hint: () => [call("hint", 4)],
  dialogue: (e) => [call(e.state === "open" ? "dialogue_open" : e.state === "node" ? "dialogue_node" : "dialogue_close", 5)],
  boss: (e) => [call(e.state === "intro" ? "boss_intro" : e.state === "phase" ? "boss_phase" : "boss_defeat", e.state === "phase" ? 9 : 10)],
  wave: (e) => [call(e.state === "start" ? "wave_start" : "wave_clear", 8)],
  ability: () => [call("ability", 9)],
  levelup: () => [call("levelup", 9)],
  upgrade: () => [call("upgrade", 7)],
  area: () => [call("area", 5)],
  respawn: (e, c) => [placed(c, e.x, e.y, "respawn", 8)],
  end: (e) => [call(e.result === "won" ? "win" : "lose", 10)],
  shake: () => [],
  hitstop: () => [],
  flash: () => [],
  ambience: () => [],
  vehicle: (e, c) => [placed(c, e.x, e.y, VEHICLE_SOUNDS[e.state], e.state === "wreck" ? 8 : e.state === "skid" ? 4 : 6, {
    vol: e.state === "siren_on" || e.state === "siren_off" ? 0.6 : 1,
  })],
  crash: (e, c) => [placed(c, e.x, e.y, "crash", 7, { params: { strength: Math.min(1, e.speed / 20) } })],
  destruct: (e, c) => destructSounds(e, c),
  wanted: (e) => {
    if (e.level === e.from) return [];
    return [call(e.level > e.from ? "wanted_up" : "wanted_down", 9)];
  },
  crime: (e, c) => [placed(c, e.x, e.y, "crime", 6, { vol: 0.8 })],
  weapon: (e, c) => {
    if (e.state === "switch" && c.batch.some((b) => b.t === "feel" && FEEL_SWAPS.has(b.fx))) return [];
    return [call(WEAPON_STATE_SOUNDS[e.state], e.state === "empty" ? 6 : 5)];
  },
  feel: (e, c) => {
    const s = FEEL_SOUNDS[e.fx];
    if (!s || e.id !== c.playerId) return [];
    return [call(s.sound, s.priority, { vol: s.vol, params: { strength: Math.max(0, Math.min(1, (e.n ?? s.full * 0.5) / s.full)) } })];
  },
  money: (e, c) => {
    if (e.n === 0) return [];
    if (e.n > 0 && c.batch.some((b) => b.t === "pickup" && c.itemKind(b.item) === "currency")) return [];
    return [call(e.n > 0 ? "cash_in" : "cash_out", 6)];
  },
  rep: (e) => [call(e.value >= 0 && e.attitude !== "hostile" ? "rep_up" : "rep_down", 5, { vol: 0.8 })],
  mission: (e) => [call(MISSION_SOUNDS[e.state], MISSION_PRIORITY[e.state])],
  race: (e, c) => [placed(c, e.x, e.y, e.i >= e.of ? "race_finish" : "race_gate", 8, { params: { strength: e.of > 0 ? e.i / e.of : 0 } })],
  clock: (e) => [call(`clock_${e.phase}`, 4, { vol: 0.8 })],
  discover: () => [call("discover", 7)],
  save: () => [call("save", 3, { vol: 0.7 })],
  block: (e, c) => [placed(c, e.x, e.y, BLOCK_SOUNDS[e.state], e.state === "hit" ? 4 : 6, {
    params: { material: c.material(e.block), strength: e.progress },
  })],
  craft: () => [call("craft", 7)],
  say: (e, c) => {
    if (c.batch.find((b) => b.t === "say") !== e) return [];
    const ent = c.state.entities.find((x) => x.id === e.id);
    return ent ? [placed(c, ent.x, ent.y, "say_blip", 2, { vol: 0.45 })] : [call("say_blip", 2, { vol: 0.35 })];
  },
  world_event: (e, c) => [placed(c, e.x, e.y, EVENT_STATE_SOUNDS[e.state], e.state === "missed" ? 6 : 7)],
  companion: (e) => [call(COMPANION_SOUNDS[e.state], e.state === "down" ? 8 : 6, { vol: e.state === "left" ? 0.7 : 1 })],
  call: () => [call("phone_call", 8)],
  act: () => [call("act_title", 10)],
  stealth: (e) => [call(STEALTH_SOUNDS[e.state], e.state === "spotted" ? 9 : e.state === "noticed" ? 7 : 3, { vol: e.state === "hidden" ? 0.6 : 1 })],
  climb: (e, c) => [placed(c, e.x, e.y, e.state === "zip" ? "zip" : "climb", 3, { vol: e.state === "zip" ? 0.8 : 0.6 })],
  secret: (e, c) => [placed(c, e.x, e.y, "secret_found", 8, { params: { strength: e.total > 0 ? e.found / e.total : 0 } })],
  building: (e, c) => [placed(c, e.x, e.y, e.state === "enter" ? "obj_open" : "obj_close", 4, { vol: 0.6 })],
  need: (e) => (e.state === "ok" ? [] : [call("need_low", e.state === "empty" ? 8 : 6, { params: { strength: e.state === "empty" ? 1 : 0 } })]),
  eat: () => [call("eat", 5, { vol: 0.8 })],
  tame: () => [call("tame", 8)],
  grown: (e, c) => {
    if (c.batch.find((b) => b.t === "grown") !== e) return [];
    return [placed(c, e.x, e.y, "grown", 2, { vol: 0.5 })];
  },
  fish: (e) => [call(FISH_SOUNDS[e.state], e.state === "bite" ? 9 : e.state === "catch" ? 7 : e.state === "cast" ? 4 : 5, { vol: e.state === "cast" ? 0.7 : 1 })],
  job: (e) => [call(JOB_SOUNDS[e.state], e.state === "step" ? 5 : 8, { vol: e.state === "step" ? 0.7 : 1 })],
  property: (e, c) => {
    if (e.state === "bought") return [call("property_buy", 9)];
    if (c.batch.some((b) => b.t === "money" && b.n > 0)) return [];
    return [call("cash_in", 4, { vol: 0.6 })];
  },
  busted: () => [call("busted", 10)],
  sell: (e, c) => {
    if (e.money <= 0 || c.batch.some((b) => b.t === "money" && b.n > 0)) return [];
    return [call("cash_in", 6)];
  },
  lesson: (e) => [call(e.state === "show" ? "lesson" : "lesson_done", 5, { vol: 0.7 })],
};

export const STREAK_WINDOW = 1.5;

export class EventMapper {
  private lastCoin = -Infinity;
  private streakN = 0;
  private items = new Map<string, ItemKind>();
  private gunIds = new Set<string>();
  private materials = new Map<string, string>();
  private vehicleKinds = new Map<string, string>();
  private guns: boolean;
  constructor(spec: GameSpec) {
    for (const it of spec.items) this.items.set(it.id, it.kind);
    this.guns = !!spec.open?.arsenal;
    if (spec.open) for (const w of spec.weapons) if (w.ammo) this.gunIds.add(w.id);
    for (const b of spec.blocks ?? []) this.materials.set(b.id, blockMaterial(b));
    for (const v of spec.vehicles ?? []) this.vehicleKinds.set(v.id, v.kind);
  }

  map(events: readonly SimEvent[], state: SimState, now: number): SfxCall[] {
    const cam = state.camera;
    const ctx: MapContext = {
      state,
      now,
      playerId: state.player.entity,
      batch: events,
      itemKind: (id) => this.items.get(id),
      isGun: (id) => this.gunIds.has(id),
      guns: this.guns,
      material: (id) => this.materials.get(id) ?? "stone",
      vehicleKind: (ref) => this.vehicleKinds.get(ref) ?? "car",
      at: (x, y) => {
        const dx = x - cam.x;
        const dy = y - cam.y;
        const pan = Math.max(-1, Math.min(1, dx / PAN_SPAN)) * PAN_MAX;
        const dist = Math.hypot(dx, dy);
        const vol = Math.max(0.35, Math.min(1, 1.25 - dist / 24));
        return { pan, vol };
      },
      streak: () => {
        this.streakN = now - this.lastCoin <= STREAK_WINDOW ? this.streakN + 1 : 0;
        this.lastCoin = now;
        return this.streakN;
      },
    };
    const out: SfxCall[] = [];
    for (const e of events) {
      const h = EVENT_SOUNDS[e.t] as Handler<SimEvent>;
      out.push(...h(e, ctx));
    }
    return out;
  }
}
