import { describe, expect, it } from "vitest";
import { SEALED_ROOM_LINE } from "./guide/index";
import { Button, Tile, type InputFrame } from "@gen/spec";
import type { Entity } from "./entity";
import { spawnEnemy } from "./spawn";
import { asciiWorld, input, run, stateHash, until } from "./testing";
import { bareSpec, game, world } from "./test-utils";
import { createSim } from "./index";
import { FIXTURES } from "@gen/spec/fixtures";

const BUSY_SIDE = `
  ########################################
  #......................................#
  #......................................#
  #..........====.........=====..........#
  #......................................#
  #.....m........i.....m.........b.......#
  #...######.........#####...............#
  #......................................#
  #.P....m.......%%%......m..............#
  ########################################`;

/** A scripted but varied input stream derived only from the tick. */
function script(t: number): InputFrame {
  const phase = Math.floor(t / 37) % 6;
  return input({
    moveX: phase < 3 ? 1 : phase === 3 ? -1 : 0.5,
    moveY: phase === 5 ? 1 : 0,
    buttons: (t % 23 < 5 ? Button.Jump : 0) | (t % 11 === 0 ? Button.Attack : 0) | (t % 53 === 0 ? Button.Secondary : 0) | (t % 97 === 0 ? Button.Dash : 0),
  });
}

function busyGame(seed = 7) {
  const spec = FIXTURES.side_emberwake!;
  return createSim({
    spec, seed, autostart: true,
    world: asciiWorld({
      id: "pinewood", view: "side", map: BUSY_SIDE,
      legend: {
        m: { spawn: { kind: "enemy", ref: "frost_mite" } },
        i: { spawn: { kind: "enemy", ref: "icicle_imp" } },
        b: { spawn: { kind: "enemy", ref: "rime_boar" } },
      },
    }),
  });
}

describe("determinism", () => {
  it("same spec, world, seed and inputs give identical states and events", () => {
    const a = busyGame();
    const b = busyGame();
    for (let t = 0; t < 1500; t++) {
      a.step(script(t));
      b.step(script(t));
      expect(JSON.stringify(a.drainEvents())).toBe(JSON.stringify(b.drainEvents()));
      if (t % 100 === 0) expect(stateHash(a)).toBe(stateHash(b));
    }
    expect(stateHash(a)).toBe(stateHash(b));
  });

  it("save and load resume exactly", () => {
    const a = busyGame();
    for (let t = 0; t < 400; t++) a.step(script(t));
    const saved = a.save();
    const b = busyGame(99);
    b.load(saved);
    expect(stateHash(b)).toBe(stateHash(a));
    for (let t = 400; t < 900; t++) {
      a.step(script(t));
      b.step(script(t));
    }
    expect(stateHash(b)).toBe(stateHash(a));
  });

  it("keeps the live state and entity array identities across load", () => {
    const a = busyGame();
    const st = a.state;
    const list = a.state.entities;
    run(a, 50, { moveX: 1 });
    a.load(a.save());
    expect(a.state).toBe(st);
    expect(a.state.entities).toBe(list);
  });
});

describe("kernel", () => {
  it("moving platforms carry the player", () => {
    const g = game(bareSpec("side"), world({
      map: `
        ##############################
        #............................#
        #............................#
        #............................#
        #.P..........................#
        ##...........................#
        #............................#
        #............................#
        ##############################`,
      spawns: [{ uid: "plat", kind: "object", ref: "moving_platform", objectType: "moving_platform", x: 4, y: 5, props: { path: [{ x: 4, y: 5 }, { x: 12, y: 5 }], period: 4, w: 3, h: 0.5 } }],
    }));
    run(g, 5);
    run(g, 10, { moveX: 1 });
    run(g, 5);
    expect(g.player.groundRef).toBeGreaterThan(0);
    const x0 = g.player.x;
    run(g, 60);
    expect(g.player.x - x0).toBeGreaterThan(2);
    expect(g.player.groundRef).toBeGreaterThan(0);
  });

  it("falling platforms drop after being stood on, then return", () => {
    const g = game(bareSpec("side"), world({
      map: `
        ##############################
        #............................#
        #.P..........................#
        ##...........................#
        #............................#
        #............................#
        #............................#
        ##############################`,
      spawns: [{ uid: "fp", kind: "object", ref: "falling_platform", objectType: "falling_platform", x: 3.5, y: 3, props: { w: 2, h: 0.5 } }],
    }));
    const plat = (g.state.entities as Entity[]).find((e) => e.variant === "falling_platform")!;
    run(g, 5);
    run(g, 12, { moveX: 1 });
    run(g, 60);
    expect(plat.y).toBeGreaterThan(4);
    run(g, 400);
    expect(plat.y).toBeCloseTo(3.5, 5);
  });

  it("entities in other locked rooms stay dormant", () => {
    const g = game(bareSpec("top"), world({
      map: `
        ##############################
        #.......#....................#
        #...P...#..........c.........#
        #.......#....................#
        ##############################`,
      legend: { c: { spawn: { kind: "enemy", ref: "mill_rat" } } },
      rooms: [
        { id: "r1", rect: { x: 0, y: 0, w: 8, h: 5 }, beat: "intro", lock: true, seal: false },
        { id: "r2", rect: { x: 9, y: 0, w: 21, h: 5 }, beat: "combat_room", lock: true, seal: true },
      ],
    }, "top"));
    run(g, 30);
    const e = (g.state.entities as Entity[]).find((x) => x.kind === "enemy")!;
    expect(e.active).toBe(false);
    expect(g.state.camera.bounds).toEqual({ x: 0, y: 0, w: 8, h: 5 });
  });

  it("seal rooms close their doors while enemies live, and reopen when cleared", () => {
    const g = game(bareSpec("top"), world({
      map: `
        ##############################
        #.......#....................#
        #...P...D..........c.........#
        #.......#....................#
        ##############################`,
      legend: { c: { spawn: { kind: "enemy", ref: "mill_rat" } }, D: { spawn: { kind: "object", ref: "door", objectType: "door" } } },
      rooms: [
        { id: "r1", rect: { x: 0, y: 0, w: 8, h: 5 }, beat: "intro", lock: false, seal: false },
        { id: "r2", rect: { x: 9, y: 0, w: 21, h: 5 }, beat: "combat_room", lock: true, seal: true },
      ],
    }, "top"));
    g.d.pl.godMode = true;
    run(g, 3);
    // Door has no gate: it starts closed and opens on interact.
    const door = (g.state.entities as Entity[]).find((x) => x.variant === "door")!;
    until(g, () => g.player.x > 6.8, 120, { moveX: 1 });
    run(g, 1, { buttons: Button.Interact });
    run(g, 2);
    expect(door.obj!.open).toBe(true);
    run(g, 40, { moveX: 1 });
    expect(g.state.roomId).toBe("r2");
    run(g, 40, { moveX: 1 });
    expect(g.d.sealed).toContain("r2");
    expect(door.obj!.open).toBe(false);
    expect(g.grid.at(8, 2)).toBe(Tile.Solid);
    // #30: the foes keeping the player shut in are on the state, for the HUD's markers.
    const rat = (g.state.entities as Entity[]).find((x) => x.kind === "enemy")!;
    expect(g.state.sealFoes).toEqual([rat.id]);
    for (const e of g.state.entities as Entity[]) if (e.kind === "enemy") e.hp = 0, g.remove(e);
    run(g, 3);
    expect(g.d.sealed).not.toContain("r2");
    expect(door.obj!.open).toBe(true);
    expect(g.state.sealFoes).toBeUndefined();
  });

  it("while a room holds the player shut in, the guide says to clear it and points at the foe (#135)", () => {
    const g = game(bareSpec("top"), world({
      map: `
        ##############################
        #.......#....................#
        #...P...D..........c.........#
        #.......#....................#
        ##############################`,
      legend: { c: { spawn: { kind: "enemy", ref: "mill_rat" } }, D: { spawn: { kind: "object", ref: "door", objectType: "door" } } },
      rooms: [
        { id: "r1", rect: { x: 0, y: 0, w: 8, h: 5 }, beat: "intro", lock: false, seal: false },
        { id: "r2", rect: { x: 9, y: 0, w: 21, h: 5 }, beat: "combat_room", lock: true, seal: true },
      ],
    }, "top"));
    g.d.pl.godMode = true;
    run(g, 3);
    until(g, () => g.player.x > 6.8, 120, { moveX: 1 });
    run(g, 1, { buttons: Button.Interact });
    run(g, 2);
    run(g, 80, { moveX: 1 });
    expect(g.d.sealed).toContain("r2");
    run(g, 2);
    const rat = (g.state.entities as Entity[]).find((x) => x.kind === "enemy")!;
    expect(g.state.guide?.instruction).toBe(SEALED_ROOM_LINE);
    expect(g.state.guide?.target?.entity).toBe(rat.id);
    for (const e of g.state.entities as Entity[]) if (e.kind === "enemy") e.hp = 0, g.remove(e);
    run(g, 3);
    expect(g.d.sealed).not.toContain("r2");
    expect(g.state.guide?.instruction ?? "").not.toBe(SEALED_ROOM_LINE);
  });

  it("a room's foe that left the room does not keep it sealed", () => {
    const g = game(bareSpec("top"), world({
      map: `
        ##############################
        #.......#....................#
        #...P...D..........c.........#
        #.......#....................#
        ##############################`,
      legend: { c: { spawn: { kind: "enemy", ref: "mill_rat" } }, D: { spawn: { kind: "object", ref: "door", objectType: "door" } } },
      rooms: [
        { id: "r1", rect: { x: 0, y: 0, w: 8, h: 5 }, beat: "intro", lock: false, seal: false },
        { id: "r2", rect: { x: 9, y: 0, w: 21, h: 5 }, beat: "combat_room", lock: true, seal: true },
      ],
    }, "top"));
    g.d.pl.godMode = true;
    run(g, 3);
    const door = (g.state.entities as Entity[]).find((x) => x.variant === "door")!;
    until(g, () => g.player.x > 6.8, 120, { moveX: 1 });
    run(g, 1, { buttons: Button.Interact });
    run(g, 80, { moveX: 1 });
    expect(g.d.sealed).toContain("r2");
    // The room's only foe ends up outside it (fled through the doorway before the seal, say).
    const rat = (g.state.entities as Entity[]).find((x) => x.kind === "enemy")!;
    rat.x = 3.5;
    rat.y = 1.5;
    run(g, 3);
    expect(g.d.sealed).not.toContain("r2");
    expect(door.obj!.open).toBe(true);
  });

  it("a gateless door with a room starts open and seals only while that room has live enemies", () => {
    const g = game(bareSpec("top"), world({
      map: `
        ##############################
        #.......#....................#
        #...P...D..........c.........#
        #.......#....................#
        ##############################`,
      legend: { c: { spawn: { kind: "enemy", ref: "mill_rat" } }, D: { spawn: { kind: "object", ref: "door", objectType: "door", room: "r2" } } },
      rooms: [
        { id: "r1", rect: { x: 0, y: 0, w: 8, h: 5 }, beat: "intro", lock: false, seal: false },
        { id: "r2", rect: { x: 9, y: 0, w: 21, h: 5 }, beat: "combat_room", lock: true, seal: false },
      ],
    }, "top"));
    g.d.pl.godMode = true;
    run(g, 3);
    const door = (g.state.entities as Entity[]).find((x) => x.variant === "door")!;
    expect(door.obj!.open).toBe(true);
    until(g, () => g.state.roomId === "r2", 120, { moveX: 1 });
    run(g, 40, { moveX: 1 });
    expect(g.d.sealed).toContain("r2");
    expect(door.obj!.open).toBe(false);
    for (const e of g.state.entities as Entity[]) if (e.kind === "enemy") e.hp = 0, g.remove(e);
    run(g, 3);
    expect(door.obj!.open).toBe(true);
  });

  it("a room never seals a player who has no way to hurt its enemies", () => {
    const g = game(bareSpec("top", (s) => {
      s.weapons.push({ ...s.weapons[0]!, id: "paws", kind: "none" });
      s.player.primary = "paws";
      s.player.secondary = "";
    }), world({
      map: `
        ##############################
        #.......#....................#
        #...P...D..........c.........#
        #.......#....................#
        ##############################`,
      legend: { c: { spawn: { kind: "enemy", ref: "mill_rat" } }, D: { spawn: { kind: "object", ref: "door", objectType: "door", room: "r2" } } },
      rooms: [{ id: "r2", rect: { x: 9, y: 0, w: 21, h: 5 }, beat: "combat_room", lock: true, seal: true }],
    }, "top"));
    g.d.pl.godMode = true;
    until(g, () => g.state.roomId === "r2", 120, { moveX: 1 });
    run(g, 40, { moveX: 1 });
    expect(g.d.sealed).not.toContain("r2");
  });

  it("a room does not seal while the player stands in one of its doorways", () => {
    const g = game(bareSpec("side"), world({
      map: `
        ##############################
        #............................#
        #............................#
        #............................#
        #.P.......D..........c.......#
        ##############################`,
      legend: { c: { spawn: { kind: "enemy", ref: "frost_mite" } }, D: { spawn: { kind: "object", ref: "door", objectType: "door", room: "arena", props: { w: 1, h: 3 } } } },
      rooms: [{ id: "arena", rect: { x: 9, y: 0, w: 21, h: 5 }, beat: "miniboss", lock: false, seal: true }],
    }));
    g.d.pl.godMode = true;
    const door = (g.state.entities as Entity[]).find((x) => x.variant === "door")!;
    until(g, () => g.player.x > 9.2, 200, { moveX: 1 });
    run(g, 8);
    expect(g.state.roomId).toBe("arena");
    expect(door.obj!.open).toBe(true);
    until(g, () => g.player.x > 13, 200, { moveX: 1 });
    run(g, 8);
    expect(door.obj!.open).toBe(false);
  });

  it("hit-stop freezes the world and reports timeScale 0", () => {
    const g = game(bareSpec("top"), world({ map: `
      ##########
      #P.......#
      ##########` }, "top"));
    g.hitstop(4);
    const x0 = g.player.x;
    run(g, 3, { moveX: 1 });
    expect(g.state.timeScale).toBe(0);
    expect(g.player.x).toBe(x0);
    run(g, 3, { moveX: 1 });
    expect(g.state.timeScale).toBe(1);
    expect(g.player.x).toBeGreaterThan(x0);
  });

  it("asciiWorld builds tiles, anchors and spawns", () => {
    const w = asciiWorld({ view: "top", map: `
      ####
      #P1#
      #e~#
      ####`, legend: { e: { spawn: { kind: "enemy", ref: "x" } } } });
    const a = w.areas.main!;
    expect(a.w).toBe(4);
    expect(a.tiles[2 * 4 + 2]).toBe(Tile.Water);
    expect(a.anchors.start).toEqual({ x: 1.5, y: 1.5 });
    expect(a.anchors.a1).toEqual({ x: 2.5, y: 1.5 });
    expect(a.spawns[0]).toMatchObject({ uid: "e0", kind: "enemy", ref: "x", x: 1.5, y: 2.5 });
  });
});



