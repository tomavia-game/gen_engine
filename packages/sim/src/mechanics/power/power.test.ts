import { Button, Flag, SIZE_TUNING, type GameSpec, type Signature } from "@gen/spec";
import { describe, expect, it } from "vitest";
import type { Entity } from "../../entity";
import { bareSpec, FLAT_SIDE, game, world } from "../../test-utils";
import { input, run, stateHash } from "../../testing";
import { powerData } from "./core";

const signed = (s: Partial<Signature> & Pick<Signature, "power">, view: "side" | "top" = "side", mut?: (g: GameSpec) => void) =>
  bareSpec(view, (g) => {
    g.signature = { name: "The Turn", rule: "", lesson: "", use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery", ...s };
    g.player.abilities = [];
    mut?.(g);
  });

const LOW_ROOM = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #.P..........................#
  ##############################`;

const start = (s: GameSpec, map = LOW_ROOM, legend = {}) => {
  const g = game(s, world({ map, legend }, s.meta.view));
  run(g, 20);
  return g;
};
const use = (g: ReturnType<typeof start>, b = Button.Power) => {
  g.step(input({ buttons: b }));
  g.step(input());
};

describe("the power button", () => {
  it("turns a power on and off again, counts the use and tells the screen", () => {
    const g = start(signed({ power: "gravity_flip" }));
    g.drainEvents();
    use(g);
    expect(g.state.power).toMatchObject({ name: "The Turn", power: "gravity_flip", on: true, state: 2 });
    expect(g.state.tally?.powers).toBe(1);
    expect(g.drainEvents().some((e) => e.t === "power" && e.state === "on")).toBe(true);
    run(g, 20);
    use(g);
    expect(g.state.power!.on).toBe(false);
    expect(powerData(g).uses).toBe(1);
  });

  it("holds while the button is held", () => {
    const g = start(signed({ power: "gravity_flip", use: "hold" }));
    run(g, 30, { buttons: Button.Power });
    expect(g.state.power!.on).toBe(true);
    run(g, 12);
    expect(g.state.power!.on).toBe(false);
  });

  it("changes by itself on every landing, and on the beat", () => {
    const land = start(signed({ power: "world_swap", use: "land" }));
    run(land, 10, { buttons: Button.Jump });
    run(land, 60);
    expect(land.state.power!.on).toBe(true);
    const beat = start(signed({ power: "world_swap", use: "beat" }));
    const seen = new Set<boolean>();
    for (let i = 0; i < 400; i++) {
      beat.step(input());
      seen.add(beat.state.power!.on);
    }
    expect(seen.size).toBe(2);
    expect(beat.state.power!.beatEvery).toBeGreaterThan(1);
  });

  it("runs out: a wait, a meter and a count, each with a way back", () => {
    const wait = start(signed({ power: "time_stop", limit: "cooldown" }));
    use(wait);
    expect(wait.state.power!.ready).toBe(false);
    run(wait, 60 * 8);
    expect(wait.state.power).toMatchObject({ on: false, ready: true });

    const meter = start(signed({ power: "gravity_flip", limit: "meter", strength: 1 }));
    use(meter);
    run(meter, 60 * 5);
    expect(meter.state.power!.on).toBe(false);
    run(meter, 60 * 3);
    expect(meter.state.power!.ready).toBe(true);

    const some = start(signed({ power: "gravity_flip", limit: "charges", strength: 1 }));
    for (let i = 0; i < 8; i++) {
      use(some);
      run(some, 30);
    }
    expect(some.state.power!.charges!.n).toBe(0);
    expect(some.state.power!.on).toBe(false);
    run(some, 60 * 6);
    expect(some.state.power!.charges!.n).toBe(1);
  });

  it("takes health but never the last of it", () => {
    const g = start(signed({ power: "gravity_flip", price: "health" }));
    const full = g.player.hp;
    use(g);
    expect(g.player.hp).toBeLessThan(full);
    for (let i = 0; i < 80; i++) {
      use(g);
      run(g, 14);
    }
    expect(g.player.hp).toBeGreaterThan(g.player.maxHp * 0.15);
  });

  it("is the same after a save", () => {
    for (const power of ["gravity_flip", "time_stop", "recall", "world_swap", "size_shift"] as const) {
      const a = start(signed({ power }), LOW_ROOM.replace("....#\n  ####", "e...#\n  ####"), { e: { spawn: { kind: "enemy", ref: "frost_mite" } } });
      run(a, 40, { moveX: 1 });
      use(a);
      const b = game(a.spec, a.world);
      b.load(a.save());
      for (const g of [a, b]) run(g, 90, { moveX: 1 });
      expect(stateHash(b), power).toBe(stateHash(a));
    }
  });
});

describe("gravity flip", () => {
  it("walks and jumps on the ceiling, and falls back", () => {
    const g = start(signed({ power: "gravity_flip" }));
    use(g);
    run(g, 60);
    expect(g.player.y - g.player.h).toBeCloseTo(1, 3);
    expect(g.player.grounded).toBe(true);
    const x = g.player.x;
    run(g, 30, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(x + 1.5);
    run(g, 8, { buttons: Button.Jump });
    expect(g.player.y - g.player.h).toBeGreaterThan(1.5);
    run(g, 60);
    expect(g.player.y - g.player.h).toBeCloseTo(1, 3);
    use(g);
    run(g, 60);
    expect(g.player.y).toBeCloseTo(6, 3);
  });

  it("will not throw the player into the sky", () => {
    const sky = `\n${Array.from({ length: 30 }, () => `  ${".".repeat(20)}`).join("\n")}\n  .P..................\n  ####################`;
    const g = start(signed({ power: "gravity_flip" }), sky);
    g.drainEvents();
    use(g);
    expect(g.state.power!.on).toBe(false);
    expect(g.drainEvents().some((e) => e.t === "power" && e.state === "empty")).toBe(true);
  });

  it("drops a walking enemy onto the ceiling too", () => {
    const g = start(signed({ power: "gravity_flip" }), LOW_ROOM.replace("P....", "P...e"), { e: { spawn: { kind: "enemy", ref: "frost_mite" } } });
    const e = (g.state.entities as Entity[]).find((x) => x.kind === "enemy")!;
    use(g);
    run(g, 70);
    expect(e.y - e.h).toBeLessThan(1.4);
    expect(e.flags & Flag.Flipped).toBeTruthy();
  });
});

describe("time stop", () => {
  it("holds enemies still and leaves the player moving", () => {
    const g = start(signed({ power: "time_stop" }), LOW_ROOM.replace("P...........", "P..........e"), { e: { spawn: { kind: "enemy", ref: "frost_mite" } } });
    const e = (g.state.entities as Entity[]).find((x) => x.kind === "enemy")!;
    run(g, 60);
    use(g);
    const at = e.x;
    const x = g.player.x;
    run(g, 40, { moveX: 1 });
    expect(e.x).toBe(at);
    expect(g.player.x).toBeGreaterThan(x + 2);
  });
});

describe("recall", () => {
  it("brings the player back along the way they came", () => {
    const g = start(signed({ power: "recall" }), FLAT_SIDE);
    const x = g.player.x;
    run(g, 100, { moveX: 1 });
    run(g, 200);
    expect(g.state.power!.mark!.x).toBeCloseTo(x, 1);
    use(g);
    expect(g.player.x).toBeCloseTo(x, 1);
  });
});

describe("size shift", () => {
  it("shrinks, and will not grow where there is no room", () => {
    const g = start(signed({ power: "size_shift" }), `
  ####################
  #..................#
  #..................#
  #......#############
  #.P................#
  ####################`.replace("#.P................#", "#..................#").replace("#......#############", "#.P....#############"));
    use(g);
    expect(g.player.h).toBe(SIZE_TUNING.small.h);
    run(g, 120, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(9);
    use(g);
    expect(g.state.power!.on).toBe(true);
    run(g, 120, { moveX: -1 });
    use(g);
    expect(g.player.h).toBe(1.5);
  });
});

describe("world swap", () => {
  it("has walls in one version only and refuses to step into one", () => {
    const s = signed({ power: "world_swap" });
    const w = world({ map: LOW_ROOM });
    const area = w.areas[w.startArea]!;
    area.phase = new Array(area.w * area.h).fill(0);
    for (let y = 1; y < 6; y++) {
      area.tiles[y * area.w + 8] = 1;
      area.phase[y * area.w + 8] = 1;
      for (let x = 14; x < 18; x++) {
        area.tiles[y * area.w + x] = 1;
        area.phase[y * area.w + x] = 2;
      }
    }
    const g = game(s, w);
    run(g, 90, { moveX: 1 });
    expect(g.player.x).toBeLessThan(8);
    use(g);
    run(g, 90, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(13);
    use(g);
    run(g, 20, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(15);
    use(g);
    expect(g.state.power!.on).toBe(false);
  });
});
