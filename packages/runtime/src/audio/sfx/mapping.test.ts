import { describe, expect, it } from "vitest";
import { ITEM_KINDS, WEAPON_KINDS, type SimEvent } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { blockMaterial } from "./materials";
import { enemy, entity, testSpec, testState } from "../testkit";
import { EVENT_SOUNDS, EventMapper, PAN_MAX, STREAK_WINDOW } from "./mapping";
import { SOUND_NAMES, soundDef, soundLength } from "./sounds";

/** One sample of every SimEvent type. The mapped type makes a missing one a type error. */
const SAMPLES: { [K in SimEvent["t"]]: Extract<SimEvent, { t: K }> } = {
  hit: { t: "hit", target: 2, source: 1, dmg: 10, x: 12, y: 5, crit: false, element: "none", killed: false },
  player_hurt: { t: "player_hurt", dmg: 10, x: 10, y: 5 },
  blocked: { t: "blocked", target: 2, x: 11, y: 5 },
  death: { t: "death", id: 2, kind: "enemy", ref: "mill_rat", x: 12, y: 5 },
  spawn: { t: "spawn", id: 3, kind: "enemy", ref: "mill_rat", x: 14, y: 5 },
  move_fx: { t: "move_fx", fx: "jump", id: 1, x: 10, y: 5 },
  attack: { t: "attack", id: 1, weapon: "lantern_swing", kind: "melee_swing", x: 10, y: 5, dir: 0, combo: 0 },
  shoot: { t: "shoot", id: 2, variant: "ink", x: 12, y: 5, dir: 3 },
  tell: { t: "tell", id: 2, pattern: "charge", x: 12, y: 5 },
  explosion: { t: "explosion", x: 12, y: 5, r: 2, element: "fire" },
  pickup: { t: "pickup", item: "glim", n: 1, x: 10, y: 5 },
  object: { t: "object", id: 9, ref: "chest_1", type: "chest", state: "open", x: 11, y: 5 },
  checkpoint: { t: "checkpoint", x: 10, y: 5 },
  quest: { t: "quest", quest: "q", state: "started", text: "" },
  toast: { t: "toast", text: "hi" },
  banner: { t: "banner", text: "Region", sub: "" },
  hint: { t: "hint", about: "jump", text: "" },
  dialogue: { t: "dialogue", state: "open", id: "d" },
  boss: { t: "boss", ref: "b", state: "intro", phase: 0, bark: "" },
  wave: { t: "wave", n: 1, of: 3, state: "start" },
  ability: { t: "ability", ability: "dash" },
  levelup: { t: "levelup", level: 2 },
  upgrade: { t: "upgrade", id: "u" },
  shake: { t: "shake", amount: 1 },
  hitstop: { t: "hitstop", ticks: 3 },
  flash: { t: "flash", color: "#fff" },
  area: { t: "area", from: "a", to: "b" },
  ambience: { t: "ambience", lighting: "day", weather: "none", music: "eerie" },
  respawn: { t: "respawn", x: 10, y: 5 },
  end: { t: "end", result: "won", text: "" },
  // Open-world events (R2, docs/OPENWORLD.md).
  vehicle: { t: "vehicle", id: 3, ref: "car", state: "enter", x: 1, y: 1 },
  crash: { t: "crash", id: 3, x: 1, y: 1, speed: 12 },
  destruct: { t: "destruct", id: 3, kind: "vehicle", ref: "car", stage: "smoking", from: "dented", x: 1, y: 1, dir: 0, cause: "shot" },
  wanted: { t: "wanted", level: 2, from: 1 },
  crime: { t: "crime", crime: "theft", x: 1, y: 1 },
  weapon: { t: "weapon", weapon: "pistol", state: "reload" },
  money: { t: "money", n: 50, total: 120 },
  rep: { t: "rep", faction: "f", value: 40, attitude: "friendly" },
  mission: { t: "mission", quest: "q", state: "passed", title: "Q", text: "", reward: 50 },
  race: { t: "race", quest: "q", i: 1, of: 6, x: 1, y: 1 },
  clock: { t: "clock", phase: "night", day: 1 },
  discover: { t: "discover", poi: "p", name: "P", kind: "garage" },
  save: { t: "save", label: "Day 1" },
  block: { t: "block", state: "mined", block: "stone_rock", x: 1, y: 1, progress: 1 },
  craft: { t: "craft", recipe: "r", item: "plank", n: 4 },
  say: { t: "say", id: 4, who: "Rook", text: "Morning." },
  world_event: { t: "world_event", kind: "mugging", state: "start", text: "A thief is robbing someone. Stop him.", x: 14, y: 5 },
  companion: { t: "companion", npc: "rook", state: "joined" },
  call: { t: "call", from: "rook", name: "Rook", text: "They are on to you. Get off the main road." },
  act: { t: "act", n: 2, title: "The Docks", text: "The harbour is open. Find the foreman." },
  stealth: { t: "stealth", state: "noticed" },
  climb: { t: "climb", state: "up", x: 10, y: 5 },
  secret: { t: "secret", kind: "stash", found: 1, total: 6, x: 10, y: 5 },
  building: { t: "building", state: "enter", x: 10, y: 5 },
  need: { t: "need", need: "hunger", state: "low" },
  eat: { t: "eat", item: "stew" },
  tame: { t: "tame", creature: "hound", name: "Hound" },
  grown: { t: "grown", block: "wheat", x: 10, y: 5 },
  fish: { t: "fish", state: "catch", item: "trout" },
  job: { t: "job", job: "cab", state: "step", pay: 40, text: "Fare delivered." },
  property: { t: "property", property: "loft", state: "bought", n: 900 },
  busted: { t: "busted", cost: 50 },
  sell: { t: "sell", item: "hide", n: 2, money: 30 },
  lesson: { t: "lesson", about: "move", state: "show" },
};

/** Events that are purely visual or drive music through state. */
const SILENT = new Set([
  "shake", "hitstop", "flash", "ambience",
]);

const spec = testSpec();
const state = testState({ entities: [entity({}), enemy(2, 12), entity({ id: 7, kind: "boss", x: 14 })] });
const map = (events: SimEvent[], now = 0, m = new EventMapper(spec)) => m.map(events, state, now);
const sounds = (events: SimEvent[]) => map(events).map((c) => c.sound);

describe("event to sound mapping", () => {
  it("has a handler for every SimEvent type", () => {
    expect(Object.keys(EVENT_SOUNDS).sort()).toEqual(Object.keys(SAMPLES).sort());
  });

  it.each(Object.values(SAMPLES).map((e) => [e.t, e] as const))("%s maps to defined sounds", (t, e) => {
    const calls = map([e]);
    if (SILENT.has(t)) {
      expect(calls).toEqual([]);
      return;
    }
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) {
      expect(SOUND_NAMES).toContain(c.sound);
      expect(c.priority).toBeGreaterThanOrEqual(0);
      expect(c.priority).toBeLessThanOrEqual(10);
      expect(Math.abs(c.pan)).toBeLessThanOrEqual(PAN_MAX);
      expect(c.vol).toBeGreaterThan(0);
    }
  });

  it("gives the docs/FLESHOUT.md events their sounds, quiet for the frequent ones (G2)", () => {
    const s = SAMPLES;
    const one = (e: SimEvent) => map([e])[0]!;
    expect(sounds([{ ...s.world_event, state: "start" }, { ...s.world_event, state: "done" }, { ...s.world_event, state: "missed" }]))
      .toEqual(["event_start", "event_done", "event_missed"]);
    expect(sounds([{ ...s.fish, state: "cast" }, { ...s.fish, state: "bite" }, { ...s.fish, state: "catch" }, { ...s.fish, state: "miss" }]))
      .toEqual(["fish_cast", "fish_bite", "fish_catch", "fish_miss"]);
    expect(sounds([{ ...s.stealth, state: "hidden" }, { ...s.stealth, state: "noticed" }, { ...s.stealth, state: "spotted" }]))
      .toEqual(["stealth_hidden", "stealth_notice", "stealth_spotted"]);
    expect(sounds([{ ...s.job, state: "start" }, { ...s.job, state: "step" }, { ...s.job, state: "done" }, { ...s.job, state: "failed" }]))
      .toEqual(["job_start", "job_step", "job_done", "job_fail"]);
    expect(sounds([{ t: "need", need: "hunger", state: "ok" }])).toEqual([]);
    // Frequent sounds stay quiet and low; the moments the player must notice are loud and high.
    for (const e of [s.say, s.climb, s.grown, { ...s.job, state: "step" as const }]) {
      expect(one(e).priority).toBeLessThanOrEqual(5);
      expect(one(e).vol).toBeLessThanOrEqual(0.7);
    }
    for (const e of [s.act, s.busted, { ...s.fish, state: "bite" as const }, { ...s.stealth, state: "spotted" as const }]) {
      expect(one(e).priority).toBeGreaterThanOrEqual(9);
    }
    // One chatter blip and one crop chime per tick; a sale or income already voiced by money stays quiet.
    expect(sounds([s.say, { ...s.say, id: 5 }, s.grown, { ...s.grown, x: 11 }])).toHaveLength(2);
    expect(sounds([s.sell, { t: "money", n: 30, total: 30 }])).toEqual(["cash_in"]);
  });

  it("covers every variant of multi-state events", () => {
    const s = SAMPLES;
    expect(sounds([{ ...s.quest, state: "started" }, { ...s.quest, state: "advanced" }, { ...s.quest, state: "done" }]))
      .toEqual(["quest_start", "quest_advance", "quest_done"]);
    expect(sounds([{ ...s.dialogue, state: "open" }, { ...s.dialogue, state: "node" }, { ...s.dialogue, state: "close" }]))
      .toEqual(["dialogue_open", "dialogue_node", "dialogue_close"]);
    expect(sounds([{ ...s.boss, state: "intro" }, { ...s.boss, state: "phase" }, { ...s.boss, state: "defeated" }]))
      .toEqual(["boss_intro", "boss_phase", "boss_defeat"]);
    expect(sounds([{ ...s.wave, state: "start" }, { ...s.wave, state: "cleared" }])).toEqual(["wave_start", "wave_clear"]);
    expect(sounds([{ ...s.end, result: "won" }, { ...s.end, result: "lost" }])).toEqual(["win", "lose"]);
    const states = ["open", "close", "on", "off", "break", "use"] as const;
    expect(sounds(states.map((st) => ({ ...s.object, state: st })))).toEqual(["obj_open", "obj_close", "obj_on", "obj_off", "obj_break", "obj_use"]);
    const fx = ["jump", "double_jump", "land", "dash", "wall_jump", "step", "ground_pound", "splash", "bounce"] as const;
    expect(sounds(fx.map((f) => ({ ...s.move_fx, fx: f })))).toEqual([...fx]);
  });

  it("varies hits with crit and kill, and passes the element", () => {
    const [plain] = map([SAMPLES.hit]);
    expect(plain!.sound).toBe("hit");
    expect(plain!.params.element).toBe("none");
    expect(sounds([{ ...SAMPLES.hit, crit: true }])).toEqual(["crit"]);
    expect(sounds([{ ...SAMPLES.hit, killed: true }])).toEqual(["hit", "kill"]);
    expect(map([{ ...SAMPLES.hit, element: "ice" }])[0]!.params.element).toBe("ice");
    // Hits on the player are voiced by player_hurt instead.
    expect(sounds([{ ...SAMPLES.hit, target: 1 }])).toEqual([]);
    // A death already voiced by a kill hit is not doubled.
    expect(sounds([{ ...SAMPLES.hit, killed: true }, SAMPLES.death])).toEqual(["hit", "kill"]);
    expect(sounds([{ ...SAMPLES.death, kind: "player" }])).toEqual(["player_death"]);
  });

  it("gives every weapon kind an attack sound, with combo steps passed through", () => {
    for (const kind of Object.keys(WEAPON_KINDS)) {
      const out = sounds([{ ...SAMPLES.attack, kind }]);
      expect(out.length, kind).toBe(kind === "none" ? 0 : 1);
    }
    expect(map([{ ...SAMPLES.attack, combo: 2 }])[0]!.params.combo).toBe(2);
    expect(sounds([{ ...SAMPLES.attack, id: 2 }])).toEqual(["enemy_attack"]);
  });

  it("does not double the player's shot when the attack event already voiced it", () => {
    const atk = { ...SAMPLES.attack, kind: "ranged_shot" };
    expect(sounds([atk, { ...SAMPLES.shoot, id: 1 }])).toEqual(["shot"]);
    expect(sounds([{ ...SAMPLES.shoot, id: 1 }])).toEqual(["shot"]);
    expect(sounds([SAMPLES.shoot])).toEqual(["enemy_shot"]);
  });

  it("uses a heavier warning for boss tells", () => {
    expect(sounds([SAMPLES.tell])).toEqual(["tell"]);
    expect(sounds([{ ...SAMPLES.tell, id: 7 }])).toEqual(["boss_tell"]);
  });

  it("picks a pickup sound for every item kind", () => {
    const s = testSpec();
    // Every kind, open-world ones included, has its own sound. The four docs/FLESHOUT.md
    // kinds borrow one until the presentation pass; drop them from this list as they get theirs.
    const borrowed = ["food", "seed", "armor", "note"];
    const kinds = Object.keys(ITEM_KINDS).filter((k) => !borrowed.includes(k));
    s.items = kinds.map((kind) => ({ id: `it_${kind}`, name: kind, kind: kind as never, look: { tags: "" }, desc: "", ref: "", n: 1 }));
    const m = new EventMapper(s);
    const got = m.map(kinds.map((k) => ({ ...SAMPLES.pickup, item: `it_${k}` })), state, 0).map((c) => c.sound);
    expect(new Set(got).size).toBe(kinds.length);
  });

  it("climbs in pitch through a currency streak and resets after a pause", () => {
    const m = new EventMapper(spec);
    const coin = SAMPLES.pickup;
    const streak = [0, 0.2, 0.4, 0.6].map((t) => m.map([coin], state, t)[0]!.params.streak);
    expect(streak).toEqual([0, 1, 2, 3]);
    expect(m.map([coin], state, 0.6 + STREAK_WINDOW + 0.1)[0]!.params.streak).toBe(0);
    // Several coins in one tick also climb.
    expect(m.map([coin, coin, coin], state, 10).map((c) => c.params.streak)).toEqual([0, 1, 2]);
  });

  it("pans by position relative to the camera and quietens distant sounds", () => {
    const left = map([{ ...SAMPLES.explosion, x: 10 - 30 }])[0]!;
    const centre = map([{ ...SAMPLES.explosion, x: 10 }])[0]!;
    const right = map([{ ...SAMPLES.explosion, x: 16 }])[0]!;
    expect(left.pan).toBeCloseTo(-PAN_MAX);
    expect(centre.pan).toBe(0);
    expect(right.pan).toBeGreaterThan(0);
    expect(right.pan).toBeLessThan(PAN_MAX);
    expect(left.vol).toBeLessThan(centre.vol);
  });

  it("gives other entities' movement quieter, lower-priority sounds than the player's", () => {
    const mine = map([SAMPLES.move_fx])[0]!;
    const theirs = map([{ ...SAMPLES.move_fx, id: 2 }])[0]!;
    expect(theirs.vol).toBeLessThan(mine.vol);
    expect(theirs.priority).toBeLessThan(mine.priority);
  });
});

describe("open-world events", () => {
  const city = OPEN_FIXTURES.open_saltmarrow!;
  const vale = OPEN_FIXTURES.open_sundered_vale!;
  const s = SAMPLES;

  it("gives every state of the multi-state open-world events its own sound", () => {
    const veh = ["enter", "exit", "wreck", "horn", "siren_on", "siren_off", "skid"] as const;
    expect(new Set(sounds(veh.map((st) => ({ ...s.vehicle, state: st })))).size).toBe(veh.length);
    const weap = ["switch", "reload", "reloaded", "empty", "pickup"] as const;
    expect(new Set(sounds(weap.map((st) => ({ ...s.weapon, state: st })))).size).toBe(weap.length);
    const mis = ["offered", "started", "passed", "failed", "retry", "abandoned"] as const;
    expect(new Set(sounds(mis.map((st) => ({ ...s.mission, state: st })))).size).toBe(mis.length);
    const phases = ["dawn", "day", "dusk", "night"] as const;
    expect(sounds(phases.map((p) => ({ ...s.clock, phase: p })))).toEqual(["clock_dawn", "clock_day", "clock_dusk", "clock_night"]);
    const blk = ["hit", "mined", "placed"] as const;
    expect(sounds(blk.map((st) => ({ ...s.block, state: st })))).toEqual(["block_hit", "block_break", "block_place"]);
  });

  it("raises and lowers the wanted stinger, and pays in and out", () => {
    expect(sounds([{ ...s.wanted, level: 3, from: 2 }])).toEqual(["wanted_up"]);
    expect(sounds([{ ...s.wanted, level: 1, from: 2 }])).toEqual(["wanted_down"]);
    expect(sounds([{ ...s.money, n: 40 }, { ...s.money, n: -10 }])).toEqual(["cash_in", "cash_out"]);
    expect(sounds([{ ...s.race, i: 2, of: 6 }, { ...s.race, i: 6, of: 6 }])).toEqual(["race_gate", "race_finish"]);
    expect(sounds([{ ...s.rep, value: -40, attitude: "hostile" }])).toEqual(["rep_down"]);
  });

  it("bangs for guns in an arsenal game, and enemies shoot guns there too", () => {
    const m = new EventMapper(city);
    const gun = city.weapons.find((w) => w.ammo && w.kind === "ranged_shot");
    expect(gun, "the city fixture has a single-shot gun").toBeTruthy();
    const atk = { ...s.attack, weapon: gun!.id, kind: "ranged_shot" };
    expect(m.map([atk], state, 0).map((c) => c.sound)).toEqual(["gunshot"]);
    expect(m.map([s.shoot], state, 0).map((c) => c.sound)).toEqual(["gunshot"]);
    // The same kind without ammo in a classic game keeps the fantasy shot.
    expect(sounds([{ ...s.attack, kind: "ranged_shot" }])).toEqual(["shot"]);
    expect(sounds([{ ...s.attack, kind: "ranged_auto" }, { ...s.attack, kind: "ranged_spray" }])).toEqual(["gun_auto", "gun_spray"]);
  });

  it("voices mining by what the block is made of", () => {
    const m = new EventMapper(vale);
    const mats = new Set<string>();
    for (const b of vale.blocks ?? []) {
      const [c] = m.map([{ ...s.block, block: b.id, state: "hit", progress: 0.5 }], state, 0);
      mats.add(c!.params.material!);
      expect(c!.params.material).toBe(blockMaterial(b));
    }
    expect(mats.size, [...mats].join(",")).toBeGreaterThanOrEqual(3);
    expect(blockMaterial({ kind: "tree", name: "Oak", look: { tags: "oak tree" } } as never)).toBe("wood");
    expect(blockMaterial({ kind: "ore", name: "Iron Ore", look: { tags: "iron ore in stone" } } as never)).toBe("metal");
    expect(blockMaterial({ kind: "station", name: "Furnace", look: { tags: "stone furnace" } } as never)).toBe("stone");
  });

  it("does not double a mission's jingle with its quest's, nor a money change with its coin pickup", () => {
    const passed = { ...s.mission, quest: "q", state: "passed" as const };
    expect(sounds([passed, { ...s.quest, quest: "q", state: "done" }])).toEqual(["mission_pass"]);
    expect(sounds([{ ...s.quest, quest: "q", state: "advanced" }, passed])).toEqual(["quest_advance", "mission_pass"]);
    const coin = { ...s.pickup, item: "glim" };
    expect(sounds([coin, { ...s.money, n: 1 }])).toEqual(["pickup_currency"]);
  });
});

describe("sound recipes", () => {
  it.each([...SOUND_NAMES])("%s has finite, positive layers", (name) => {
    for (const params of [{}, { element: "fire", strength: 1, combo: 2, streak: 14, key: 67 }]) {
      const def = soundDef(name, params);
      expect(def.layers.length).toBeGreaterThan(0);
      const len = soundLength(def);
      expect(len).toBeGreaterThan(0.01);
      expect(len).toBeLessThan(4);
      for (const l of def.layers) {
        expect(l.vol).toBeGreaterThan(0);
        expect(l.vol).toBeLessThanOrEqual(1);
        expect(l.env.d).toBeGreaterThan(0);
        for (const f of [l.k === "noise" ? l.f : l.f, "f2" in l ? l.f2 : undefined]) {
          if (f !== undefined) { expect(Number.isFinite(f)).toBe(true); expect(f).toBeGreaterThan(10); expect(f).toBeLessThan(20000); }
        }
      }
    }
  });

  it("varies hits by element", () => {
    const base = soundDef("hit", { element: "none" }).layers.length;
    for (const el of ["fire", "ice", "poison", "electric", "arcane"]) expect(soundDef("hit", { element: el }).layers.length).toBeGreaterThan(base);
  });

  it("puts jingles in the music's key", () => {
    const inC = soundDef("quest_done", { key: 60 }).layers[0]!;
    const inG = soundDef("quest_done", { key: 67 }).layers[0]!;
    expect(inC.k === "tone" && inG.k === "tone").toBe(true);
    expect((inG as { f: number }).f / (inC as { f: number }).f).toBeCloseTo(2 ** (7 / 12), 5);
  });

  it("climbs the currency pickup by scale steps", () => {
    const f = (streak: number) => (soundDef("pickup_currency", { key: 60, streak }).layers[0] as { f: number }).f;
    expect(f(1) / f(0)).toBeCloseTo(2 ** (2 / 12), 5);
    expect(f(7) / f(0)).toBeCloseTo(2, 5);
  });
});
