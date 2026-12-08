import { describe, expect, it } from "vitest";
import { Button, Flag, Tile, type GameSpec, type Spawn } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { hurtPlayer } from "../combat/damage";
import { GATE_IMPLS, gateOpen } from "../logic/gates";
import { giveItem } from "../logic/items";
import { loadArea } from "../area";
import { asciiWorld, run, until } from "../testing";
import { bareSpec, game, world } from "../test-utils";

const ROOM_TOP = `
  ##############################
  #............................#
  #............................#
  #...P........................#
  #............................#
  #............................#
  ##############################`;

function topWith(spawns: Spawn[], mut?: Parameters<typeof bareSpec>[1]): Game {
  const g = game(bareSpec("top", mut), world({ map: ROOM_TOP, spawns }, "top"));
  return g;
}
const obj = (uid: string, type: string, x: number, y: number, props: Spawn["props"] = {}): Spawn => ({ uid, kind: "object", ref: type, objectType: type, x, y, props });
const find = (g: Game, type: string) => (g.state.entities as Entity[]).find((e) => e.variant === type)!;
/** Walk to just left of x on row y (top view) and press interact. */
function useAt(g: Game, x: number) {
  until(g, () => g.player.x > x - 1.3, 200, { moveX: 1 });
  run(g, 12);
  return run(g, 1, { buttons: Button.Interact }).concat(run(g, 2));
}

describe("object types", () => {
  it("chest opens on interact and gives its item", () => {
    const g = topWith([obj("c", "chest", 9.5, 3.5, { item: "glim" })]);
    const ev = useAt(g, 9.5);
    expect(find(g, "chest").anim).toBe("open");
    expect(g.state.player.inventory.glim).toBe(1);
    expect(ev.some((e) => e.t === "pickup" && e.item === "glim")).toBe(true);
    expect(ev.some((e) => e.t === "object" && e.state === "open")).toBe(true);
  });

  it("door with a key gate opens when the player walks up with the key, consuming it", () => {
    const g = topWith([obj("d", "door", 9.5, 3.5, { gate: { kind: "key", ref: "cellar_key", n: 1 } })]);
    expect(g.grid.at(9, 3)).toBe(Tile.Solid);
    run(g, 120, { moveX: 1 });
    expect(find(g, "door").obj!.open).toBe(false);
    giveItem(g, "cellar_key", 1);
    run(g, 20, { moveX: 1 });
    expect(find(g, "door").obj!.open).toBe(true);
    expect(g.grid.at(9, 3)).toBe(Tile.Empty);
    expect(g.state.player.inventory.cellar_key).toBeUndefined();
  });

  it("door with a flag gate opens when the flag is set", () => {
    const g = topWith([obj("d", "door", 9.5, 3.5, { gate: { kind: "flag", ref: "lever", n: 1 } })]);
    run(g, 2);
    expect(find(g, "door").obj!.open).toBe(false);
    g.state.flags.lever = true;
    run(g, 2);
    expect(find(g, "door").obj!.open).toBe(true);
  });

  it("switch toggles its flag", () => {
    const g = topWith([obj("s", "switch", 9.5, 3.5, { flag: "lever" })]);
    useAt(g, 9.5);
    expect(g.state.flags.lever).toBe(true);
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.flags.lever).toBe(false);
  });

  it("pressure plate holds its flag while stood on", () => {
    const g = topWith([obj("p", "pressure_plate", 8.5, 3.5, { flag: "plate" })]);
    until(g, () => g.player.x > 8.3, 200, { moveX: 1 });
    run(g, 12);
    expect(g.state.flags.plate).toBe(true);
    run(g, 60, { moveX: 1 });
    expect(g.state.flags.plate).toBe(false);
  });

  it("push block slides one tile when pushed", () => {
    const g = topWith([obj("b", "push_block", 8.5, 3.5)]);
    run(g, 90, { moveX: 1 });
    const b = find(g, "push_block");
    expect(b.obj!.cx).toBeGreaterThanOrEqual(9);
    expect(g.grid.at(b.obj!.cx, 3)).toBe(Tile.Solid);
    expect(g.grid.at(8, 3)).toBe(Tile.Empty);
  });

  it("brushing a push block does not move it: a push is a held step", () => {
    const g = topWith([obj("b", "push_block", 6.5, 3.5)]);
    until(g, () => g.player.x + g.player.w / 2 > 5.95, 200, { moveX: 1 });
    run(g, 12, { moveX: 1 });
    run(g, 30);
    expect(find(g, "push_block").obj!.cx).toBe(6);
  });

  it("a push block shoved where it can never reach a plate slides back to its start once the player steps away (#2)", () => {
    const g = topWith([obj("pl", "pressure_plate", 12.5, 1.5, { flag: "plate" }), obj("b", "push_block", 25.5, 3.5)]);
    // Push it against the east wall: nothing can stand east of it, so it can never come back west.
    until(g, () => find(g, "push_block").obj!.cx === 28, 1200, { moveX: 1 });
    run(g, 20);
    const b = find(g, "push_block");
    expect(b.obj!.stuck).toBe(true);
    expect(g.grid.at(28, 3)).toBe(Tile.Solid);
    const ev = run(g, 90, { moveX: -1 });
    expect(b.obj!.cx).toBe(25);
    expect(b.obj!.cy).toBe(3);
    expect(g.grid.at(28, 3)).toBe(Tile.Empty);
    expect(g.grid.at(25, 3)).toBe(Tile.Solid);
    expect(ev.some((e) => e.t === "toast" && /slid back/.test(e.text))).toBe(true);
  });

  it("a block that can still reach a plate stays where it was pushed", () => {
    const g = topWith([obj("pl", "pressure_plate", 12.5, 1.5, { flag: "plate" }), obj("b", "push_block", 8.5, 3.5)]);
    until(g, () => find(g, "push_block").obj!.cx === 10, 600, { moveX: 1 });
    run(g, 90, { moveX: -1 });
    const b = find(g, "push_block");
    expect(b.obj!.stuck).toBe(false);
    expect(b.obj!.cx).toBe(10);
  });

  it("on re-entering the area a block left off a plate is back at its start; one on a plate stays", () => {
    const g = topWith([obj("pl", "pressure_plate", 10.5, 3.5, { flag: "plate" }), obj("b", "push_block", 7.5, 3.5)]);
    until(g, () => find(g, "push_block").obj!.cx === 8, 600, { moveX: 1 });
    run(g, 20);
    loadArea(g, g.area.id, "", { x: 2.5, y: 1.5 });
    run(g, 2);
    expect(find(g, "push_block").obj!.cx).toBe(7);
    expect(g.grid.at(7, 3)).toBe(Tile.Solid);
    expect(g.grid.at(8, 3)).toBe(Tile.Empty);
    // Now push it onto the plate and come back: it stays there, holding the plate down.
    until(g, () => g.player.y > 3.4, 200, { moveY: 1 });
    until(g, () => find(g, "push_block").obj!.cx === 10, 1200, { moveX: 1 });
    run(g, 20);
    expect(g.state.flags.plate).toBe(true);
    loadArea(g, g.area.id, "", { x: 2.5, y: 1.5 });
    run(g, 2);
    expect(find(g, "push_block").obj!.cx).toBe(10);
    expect(g.state.flags.plate).toBe(true);
  });

  it("breakable breaks when hit and drops its item", () => {
    const g = topWith([obj("x", "breakable", 6.5, 3.5, { item: "glim" })]);
    run(g, 3, { moveX: 1 });
    const ev = run(g, 1, { moveX: 1, buttons: Button.Attack }).concat(run(g, 20));
    expect(ev.some((e) => e.t === "object" && e.state === "break")).toBe(true);
    expect(g.grid.at(6, 3)).toBe(Tile.Empty);
    run(g, 60, { moveX: 1 });
    expect(g.state.player.inventory.glim).toBe(1);
  });

  it("a shot breaks a breakable object (its cell is solid, so the shot stops at the cell's edge)", () => {
    const g = topWith([obj("x", "breakable", 10.5, 3.5)], (s) => void (s.player.primary = "spark_toss"));
    const ev = run(g, 1, { aimX: 1, aimY: 0, buttons: Button.Attack }).concat(run(g, 90));
    expect(ev.some((e) => e.t === "object" && e.state === "break")).toBe(true);
    expect(g.grid.at(10, 3)).toBe(Tile.Empty);
  });

  it("checkpoint saves the respawn point and heals", () => {
    const g = topWith([obj("k", "checkpoint", 9.5, 3.5)]);
    g.player.hp = 10;
    const ev = run(g, 120, { moveX: 1 });
    expect(ev.some((e) => e.t === "checkpoint")).toBe(true);
    expect(g.d.checkpoint.x).toBe(9.5);
    expect(g.player.hp).toBe(g.player.maxHp);
  });

  it("sign shows its text in the dialogue view", () => {
    const g = topWith([obj("n", "sign", 9.5, 3.5, { text: "Keep to the path." })]);
    useAt(g, 9.5);
    expect(g.state.mode).toBe("dialogue");
    expect(g.state.dialogue?.text).toBe("Keep to the path.");
    run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.mode).toBe("playing");
  });

  it("portal moves the player to another region", () => {
    const spec = bareSpec("top");
    const w = asciiWorld({
      start: "marsh_road",
      areas: {
        marsh_road: { view: "top", map: ROOM_TOP, spawns: [obj("p", "portal", 9.5, 3.5, { toArea: "lowmarsh" })] },
        lowmarsh: { view: "top", map: ROOM_TOP },
      },
    });
    const g = game(spec, w);
    const ev = useAt(g, 9.5).concat(run(g, 40));
    expect(g.state.areaId).toBe("lowmarsh");
    expect(ev.some((e) => e.t === "area" && e.to === "lowmarsh")).toBe(true);
  });

  it("pickup objects are collected by walking over them", () => {
    const g = topWith([obj("i", "pickup", 9.5, 3.5, { item: "glim" })]);
    run(g, 120, { moveX: 1 });
    expect(g.state.player.inventory.glim).toBe(1);
  });

  it("altar accepts its item and counts as activated", () => {
    const g = topWith([obj("a", "altar", 9.5, 3.5, { item: "last_letter" })]);
    giveItem(g, "last_letter", 1);
    const ev = useAt(g, 9.5);
    expect(ev.some((e) => e.t === "object" && e.state === "use")).toBe(true);
    expect(g.state.player.inventory.last_letter).toBeUndefined();
    expect(g.d.used.altar).toBe(1);
  });

  // A stage may name any usable object ("Open the Shore Chest"), so every use counts toward `activate`,
  // not only the types whose handler counts itself.
  const activateQuest = (ref: string) => (s: GameSpec) => {
    s.quests = [{
      id: "use_it", title: "Use it", desc: "", main: true, auto: true, rewards: [], next: "",
      stages: [{ text: "Use it", objective: { type: "activate", ref, to: "", n: 1 }, then: [] }],
    }];
  };

  it("opening a chest completes an activate stage that names it", () => {
    const g = topWith([{ ...obj("c", "chest", 9.5, 3.5, { item: "glim" }), ref: "shore_chest" }], activateQuest("shore_chest"));
    run(g, 2);
    useAt(g, 9.5);
    run(g, 4);
    expect(g.d.used.shore_chest).toBe(1);
    expect(g.state.quests.find((q) => q.id === "use_it")!.state).toBe("done");
  });

  it("reading a sign completes an activate stage that names it", () => {
    const g = topWith([{ ...obj("n", "sign", 9.5, 3.5, { text: "Keep to the path." }), ref: "road_sign" }], activateQuest("road_sign"));
    run(g, 2);
    useAt(g, 9.5);
    run(g, 1, { ui: { type: "dialogue_advance" } });
    run(g, 4);
    expect(g.d.used.road_sign).toBe(1);
    expect(g.state.quests.find((q) => q.id === "use_it")!.state).toBe("done");
  });

  it("touching a checkpoint completes an activate stage that names it", () => {
    const g = topWith([{ ...obj("k", "checkpoint", 9.5, 3.5), ref: "forge_rest" }], activateQuest("forge_rest"));
    run(g, 120, { moveX: 1 });
    expect(g.d.checkpoint.x).toBe(9.5);
    expect(g.d.used.forge_rest).toBe(1);
    expect(g.state.quests.find((q) => q.id === "use_it")!.state).toBe("done");
    // Standing on it longer does not count again.
    run(g, 30);
    expect(g.d.used.forge_rest).toBe(1);
  });

  it("walking up to a key door that already stands open for the key completes an activate stage that names it", () => {
    const g = topWith([{ ...obj("d", "door", 9.5, 3.5, { gate: { kind: "key", ref: "cellar_key", n: 1 } }), ref: "cellar_door" }], activateQuest("cellar_door"));
    // The key comes to hand far from the door: the door opens at once, and nobody has opened it yet.
    giveItem(g, "cellar_key", 1);
    run(g, 2);
    expect(find(g, "door").obj!.open).toBe(true);
    expect(g.d.used.cellar_door).toBeUndefined();
    run(g, 120, { moveX: 1 });
    expect(g.d.used.cellar_door).toBe(1);
    expect(g.state.quests.find((q) => q.id === "use_it")!.state).toBe("done");
    // The key was not taken (the door opened for it, as before), and standing there does not count again.
    expect(g.state.player.inventory.cellar_key).toBe(1);
    run(g, 30);
    expect(g.d.used.cellar_door).toBe(1);
  });

  it("breaking a breakable counts as a use", () => {
    const g = topWith([{ ...obj("x", "breakable", 6.5, 3.5), ref: "old_crate" }]);
    run(g, 3, { moveX: 1 });
    run(g, 1, { moveX: 1, buttons: Button.Attack });
    run(g, 20);
    expect(g.grid.at(6, 3)).toBe(Tile.Empty);
    expect(g.d.used.old_crate).toBe(1);
  });

  it("altar receives a quest delivery of another item, several times, then sets its flag", () => {
    const g = topWith([{ ...obj("shelf", "altar", 9.5, 3.5, { flag: "shelf_full" }), ref: "shelf" }], (s) => {
      s.quests = [{
        id: "books", title: "Bring 2 books", desc: "", main: true, auto: true, rewards: [], next: "",
        stages: [{ text: "Bring 2 books to the shelf", objective: { type: "deliver", ref: "last_letter", to: "shelf", n: 2 }, then: [] }],
      }];
    });
    run(g, 2);
    giveItem(g, "last_letter", 1);
    useAt(g, 9.5);
    expect(g.state.player.inventory.last_letter).toBeUndefined();
    expect(g.d.delivered["last_letter>shelf"]).toBe(1);
    // Half delivered: the altar's own use (and its flag) waits for the rest, even when pressed empty-handed.
    expect(g.state.flags.shelf_full).toBeFalsy();
    run(g, 1, { buttons: Button.Interact });
    run(g, 4);
    expect(g.state.flags.shelf_full).toBeFalsy();
    giveItem(g, "last_letter", 1);
    run(g, 1, { buttons: Button.Interact });
    run(g, 4);
    expect(g.d.delivered["last_letter>shelf"]).toBe(2);
    expect(g.state.quests.find((q) => q.id === "books")!.state).toBe("done");
    expect(g.state.flags.shelf_full).toBe(true);
  });

  it("torch with a flag starts unlit and lights on interact or fire", () => {
    const g = topWith([obj("t", "torch", 9.5, 3.5, { flag: "lit" })]);
    expect(find(g, "torch").light).toBe(0);
    useAt(g, 9.5);
    expect(find(g, "torch").light).toBeGreaterThan(0);
    expect(g.state.flags.lit).toBe(true);
  });

  it("spikes hurt on touch", () => {
    const g = topWith([obj("s", "spikes", 8.5, 3.5)]);
    const ev = run(g, 120, { moveX: 1 });
    expect(ev.some((e) => e.t === "player_hurt")).toBe(true);
  });

  it("saw moves along its track and hurts", () => {
    const g = topWith([obj("s", "saw", 8.5, 3.5, { path: [{ x: 6, y: 3.5 }, { x: 12, y: 3.5 }], period: 2 })]);
    const s = find(g, "saw");
    const xs = new Set<number>();
    let hurt = false;
    for (let i = 0; i < 180; i++) {
      hurt = run(g, 1).some((e) => e.t === "player_hurt") || hurt;
      xs.add(Math.round(s.x));
    }
    expect(xs.size).toBeGreaterThan(3);
    g.player.x = s.x;
    hurt = run(g, 3).some((e) => e.t === "player_hurt") || hurt;
    expect(hurt).toBe(true);
  });

  it("flame jet telegraphs before firing and hurts while on", () => {
    const g = topWith([obj("f", "flame_jet", 7.5, 3.5, { period: 2, dir: Math.PI })]);
    g.d.pl.godMode = false;
    const f = find(g, "flame_jet");
    let tellTick = -1;
    let onTick = -1;
    for (let i = 0; i < 240 && onTick < 0; i++) {
      const ev = run(g, 1);
      if (ev.some((e) => e.t === "tell") && tellTick < 0) tellTick = i;
      if (f.anim === "on" && tellTick >= 0) onTick = i;
    }
    expect(onTick - tellTick).toBeGreaterThanOrEqual(24);
    // Player stands in the jet: hurt.
    g.player.x = 5.5;
    g.player.y = 3.5;
    let hurt = false;
    for (let i = 0; i < 120; i++) hurt = run(g, 1).some((e) => e.t === "player_hurt") || hurt;
    expect(hurt).toBe(true);
  });

  it("crusher telegraphs and slams down (side)", () => {
    const g = game(bareSpec("side"), world({
      map: `
        ##############################
        #............................#
        #............................#
        #............................#
        #............................#
        #.P..........................#
        ##############################`,
      spawns: [obj("c", "crusher", 8.5, 2, { period: 2 })],
    }));
    const c = find(g, "crusher");
    let tell = false;
    let maxY = 0;
    for (let i = 0; i < 240; i++) {
      tell = run(g, 1).some((e) => e.t === "tell") || tell;
      maxY = Math.max(maxY, c.y);
    }
    expect(tell).toBe(true);
    expect(maxY).toBeGreaterThan(5);
  });

  it("a crusher placed where it lands with props.h travel rests above and slams down to its spot (side)", () => {
    const g = game(bareSpec("side"), world({
      map: `
        ##############################
        #............................#
        #............................#
        #............................#
        #............................#
        #.P..........................#
        ##############################`,
      spawns: [obj("c", "crusher", 8.5, 6, { period: 2, w: 2, h: 4 })],
    }));
    const c = find(g, "crusher");
    expect(c.y).toBeCloseTo(2, 5);
    let maxY = 0;
    for (let i = 0; i < 240; i++) {
      run(g, 1);
      maxY = Math.max(maxY, c.y);
    }
    expect(maxY).toBeCloseTo(6, 5);
  });

  it("laser gate hurts while on and switches off when its flag is set", () => {
    const g = topWith([obj("l", "laser_gate", 8.5, 3.5, { flag: "power_off" })]);
    const ev = run(g, 90, { moveX: 1 });
    expect(ev.some((e) => e.t === "player_hurt")).toBe(true);
    g.state.flags.power_off = true;
    run(g, 2);
    expect(find(g, "laser_gate").anim).toBe("off");
  });

  it("bounce pad launches the player up (side) and away (top)", () => {
    const g = game(bareSpec("side"), world({
      map: `
        ##############################
        #............................#
        #............................#
        #............................#
        #............................#
        #.P..........................#
        ##############################`,
      spawns: [obj("b", "bounce_pad", 4.5, 6, { w: 1, h: 0.4 })],
    }));
    run(g, 20, { moveX: 1 });
    let minY = 99;
    for (let i = 0; i < 30; i++) {
      run(g, 1);
      minY = Math.min(minY, g.player.y);
    }
    expect(minY).toBeLessThan(3);
    const t = topWith([obj("b", "bounce_pad", 6.5, 3.5, { dir: 0 })]);
    run(t, 40, { moveX: 1 });
    expect(t.player.x).toBeGreaterThan(9);
  });

  it("ladder objects make climbable tiles", () => {
    const g = game(bareSpec("side"), world({
      map: `
        ##############################
        #............................#
        #............................#
        #.P..........................#
        ##############################`,
      spawns: [obj("l", "ladder", 5.5, 4, { h: 3 })],
    }));
    expect(g.grid.at(5, 1)).toBe(Tile.Ladder);
  });

  it("hostile pylons break under attack", () => {
    const g = topWith([obj("p", "pylon", 5.4, 3.5)]);
    const p = find(g, "pylon");
    p.obj!.hostile = true;
    p.obj!.hittable = true;
    p.hp = 1;
    run(g, 2, { moveX: 1 });
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 20));
    expect(ev.some((e) => e.t === "object" && e.state === "break")).toBe(true);
  });

  it("campfire heals and saves the checkpoint", () => {
    const g = topWith([obj("c", "campfire", 9.5, 3.5)]);
    g.player.hp = 5;
    useAt(g, 9.5);
    expect(g.player.hp).toBe(g.player.maxHp);
    expect(g.d.checkpoint.x).toBe(9.5);
  });

  it("Flag.Interactable marks only what the player can use now", () => {
    const g = topWith([obj("c", "chest", 9.5, 3.5, { item: "glim" })]);
    const c = find(g, "chest");
    run(g, 2);
    expect(c.flags & Flag.Interactable).toBe(0);
    until(g, () => g.player.x > 8.2, 200, { moveX: 1 });
    run(g, 12);
    expect(c.flags & Flag.Interactable).toBeTruthy();
    run(g, 1, { buttons: Button.Interact });
    run(g, 1);
    expect(c.flags & Flag.Interactable).toBe(0);
  });

  it("object state persists when leaving and returning to an area", () => {
    const w = asciiWorld({
      start: "marsh_road",
      areas: {
        marsh_road: { view: "top", map: ROOM_TOP, spawns: [obj("c", "chest", 9.5, 3.5, { item: "glim" })], exits: [{ id: "e", rect: { x: 20, y: 1, w: 2, h: 5 }, toArea: "lowmarsh", toAnchor: "start" }] },
        lowmarsh: { view: "top", map: ROOM_TOP, exits: [{ id: "back", rect: { x: 20, y: 1, w: 2, h: 5 }, toArea: "marsh_road", toAnchor: "a1" }] },
      },
    });
    w.areas.marsh_road!.anchors.a1 = { x: 15, y: 3.5 };
    const g = game(bareSpec("top"), w);
    useAt(g, 9.5);
    until(g, () => g.state.areaId === "lowmarsh", 400, { moveX: 1 });
    expect(g.state.areaId).toBe("lowmarsh");
    until(g, () => g.state.areaId === "marsh_road", 600, { moveX: 1 });
    expect(g.state.areaId).toBe("marsh_road");
    expect(find(g, "chest").anim).toBe("open");
    expect(g.state.player.inventory.glim).toBe(1);
  });
});

describe("items", () => {
  const g = () => topWith([], (s) => {
    s.items.push(
      { id: "dash_boots", name: "Boots", kind: "ability", look: { tags: "x" }, desc: "", ref: "magnet", n: 0 },
      { id: "power_up", name: "Power", kind: "upgrade", look: { tags: "x" }, desc: "", ref: "might", n: 0 },
      { id: "gem", name: "Gem", kind: "collectible", look: { tags: "x" }, desc: "", ref: "", n: 0 },
      { id: "tea", name: "Tea", kind: "consumable", look: { tags: "x" }, desc: "", ref: "", n: 50 },
    );
    s.upgrades.push({ id: "might", name: "Might", desc: "x", stat: "damage", amount: 20, maxStacks: 3 });
  });

  it("each kind applies its effect", () => {
    const x = g();
    giveItem(x, "cellar_key", 1);
    expect(x.state.player.inventory.cellar_key).toBe(1);
    giveItem(x, "glim", 3);
    expect(x.state.player.inventory.glim).toBe(3);
    giveItem(x, "letter_fen", 1);
    expect(x.state.player.inventory.letter_fen).toBe(1);
    const ev = x.drainEvents();
    giveItem(x, "dash_boots", 1);
    expect(x.state.player.abilities).toContain("magnet");
    expect(x.drainEvents().some((e) => e.t === "ability" && e.ability === "magnet")).toBe(true);
    void ev;
    const dmg0 = x.wstats[0]!.dmg;
    giveItem(x, "power_up", 1);
    expect(x.state.player.upgrades.might).toBe(1);
    expect(x.wstats[0]!.dmg).toBeCloseTo(dmg0 * 1.2, 5);
    giveItem(x, "flare_kit", 1);
    expect(x.state.player.weapons.secondary).toBe("flare_burst");
    giveItem(x, "gem", 2);
    expect(x.state.player.inventory.gem).toBe(2);
    x.player.hp = 20;
    giveItem(x, "heart_bun", 1);
    expect(x.player.hp).toBeGreaterThan(20);
    expect(x.state.player.inventory.heart_bun).toBeUndefined();
  });

  it("the quick item is used with the Item button", () => {
    const x = g();
    giveItem(x, "tea", 2);
    expect(x.state.player.quickItem).toBe("tea");
    x.player.hp = 10;
    run(x, 1, { buttons: Button.Item });
    expect(x.player.hp).toBe(60);
    expect(x.state.player.inventory.tea).toBe(1);
  });
});

describe("gates", () => {
  it("each gate kind opens on its condition", () => {
    const x = topWith([]);
    const open = (kind: string, ref: string, n = 1) => gateOpen(x, { kind, ref, n });
    // The seven core gates plus the open-world tool (S4), vehicle (S2) and rep (S3) gates.
    expect(Object.keys(GATE_IMPLS).length).toBe(10);
    expect(open("key", "cellar_key")).toBe(false);
    giveItem(x, "cellar_key", 1);
    expect(open("key", "cellar_key")).toBe(true);
    expect(open("ability", "swim")).toBe(false);
    x.state.player.abilities.push("swim");
    expect(open("ability", "swim")).toBe(true);
    expect(open("flag", "f")).toBe(false);
    x.state.flags.f = true;
    expect(open("flag", "f")).toBe(true);
    x.d.quests = [{ id: "the_route", state: "done", stage: 0, progress: 0, timer: 0, base: 0 }];
    expect(open("quest", "the_route")).toBe(true);
    expect(open("boss", "the_unread")).toBe(false);
    x.d.bossesDown.push("the_unread");
    expect(open("boss", "the_unread")).toBe(true);
    giveItem(x, "glim", 2);
    expect(open("items", "glim", 3)).toBe(false);
    giveItem(x, "glim", 1);
    expect(open("items", "glim", 3)).toBe(true);
    expect(open("clear", "")).toBe(true);
  });
});

describe("exits, death and respawn", () => {
  const twoAreas = () => asciiWorld({
    start: "lowmarsh",
    areas: {
      lowmarsh: { view: "top", map: ROOM_TOP, exits: [{ id: "e", rect: { x: 20, y: 1, w: 2, h: 5 }, toArea: "marsh_road", toAnchor: "arrive", gate: { kind: "key", ref: "cellar_key", n: 1 } }] },
      marsh_road: { view: "top", map: ROOM_TOP, anchors: { arrive: { x: 3, y: 3.5 } } },
    },
  });

  it("a gated exit waits for its gate, then transitions with an area event", () => {
    const g = game(bareSpec("top"), twoAreas());
    const ev = run(g, 200, { moveX: 1 });
    expect(g.state.areaId).toBe("lowmarsh");
    expect(ev.some((e) => e.t === "hint" && e.about === "locked" && e.text === "This way needs the Cellar Key.")).toBe(true);
    giveItem(g, "cellar_key", 1);
    run(g, 30, { moveX: -1 });
    const ev2 = run(g, 120, { moveX: 1 });
    expect(g.state.areaId).toBe("marsh_road");
    expect(ev2.some((e) => e.t === "area" && e.from === "lowmarsh" && e.to === "marsh_road")).toBe(true);
    expect(g.player.x).toBeGreaterThan(2);
  });

  it("death respawns at the checkpoint with full health and i-frames", () => {
    const g = game(bareSpec("top"), twoAreas());
    run(g, 30, { moveX: 1 });
    hurtPlayer(g, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0 });
    expect(g.state.mode).toBe("dead");
    expect(g.state.stats.deaths).toBe(1);
    run(g, 10);
    const ev = run(g, 1, { ui: { type: "respawn" } });
    expect(g.state.mode).toBe("playing");
    expect(ev.some((e) => e.t === "respawn")).toBe(true);
    expect(g.player.hp).toBe(g.player.maxHp);
    expect(g.player.x).toBe(g.d.checkpoint.x);
    expect(g.player.invulnT).toBeGreaterThan(1);
  });

  it("permadeath ends the run", () => {
    const g = game(bareSpec("top", (s) => (s.lose.death = "permadeath")), twoAreas());
    run(g, 5);
    hurtPlayer(g, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0 });
    const ev = run(g, 120);
    expect(g.state.mode).toBe("lost");
    expect(ev.some((e) => e.t === "end" && e.result === "lost")).toBe(true);
  });
});
