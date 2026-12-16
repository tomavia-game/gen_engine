import { describe, expect, it, vi } from "vitest";
import { ACTIONS, Button, type Action, type GameSpec, type Rule, type SimEvent } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { damage, hurtPlayer, kill } from "../combat/damage";
import { spawnEnemy } from "../spawn";
import { asciiWorld, run } from "../testing";
import { bareSpec, game, OPEN_TOP, world } from "../test-utils";
import { ACTION_IMPLS, COND_IMPLS, runActions } from "./index";
import { grantXp } from "./progression";

/** The 11 open-world actions (docs/OPENWORLD.md, "Contracts"): implemented by the open-world systems, not the core. */
const OPEN_ACTION_IDS = new Set(["add_wanted", "clear_wanted", "add_rep", "give_money", "give_vehicle", "spawn_vehicle", "set_time", "unlock_recipe", "fail_quest", "mark", "unmark", "call", "set_ending", "recruit", "dismiss", "world_event", "give_property"]);
import { giveItem } from "./items";
import { FIXTURES } from "@gen/spec/fixtures";

const rule = (id: string, on: Rule["on"], doA: Partial<Action>[], extra: Partial<Rule> = {}): Rule => ({
  id, on, ref: "", n: 0, if: [], once: true, do: doA.map((a) => ({ do: "toast", ref: "", n: 0, at: "", text: "", ...a })) as Action[], ...extra,
});

function topGame(mut?: (s: GameSpec) => void, map = OPEN_TOP): Game {
  return game(bareSpec("top", mut), world({ map, anchors: { lm: { x: 20, y: 6.5 } } }, "top"));
}
const has = (ev: SimEvent[], pred: (e: SimEvent) => boolean) => ev.some(pred);
const toast = (text: string) => (e: SimEvent) => e.t === "toast" && e.text === text;

describe("rules: triggers", () => {
  it("fires event triggers with ref and n matching, once or repeatedly", () => {
    const g = topGame((s) => {
      s.rules = [
        rule("start", "game_start", [{ text: "start" }]),
        rule("kill_any", "enemy_defeated", [{ text: "kill" }], { once: false }),
        rule("kill_rat", "enemy_defeated", [{ text: "rat" }], { ref: "mill_rat" }),
        rule("item", "item_collected", [{ text: "item" }], { ref: "glim" }),
        rule("flag", "flag_set", [{ text: "flag" }], { ref: "f" }),
        rule("qs", "quest_started", [{ text: "qs" }], { ref: "q" }),
        rule("qst", "quest_stage", [{ text: "qst2" }], { ref: "q", n: 2 }),
        rule("qd", "quest_done", [{ text: "qd" }], { ref: "q" }),
        rule("died", "player_died", [{ text: "died" }]),
        rule("dlg", "dialogue_ended", [{ text: "dlg" }], { ref: "fen_talk" }),
        rule("inter", "interact", [{ text: "inter" }], { ref: "baker_fen" }),
      ];
      s.quests = [{
        id: "q", title: "Q", desc: "", main: false, auto: false, next: "", rewards: [],
        stages: [
          { text: "a", objective: { type: "choice", ref: "s1", to: "", n: 1 }, then: [] },
          { text: "b", objective: { type: "choice", ref: "s2", to: "", n: 1 }, then: [] },
        ],
      }];
    });
    const events: SimEvent[] = [];
    // game_start already fired in the constructor (autostart)
    events.push(...g.drainEvents());
    expect(has(events, toast("start"))).toBe(true);
    const rat = spawnEnemy(g, "mill_rat", 10, 6.5, false)!;
    kill(g, rat, g.player.id);
    const rat2 = spawnEnemy(g, "mill_rat", 10, 6.5, false)!;
    kill(g, rat2, g.player.id);
    giveItem(g, "glim", 1);
    runActions(g, [{ do: "set_flag", ref: "f", n: 0, at: "", text: "" }, { do: "start_quest", ref: "q", n: 0, at: "", text: "" }]);
    runActions(g, [{ do: "set_flag", ref: "s1", n: 0, at: "", text: "" }, { do: "set_flag", ref: "s2", n: 0, at: "", text: "" }]);
    const e2 = g.drainEvents();
    expect(e2.filter(toast("kill")).length).toBe(2);
    expect(e2.filter(toast("rat")).length).toBe(1);
    for (const t of ["item", "flag", "qs", "qst2", "qd"]) expect(has(e2, toast(t)), t).toBe(true);
    hurtPlayer(g, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0 });
    expect(has(g.drainEvents(), toast("died"))).toBe(true);
  });

  it("polls timer, at_time, player_hp_below and var_reached", () => {
    const g = topGame((s) => {
      s.rules = [
        rule("tick", "timer", [{ do: "add_var", ref: "ticks", n: 1 }], { n: 1, once: false }),
        rule("at", "at_time", [{ text: "at2" }], { n: 2 }),
        rule("low", "player_hp_below", [{ text: "low" }], { n: 50, once: false }),
        rule("reach", "var_reached", [{ text: "reach3" }], { ref: "ticks", n: 3 }),
      ];
    });
    g.d.pl.godMode = true;
    const ev = run(g, 60 * 3 + 5);
    expect(g.state.vars.ticks).toBe(3);
    expect(has(ev, toast("at2"))).toBe(true);
    expect(has(ev, toast("reach3"))).toBe(true);
    g.player.hp = 10;
    expect(run(g, 2).filter(toast("low")).length).toBe(1);
    expect(run(g, 30).filter(toast("low")).length).toBe(0);
  });

  it("waves spawn the generator's listed w<n>_ enemies, wave by wave", () => {
    const spec = bareSpec("top", (s) => {
      s.regions.find((r) => r.id === "marsh_road")!.waves = { count: 2, seconds: 30 };
      s.regions.find((r) => r.id === "marsh_road")!.enemies = [{ enemy: "mill_rat", weight: 1 }];
    });
    const w = asciiWorld({ view: "top", id: "marsh_road", map: OPEN_TOP, legend: {} });
    const area = w.areas.marsh_road!;
    area.spawns.push(
      { uid: "w1_e1", kind: "enemy", ref: "marsh_slime", x: 4.5, y: 3.5, dormant: true },
      { uid: "w1_e2", kind: "enemy", ref: "marsh_slime", x: 24.5, y: 3.5, dormant: true },
      { uid: "w2_e3", kind: "enemy", ref: "ink_moth", x: 24.5, y: 8.5, dormant: true },
    );
    const g = game(spec, w);
    g.d.pl.godMode = true;
    run(g, 120);
    const live = () => (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive);
    expect(live().map((e) => e.ref).sort()).toEqual(["marsh_slime", "marsh_slime"]);
    expect(live().some((e) => Math.abs(e.x - 24.5) < 3 && Math.abs(e.y - 3.5) < 3)).toBe(true);
    // The view names the wave's living enemies, so the HUD can mark the last few (#30).
    expect([...(g.state.wave?.ids ?? [])].sort()).toEqual(live().map((e) => e.id).sort());
    for (const e of live()) kill(g, e, g.player.id);
    run(g, 240);
    expect(live().map((e) => e.ref)).toEqual(["ink_moth"]);
    expect(g.state.wave?.ids).toEqual(live().map((e) => e.id));
  });

  it("enter_region, enter_landmark, boss_phase, boss_defeated and wave_cleared fire", () => {
    const spec = bareSpec("top", (s) => {
      s.rules = [
        rule("reg", "enter_region", [{ text: "reg" }], { ref: "marsh_road" }),
        rule("lm", "enter_landmark", [{ text: "lm" }], { ref: "old_mill" }),
        rule("bp", "boss_phase", [{ text: "bp2" }], { ref: "the_unread", n: 2 }),
        rule("bd", "boss_defeated", [{ text: "bd" }], { ref: "the_unread" }),
        rule("wc", "wave_cleared", [{ text: "wave" }], { n: 1 }),
      ];
      s.regions.find((r) => r.id === "marsh_road")!.waves = { count: 1, seconds: 30 };
      s.regions.find((r) => r.id === "marsh_road")!.enemies = [{ enemy: "mill_rat", weight: 1 }];
    });
    const w = asciiWorld({ view: "top", id: "marsh_road", map: OPEN_TOP, anchors: { old_mill: { x: 20, y: 6.5 } }, legend: {} });
    const g = game(spec, w);
    g.d.pl.godMode = true;
    let ev = g.drainEvents();
    expect(has(ev, toast("reg"))).toBe(true);
    ev = run(g, 120, { moveX: 1 });
    expect(has(ev, toast("lm"))).toBe(true);
    // A wave starts; clear it.
    expect(g.state.wave?.of).toBe(1);
    run(g, 60);
    for (const e of g.state.entities as Entity[]) if (e.kind === "enemy") kill(g, e, g.player.id);
    ev = run(g, 15);
    expect(has(ev, toast("wave"))).toBe(true);
    expect(has(ev, (e) => e.t === "wave" && e.state === "cleared")).toBe(true);
    expect(g.state.wave).toBeNull();
    // Boss phases.
    const b = (spawnBossHelper(g));
    run(g, 120);
    damage(g, b, b.maxHp * 0.4, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
    expect(has(g.drainEvents(), toast("bp2"))).toBe(true);
  });
});

import { spawnBoss } from "../boss/machine";
function spawnBossHelper(g: Game): Entity {
  return spawnBoss(g, "the_unread", g.player.x + 3, g.player.y)!;
}

describe("rules: conditions", () => {
  it("evaluates every condition kind with its ops", () => {
    const g = topGame();
    const c = (test: string, ref: string, op: string, n = 0) => COND_IMPLS[test]!(g, { test, ref, op, n } as never);
    g.state.flags.a = true;
    expect(c("flag", "a", "is")).toBe(true);
    expect(c("flag", "a", "not")).toBe(false);
    g.state.vars.v = 5;
    expect(c("var", "v", "ge", 5)).toBe(true);
    expect(c("var", "v", "lt", 5)).toBe(false);
    expect(c("var", "v", "eq", 5)).toBe(true);
    giveItem(g, "glim", 3);
    expect(c("has_item", "glim", "is")).toBe(true);
    expect(c("has_item", "glim", "ge", 4)).toBe(false);
    expect(c("has_item", "cellar_key", "not")).toBe(true);
    expect(c("quest", "the_route", "inactive")).toBe(true);
    expect(c("in_region", "marsh_road", "is")).toBe(true);
    g.player.hp = g.player.maxHp / 2;
    expect(c("hp_pct", "", "le", 50)).toBe(true);
    expect(c("has_ability", "dash", "is")).toBe(true);
    expect(c("has_ability", "swim", "is")).toBe(false);
    expect(c("chance", "", "is", 100)).toBe(true);
    expect(c("chance", "", "is", 0)).toBe(false);
  });
});

describe("rules: actions", () => {
  it("every action has its effect", () => {
    const g = topGame((s) => {
      s.upgrades.push({ id: "fleet", name: "Fleet", desc: "x", stat: "move_speed", amount: 10, maxStacks: 2 });
      s.quests = structuredClone(FIXTURES.top_lanternfox!.quests);
      s.quests[0]!.auto = false;
      s.objects.push({ id: "secret_chest", type: "chest", name: "", region: "marsh_road", at: "", item: "glim", flag: "", text: "", hidden: true });
      s.objects.push({ id: "gate1", type: "door", name: "", region: "marsh_road", at: "", flag: "", item: "", text: "", hidden: false, gate: { kind: "flag", ref: "never", n: 1 } });
    }, OPEN_TOP);
    // Add the spec objects as world spawns.
    g.d.pl.godMode = true;
    const A = (a: Partial<Action>) => runActions(g, [{ do: "toast", ref: "", n: 0, at: "", text: "", ...a } as Action]);
    A({ do: "set_flag", ref: "x" });
    expect(g.state.flags.x).toBe(true);
    A({ do: "clear_flag", ref: "x" });
    expect(g.state.flags.x).toBe(false);
    A({ do: "set_var", ref: "v", n: 4 });
    A({ do: "add_var", ref: "v", n: 2 });
    expect(g.state.vars.v).toBe(6);
    A({ do: "give_item", ref: "glim", n: 3 });
    A({ do: "take_item", ref: "glim", n: 1 });
    expect(g.state.player.inventory.glim).toBe(2);
    g.player.hp = 10;
    A({ do: "heal", n: 50 });
    expect(g.player.hp).toBe(10 + Math.round(g.player.maxHp / 2));
    g.d.pl.godMode = false;
    const hp = g.player.hp;
    A({ do: "hurt", n: 10 });
    expect(g.player.hp).toBe(hp - Math.round(g.player.maxHp / 10));
    g.d.pl.godMode = true;
    A({ do: "spawn_enemy", ref: "mill_rat", n: 2 });
    expect((g.state.entities as Entity[]).filter((e) => e.kind === "enemy").length).toBe(2);
    A({ do: "spawn_enemy", ref: "mill_rat", n: 1, at: "lm" });
    const near = (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && Math.hypot(e.x - 20, e.y - 6.5) < 3);
    expect(near.length).toBe(1);
    A({ do: "spawn_item", ref: "heart_bun", at: "lm" });
    expect((g.state.entities as Entity[]).some((e) => e.kind === "pickup" && e.ref === "heart_bun")).toBe(true);
    let ev: SimEvent[] = [];
    A({ do: "toast", text: "t" });
    A({ do: "banner", text: "b" });
    A({ do: "hint", text: "h" });
    A({ do: "shake", n: 3 });
    A({ do: "set_music", ref: "eerie" });
    A({ do: "set_weather", ref: "rain" });
    A({ do: "set_lighting", ref: "dark" });
    ev = g.drainEvents();
    expect(has(ev, toast("t"))).toBe(true);
    expect(has(ev, (e) => e.t === "banner" && e.text === "b")).toBe(true);
    expect(has(ev, (e) => e.t === "hint" && e.text === "h")).toBe(true);
    expect(has(ev, (e) => e.t === "shake" && Math.abs(e.amount - 0.3) < 1e-9)).toBe(true);
    expect(g.state).toMatchObject({ music: "eerie", weather: "rain", lighting: "dark" });
    A({ do: "grant_ability", ref: "swim" });
    expect(g.state.player.abilities).toContain("swim");
    A({ do: "grant_upgrade", ref: "fleet" });
    expect(g.state.player.upgrades.fleet).toBe(1);
    g.player.x = 5.5;
    A({ do: "set_checkpoint" });
    expect(g.d.checkpoint.x).toBe(5.5);
    A({ do: "slow_time", n: 1 });
    run(g, 2);
    expect(g.state.timeScale).toBeLessThan(1);
    A({ do: "buff_enemies", n: 50 });
    expect((g.state.entities as Entity[]).find((e) => e.kind === "enemy")!.speedMul).toBe(1.5);
    A({ do: "start_quest", ref: "the_route" });
    expect(g.d.quests.find((q) => q.id === "the_route")?.state).toBe("active");
    A({ do: "advance_quest", ref: "the_route" });
    expect(g.d.quests.find((q) => q.id === "the_route")?.stage).toBe(1);
    A({ do: "start_dialogue", ref: "fen_talk" });
    expect(g.state.mode).toBe("dialogue");
    run(g, 1, { ui: { type: "dialogue_advance" } });
    run(g, 1, { ui: { type: "dialogue_advance" } });
    run(g, 1, { ui: { type: "close" } });
    expect(g.state.mode).toBe("playing");
    A({ do: "teleport", ref: "marsh_road", at: "lm" });
    expect(g.player.x).toBe(20);
    A({ do: "win", text: "yay" });
    expect(g.state.mode).toBe("won");
    expect(has(g.drainEvents(), (e) => e.t === "end" && e.text === "yay")).toBe(true);
  });

  it("open, close and reveal reach objects in this and other areas", () => {
    const spec = bareSpec("top");
    const w = asciiWorld({
      start: "a",
      areas: {
        a: { view: "top", region: "marsh_road", map: OPEN_TOP, spawns: [
          { uid: "d1", kind: "object", ref: "mill_door", x: 10.5, y: 6.5 },
          { uid: "c1", kind: "object", ref: "chest", objectType: "chest", x: 12.5, y: 6.5, props: { hidden: true, item: "glim" } },
        ] },
        b: { view: "top", region: "mill_cellars", map: OPEN_TOP, spawns: [{ uid: "d2", kind: "object", ref: "mill_door", x: 10.5, y: 6.5 }] },
      },
    });
    const g = game(spec, w);
    const door = (g.state.entities as Entity[]).find((e) => e.ref === "mill_door")!;
    expect(door.obj!.open).toBe(false);
    runActions(g, [{ do: "open", ref: "mill_door", n: 0, at: "", text: "" }]);
    expect(door.obj!.open).toBe(true);
    expect(g.d.areas.b!.objs.d2!.forced).toBe("open");
    runActions(g, [{ do: "close", ref: "mill_door", n: 0, at: "", text: "" }]);
    expect(door.obj!.open).toBe(false);
    const chest = (g.state.entities as Entity[]).find((e) => e.uid === "c1")!;
    expect(chest.flags & 128).toBeTruthy();
    runActions(g, [{ do: "reveal", ref: "c1", n: 0, at: "", text: "" }]);
    expect(chest.flags & 128).toBe(0);
  });

  it("lose ends the game", () => {
    const g = topGame();
    runActions(g, [{ do: "lose", ref: "", n: 0, at: "", text: "" }]);
    expect(g.state.mode).toBe("lost");
    // The 31 core actions; open-world systems add theirs (docs/OPENWORLD.md), all from the vocabulary.
    expect(Object.keys(ACTION_IMPLS).filter((id) => !OPEN_ACTION_IDS.has(id)).length).toBe(32);
    for (const id of Object.keys(ACTION_IMPLS)) expect(ACTIONS[id as keyof typeof ACTIONS], id).toBeDefined();
  });
});

describe("progression", () => {
  it("XP levels up into a three-way draft, and picks apply upgrades", () => {
    const g = topGame((s) => {
      s.progression = { currency: "glim", xp: true, draft: ["u1", "u2", "u3", "u4"] };
      s.upgrades = ["max_hp", "damage", "move_speed", "regen"].map((stat, i) => ({ id: `u${i + 1}`, name: stat, desc: "x", stat: stat as never, amount: 20, maxStacks: 2 }));
    });
    const ev0 = g.drainEvents();
    void ev0;
    grantXp(g, 25);
    expect(g.state.player.level).toBe(2);
    run(g, 1);
    expect(g.state.mode).toBe("levelup");
    expect(g.state.draft.length).toBe(3);
    const pick = g.state.draft[0]!;
    const ev = run(g, 1, { ui: { type: "pick_upgrade", index: 0 } });
    expect(g.state.player.upgrades[pick]).toBe(1);
    expect(has(ev, (e) => e.t === "upgrade" && e.id === pick)).toBe(true);
    expect(g.state.mode).toBe("playing");
  });

  it("a rule's offer_upgrade opens the same choice of three without experience (a boss rush after each boss)", () => {
    const g = topGame((s) => {
      s.progression = { currency: "glim", xp: false, draft: [] };
      s.upgrades = ["max_hp", "damage", "move_speed", "regen"].map((stat, i) => ({ id: `u${i + 1}`, name: stat, desc: "x", stat: stat as never, amount: 20, maxStacks: 1 }));
      s.rules.push({ id: "reward", on: "flag_set", ref: "won_round", n: 0, if: [], once: true, do: [{ do: "offer_upgrade", ref: "", n: 0, at: "", text: "" }] });
    });
    g.drainEvents();
    runActions(g, [{ do: "set_flag", ref: "won_round", n: 0, at: "", text: "" }]);
    run(g, 1);
    expect(g.state.mode).toBe("levelup");
    expect(g.state.draft.length).toBe(3);
    const pick = g.state.draft[0]!;
    run(g, 1, { ui: { type: "pick_upgrade", index: 0 } });
    expect(g.state.player.upgrades[pick]).toBe(1);
    expect(g.state.mode).toBe("playing");
  });

  it("offer_upgrade with nothing left to offer does not stop play", () => {
    const g = topGame((s) => { s.progression = { currency: "glim", xp: false, draft: [] }; s.upgrades = []; });
    runActions(g, [{ do: "offer_upgrade", ref: "", n: 0, at: "", text: "" }]);
    run(g, 2);
    expect(g.state.mode).toBe("playing");
    expect(g.d.drafts).toBe(0);
  });

  it("each upgrade stat changes what it names", () => {
    const stats = ["max_hp", "damage", "move_speed", "attack_speed", "crit", "dash_cooldown", "projectile_count", "pierce", "area", "pickup_range", "regen", "armor", "lifesteal", "xp_gain", "luck"];
    const g = topGame((s) => {
      s.upgrades = stats.map((stat) => ({ id: stat, name: stat, desc: "x", stat: stat as never, amount: stat === "projectile_count" || stat === "pierce" ? 1 : 50, maxStacks: 1 }));
      s.player.secondary = "spark_toss";
    });
    const before = { hp: g.player.maxHp, dmg: g.wstats[0]!.dmg, speed: g.moveSpeed, cd: g.wstats[0]!.cd, dash: g.d.pl.dashCdMax, count: g.wstats[1]!.count, pierce: g.wstats[1]!.pierce, reach: g.wstats[0]!.reach };
    for (const st of stats) g.d.state.player.upgrades[st] = 1;
    g.recalcPlayer();
    expect(g.player.maxHp).toBeGreaterThan(before.hp);
    expect(g.wstats[0]!.dmg).toBeGreaterThan(before.dmg);
    expect(g.moveSpeed).toBeGreaterThan(before.speed);
    expect(g.wstats[0]!.cd).toBeLessThan(before.cd);
    expect(g.d.pl.dashCdMax).toBeLessThan(before.dash);
    expect(g.wstats[1]!.count).toBe(before.count + 1);
    expect(g.wstats[1]!.pierce).toBe(before.pierce + 1);
    expect(g.wstats[0]!.reach).toBeGreaterThan(before.reach);
    for (const st of ["crit", "pickup_range", "regen", "armor", "lifesteal", "xp_gain", "luck"]) expect(g.mods[st]).toBe(50);
    // regen heals over time; lifesteal heals on kill
    g.player.hp = 50;
    run(g, 60);
    expect(g.player.hp).toBeGreaterThan(50);
  });
});

describe("modes and hints", () => {
  it("title goes straight to playing without intro lines; engine-written hints fire for movement and a first enemy", () => {
    const spec = bareSpec("top", (s) => {
      s.text.hints = [{ about: "move", text: "Walk!" }, { about: "attack", text: "Swing!" }, { about: "interact", text: "Talk!" }];
    });
    const g = new (game(spec, world({ map: OPEN_TOP }, "top")).constructor as new (o: unknown) => Game)({ spec, world: world({ map: OPEN_TOP }, "top"), seed: 1 });
    expect(g.state.mode).toBe("title");
    const ev = run(g, 1, { buttons: Button.Jump });
    expect(g.state.mode).toBe("playing");
    expect(has(ev, (e) => e.t === "hint" && e.about === "move" && e.text === "Use {move} to walk.")).toBe(true);
    spawnEnemy(g, "mill_rat", g.player.x + 4, g.player.y, false);
    expect(has(run(g, 2), (e) => e.t === "hint" && e.about === "attack" && e.text === "Press {attack} to swing the Lantern. Press it twice in a row for a combo.")).toBe(true);
  });

  it("a time limit counts down and loses", () => {
    const g = topGame((s) => (s.lose.timeLimit = 2));
    g.d.pl.godMode = true;
    run(g, 60);
    expect(g.state.timeLeft).toBeCloseTo(1, 1);
    const ev = run(g, 70);
    expect(g.state.mode).toBe("lost");
    expect(has(ev, (e) => e.t === "end" && e.result === "lost")).toBe(true);
  });

  it("survive win condition", () => {
    const g = topGame((s) => (s.win = { kind: "survive", ref: "", n: 1, text: "made it" }));
    g.d.pl.godMode = true;
    run(g, 70);
    expect(g.state.mode).toBe("won");
  });
});

describe("custom behaviours", () => {
  const withBehavior = (states: unknown) => topGame((s) => {
    s.behaviors = [{ id: "b", states: states as never }];
    s.enemies.push({ id: "custom", name: "C", archetype: "walker", look: { tags: "x" }, toughness: 2, speed: 3, power: 2, aggression: 5, element: "none", flying: false, minion: "mill_rat", drops: [], behavior: "b" });
  });

  it("runs states, transitions and telegraphed attacks", () => {
    const g = withBehavior([
      { id: "wait", enter: [{ do: "stop", n: 0, ref: "", text: "" }], tick: [], every: 1, transitions: [{ to: "angry", when: "player_near", n: 6, ref: "" }] },
      { id: "angry", enter: [{ do: "say", n: 0, ref: "", text: "Grr" }, { do: "set_flag", n: 0, ref: "angry", text: "" }], tick: [{ do: "shoot_at_player", n: 1, ref: "", text: "" }], every: 1.5, transitions: [] },
    ]);
    g.d.pl.godMode = true;
    const e = spawnEnemy(g, "custom", g.player.x + 4, g.player.y, false)!;
    const ev = run(g, 120);
    expect(g.state.flags.angry).toBe(true);
    expect(has(ev, toast("Grr"))).toBe(true);
    const tellAt = ev.findIndex((x) => x.t === "tell" && x.id === e.id);
    const shotAt = ev.findIndex((x) => x.t === "shoot");
    expect(tellAt).toBeGreaterThanOrEqual(0);
    expect(shotAt).toBeGreaterThan(tellAt);
    expect(e.beh!.off).toBe(false);
  });

  it("a broken behaviour is disabled and the archetype takes over", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const g = withBehavior([
      { id: "a", enter: [], tick: [], every: 1, transitions: [{ to: "missing", when: "always", n: 0, ref: "" }] },
    ]);
    const e = spawnEnemy(g, "custom", g.player.x + 4, g.player.y, false)!;
    const x0 = e.x;
    const y0 = e.y;
    run(g, 60);
    expect(e.beh!.off).toBe(true);
    expect(Math.hypot(e.x - x0, e.y - y0)).toBeGreaterThan(1); // the walker patrols
    warn.mockRestore();
  });

  it("infinite transition loops are stopped by the hop budget", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const g = withBehavior([
      { id: "a", enter: [], tick: [], every: 1, transitions: [{ to: "b", when: "always", n: 0, ref: "" }] },
      { id: "b", enter: [], tick: [], every: 1, transitions: [{ to: "a", when: "always", n: 0, ref: "" }] },
    ]);
    const e = spawnEnemy(g, "custom", g.player.x + 4, g.player.y, false)!;
    run(g, 3);
    expect(e.beh!.off).toBe(true);
    warn.mockRestore();
  });
});
