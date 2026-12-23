import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ARSENAL, Button, FAIR, FEEL_MODEL_IDS, TOP, Tile, VEHICLE, parseSpec, t5, topSprintMul, topWalkSpeed,
  type FeelModel, type FeelSpec, type GameSpec, type SimEvent,
} from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Game } from "../game";
import { giveItem } from "../logic/items";
import { fairShotSpeed } from "../stats";
import { input, run, stateHash, tap } from "../testing";
import { city, onRoad, ROAD_Y } from "../open/crime/test-helpers";
import { crime } from "../open/crime/data";
import { enterVehicle, spawnVehicle } from "../open/vehicles";
import { driveFloor, sprintSpeed } from "../open/vehicles/top";
import { spreadNow } from "./arms";
import { fl } from "./data";

const AIM = { aimX: 1, aimY: 0 };
const feel = (f: FeelSpec, mut?: (s: GameSpec) => void) =>
  city((s) => {
    s.feel = f;
    mut?.(s);
  });
const model = (m: FeelModel, mut?: (s: GameSpec) => void) => feel({ model: m }, mut);
const speed = (g: Game) => Math.hypot(g.player.vx, g.player.vy);
const count = (ev: SimEvent[], t: string) => ev.filter((e) => e.t === t).length;
const fx = (ev: SimEvent[], name: string) => ev.filter((e) => e.t === "feel" && e.fx === name).length;

function start(g: Game, x = 120.5): Game {
  onRoad(g, x);
  run(g, 2);
  return g;
}

function armed(g: Game): Game {
  start(g);
  giveItem(g, "pistol_item", 1);
  giveItem(g, "pistol_ammo", 20);
  run(g, 120);
  return g;
}

interface Measure {
  walk: number;
  toWalk: number;
  stop: number;
  sprint: number;
  toSprint: number;
  coast: number;
  swap: number;
  reload: number;
  kick: number;
  bloom: number;
  lunge: number;
  stopHit: number;
}

function measure(m: FeelModel | null): Measure {
  const make = () => (m ? model(m) : city());
  let g = start(make());
  let toWalk = 0;
  const walkTop = g.moveSpeed;
  while (speed(g) < walkTop * 0.98 && toWalk < 600) (run(g, 1, { moveX: 1 }), toWalk++);
  run(g, 60, { moveX: 1 });
  const walk = speed(g);
  const x0 = g.player.x;
  run(g, 120);
  const stop = g.player.x - x0;

  g = start(make());
  let toSprint = 0;
  const sprintTop = sprintSpeed(g.spec);
  while (speed(g) < sprintTop * 0.98 && toSprint < 600) (run(g, 1, { moveX: 1, buttons: Button.Dash }), toSprint++);
  run(g, 30, { moveX: 1, buttons: Button.Dash });
  const sprint = speed(g);
  const sx = g.player.x;
  run(g, 180);
  const coast = g.player.x - sx;

  g = armed(make());
  tap(g, Button.Next);
  tap(g, Button.Next);
  expect(g.state.player.weapons.primary).toBe("pistol");
  let swap = 2;
  while (swap < 300 && !count(run(g, 1, { ...AIM, buttons: Button.Attack }), "shoot")) swap++;

  for (let i = 0; i < 4; i++) {
    run(g, 1, { ...AIM });
    let n = 0;
    while (n++ < 120 && !count(run(g, 1, { ...AIM, buttons: Button.Attack }), "shoot"));
  }
  const kick = g.state.feel ? Math.abs(g.state.feel.kick) + g.state.feel.rise : 0;
  const bloom = g.state.feel ? g.state.feel.bloom : 0;

  run(g, 240);
  const c = crime(g);
  c.mags.pistol = 0;
  tap(g, Button.Reload);
  let reload = 0;
  while (reload < 1200 && g.state.open!.arsenal!.reload < 1) (run(g, 1), reload++);

  g = start(make());
  const px = g.player.x;
  tap(g, Button.Attack, AIM);
  run(g, 30, AIM);
  const lunge = g.player.x - px;

  g = start(make());
  g.hitstop(10);
  const stopHit = g.d.hitstop;
  return { walk, toWalk: toWalk / 60, stop, sprint, toSprint: toSprint / 60, coast, swap: swap / 60, reload: reload / 60, kick, bloom, lunge, stopHit };
}

describe("the handling models", () => {
  const table = new Map<string, Measure>();
  const of = (m: FeelModel | "none") => {
    if (!table.has(m)) table.set(m, measure(m === "none" ? null : m));
    return table.get(m)!;
  };

  it("differ from each other in what a player feels: every pair is at least a fifth apart on four measures", () => {
    const keys: (keyof Measure)[] = ["walk", "toWalk", "stop", "sprint", "toSprint", "coast", "swap", "reload", "kick", "bloom", "lunge", "stopHit"];
    const rows: string[] = [];
    for (const m of ["none", ...FEEL_MODEL_IDS] as const) rows.push([m, ...keys.map((k) => of(m)[k].toFixed(2))].join("\t"));
    if (process.env.FEEL_TABLE) writeFileSync(process.env.FEEL_TABLE, ["model", ...keys].join("\t") + "\n" + rows.join("\n") + "\n");
    for (let i = 0; i < FEEL_MODEL_IDS.length; i++) {
      for (let j = i + 1; j < FEEL_MODEL_IDS.length; j++) {
        const a = of(FEEL_MODEL_IDS[i]!), b = of(FEEL_MODEL_IDS[j]!);
        const apart = keys.filter((k) => Math.abs(a[k] - b[k]) > 0.2 * Math.max(Math.abs(a[k]), Math.abs(b[k]), 0.01));
        expect(apart.length, `${FEEL_MODEL_IDS[i]} against ${FEEL_MODEL_IDS[j]}: ${apart.join(",")}\n${rows.join("\n")}`).toBeGreaterThanOrEqual(4);
      }
    }
  }, 120_000);

  it("keep their character: the heavy walk is the slowest to start, the arcade swap the quickest, the gunslinger kick the hardest", () => {
    const heavy = of("heavy"), arcade = of("arcade"), tactical = of("tactical"), momentum = of("momentum"), gun = of("gunslinger"), brawler = of("brawler");
    for (const m of FEEL_MODEL_IDS) if (m !== "heavy") expect(of(m).toWalk).toBeLessThan(heavy.toWalk);
    for (const m of FEEL_MODEL_IDS) if (m !== "arcade") expect(of(m).swap).toBeGreaterThan(arcade.swap);
    for (const m of FEEL_MODEL_IDS) if (m !== "gunslinger") expect(of(m).kick).toBeLessThan(gun.kick);
    for (const m of FEEL_MODEL_IDS) if (m !== "momentum") expect(of(m).sprint).toBeLessThan(momentum.sprint);
    for (const m of FEEL_MODEL_IDS) if (m !== "momentum") expect(of(m).toSprint).toBeLessThan(momentum.toSprint);
    for (const m of FEEL_MODEL_IDS) if (m !== "momentum") expect(of(m).coast).toBeLessThan(momentum.coast * 0.6);
    for (const m of FEEL_MODEL_IDS) if (m !== "brawler") expect(of(m).lunge).toBeLessThan(brawler.lunge);
    expect(heavy.swap).toBeGreaterThan(arcade.swap * 4);
    expect(tactical.stopHit).toBe(0);
    expect(heavy.walk).toBeLessThan(arcade.walk * 0.85);
  }, 120_000);

  it("are not the game without the field: every model is at least a fifth off the base on three measures", () => {
    const base = of("none");
    expect(base.walk).toBeCloseTo(t5(TOP.moveSpeed, 3), 1);
    const keys: (keyof Measure)[] = ["walk", "toWalk", "stop", "sprint", "toSprint", "swap", "reload", "lunge", "stopHit"];
    for (const m of FEEL_MODEL_IDS) {
      const a = of(m);
      const apart = keys.filter((k) => Math.abs(a[k] - base[k]) > 0.2 * Math.max(Math.abs(a[k]), Math.abs(base[k]), 0.01));
      expect(apart.length, `${m}: ${apart.join(",")}`).toBeGreaterThanOrEqual(3);
    }
  }, 120_000);
});

describe("axes and tiers", () => {
  it("an axis override takes that row from another model and leaves the rest", () => {
    const g = feel({ model: "heavy", weapons: "arcade" });
    expect(g.handling!.weapons.draw).toBe(model("arcade").handling!.weapons.draw);
    expect(g.handling!.move.accel).toBe(model("heavy").handling!.move.accel);
  });

  it("weight slows starts and stops; kick scales recoil", () => {
    const light = feel({ model: "steady", weight: 1 }).handling!, heavy = feel({ model: "steady", weight: 5 }).handling!;
    expect(light.move.accel).toBeLessThan(heavy.move.accel);
    expect(light.move.stop).toBeLessThan(heavy.move.stop);
    const soft = feel({ model: "steady", kick: 1 }).handling!, hard = feel({ model: "steady", kick: 5 }).handling!;
    expect(soft.weapons.recoil.rise).toBeLessThan(hard.weapons.recoil.rise);
    expect(soft.impact.shake).toBeLessThan(hard.impact.shake);
  });
});

describe("a game without the field", () => {
  it("has no handling, no feel view and no feel data in its save", () => {
    const g = start(city());
    run(g, 30, { moveX: 1, buttons: Button.Jump | Button.Sneak });
    expect(g.handling).toBeNull();
    expect(g.state.feel).toBeUndefined();
    expect(g.d.fl).toBeUndefined();
    expect(g.save()).not.toContain('"fl"');
  });

  it("a regional game ignores the field", () => {
    const spec = parseSpec({ ...FIXTURES.top_lanternfox!, feel: { model: "arcade" } });
    expect(spec.feel).toEqual({ model: "arcade" });
    expect(topWalkSpeed(spec)).toBe(t5(TOP.moveSpeed, spec.player.speed));
    expect(topSprintMul(spec)).toBe(TOP.sprintMul);
  });

  it("a spec with an unknown model parses without the field", () => {
    const spec = parseSpec({ ...FIXTURES.open_saltmarrow!, feel: { model: "floaty" } });
    expect(spec.feel).toBeUndefined();
  });
});

describe("moves", () => {
  it("the same inputs give the same state twice", () => {
    const play = () => {
      const g = armed(model("momentum"));
      for (let t = 0; t < 600; t++) {
        const a = (t % 97) / 15;
        g.step(input({ moveX: Math.cos(a), moveY: Math.sin(a) * 0.2, look: a * 0.1, aimX: 1, aimY: 0, buttons: (t % 40 < 20 ? Button.Dash : 0) | (t % 53 === 0 ? Button.Jump : 0) | (t % 31 < 3 ? Button.Attack : 0) | (t % 120 > 100 ? Button.Sneak : 0) }));
        g.drainEvents();
      }
      return stateHash(g);
    };
    expect(play()).toBe(play());
  });

  it("a hop lifts the player and lands; the heavy model has none", () => {
    const g = start(model("arcade"));
    const ev = run(g, 1, { buttons: Button.Jump });
    expect(ev.some((e) => e.t === "move_fx" && e.fx === "jump")).toBe(true);
    run(g, 10);
    expect(g.player.z).toBeGreaterThan(0.5);
    expect(g.state.feel!.stance).toBe("air");
    const land = run(g, 40);
    expect(land.some((e) => e.t === "move_fx" && e.fx === "land")).toBe(true);
    expect(g.player.z).toBe(0);
    const h = start(model("heavy"));
    run(h, 12, { buttons: Button.Jump });
    expect(h.player.z).toBe(0);
  });

  it("a hop keeps its height in a game with rooftops to climb", () => {
    const roofs = (s: GameSpec) => {
      s.open!.explore = FIXTURES.open_saltmarrow!.open!.explore;
    };
    const g = start(model("steady", roofs));
    expect(g.spec.open!.explore).toBeTruthy();
    run(g, 1, { buttons: Button.Jump });
    run(g, 10);
    expect(g.player.z).toBeGreaterThan(0.3);
    expect(g.state.feel!.z).toBeGreaterThan(0.3);
    run(g, 40);
    expect(g.player.z).toBe(0);
    const base = start(city(roofs));
    run(base, 12, { buttons: Button.Jump });
    expect(base.player.z).toBe(0);
  });

  it("the tactical landing costs speed and is announced", () => {
    const g = start(model("tactical"));
    run(g, 60, { moveX: 1 });
    const before = speed(g);
    run(g, 1, { moveX: 1, buttons: Button.Jump });
    const ev = run(g, 30, { moveX: 1 });
    expect(fx(ev, "hard_land")).toBe(1);
    expect(speed(g)).toBeLessThan(before * 0.9);
    run(g, 60, { moveX: 1 });
    expect(speed(g)).toBeCloseTo(before, 1);
  });

  it("a press that is both jump and sprint hops on a tap and sprints on a hold", () => {
    const both = Button.Jump | Button.Dash;
    const g = start(model("arcade"));
    run(g, 20, { moveX: 1, buttons: both });
    expect(g.player.z).toBe(0);
    expect(g.d.pl.sprinting).toBe(true);
    const h = start(model("arcade"));
    run(h, 4, { moveX: 1, buttons: both });
    run(h, 6, { moveX: 1 });
    expect(h.player.z).toBeGreaterThan(0);
    const bare = start(model("arcade"));
    const P = bare.d.state.player;
    P.abilities = P.abilities.filter((a) => a !== "sprint" && a !== "dash");
    run(bare, 3, { moveX: 1, buttons: both });
    expect(bare.player.z).toBeGreaterThan(0);
  });

  it("a slide starts from a sprint, is faster than the sprint and ends by itself", () => {
    const g = start(model("arcade"));
    run(g, 60, { moveX: 1, buttons: Button.Dash });
    const top = speed(g);
    const ev = run(g, 1, { moveX: 1, buttons: Button.Dash | Button.Sneak });
    expect(fx(ev, "slide")).toBe(1);
    expect(g.state.feel!.stance).toBe("slide");
    expect(speed(g)).toBeGreaterThan(top * 1.2);
    const end = run(g, 120, { moveX: 1, buttons: Button.Sneak });
    expect(fx(end, "slide_end")).toBe(1);
    expect(g.state.feel!.stance).toBe("crouch");
    const up = run(g, 2, { moveX: 1 });
    expect(fx(up, "stand")).toBe(1);
  });

  it("a walk is too slow to slide; it crouches and slows instead", () => {
    const g = start(model("arcade"));
    run(g, 60, { moveX: 1 });
    const walk = speed(g);
    const ev = run(g, 30, { moveX: 1, buttons: Button.Sneak });
    expect(fx(ev, "slide")).toBe(0);
    expect(fx(ev, "crouch")).toBe(1);
    expect(speed(g)).toBeLessThan(walk * 0.8);
  });

  it("sprinting is forward only where the model says so, and moving backward is slower", () => {
    const g = start(model("heavy"));
    run(g, 120, { moveX: 1, look: 0, buttons: Button.Dash });
    expect(g.d.pl.sprinting).toBe(true);
    const fwd = speed(g);
    const h = start(model("heavy"));
    run(h, 120, { moveX: -1, look: 0, buttons: Button.Dash });
    expect(h.d.pl.sprinting).toBe(false);
    expect(speed(h)).toBeLessThan(fwd * 0.55);
    const a = start(model("arcade"));
    run(a, 60, { moveX: -1, look: 0, buttons: Button.Dash });
    expect(a.d.pl.sprinting).toBe(true);
  });
});

describe("mantling", () => {
  const fence = (g: Game, x: number, thick = 1, t: number = Tile.Low) => {
    for (let k = 0; k < thick; k++) for (let y = 30; y <= 37; y++) g.grid.set(x + k, y, t);
    g.grid.touch();
  };

  it("slides along a wall at the free part of the push, as fast as a game without the field", () => {
    const base = start(city(), 122.5);
    fence(base, 124, 1, Tile.Solid);
    run(base, 45, { moveX: 1, moveY: 0.5 });
    const share = base.player.vy / topWalkSpeed(base.spec);
    expect(share).toBeGreaterThan(0.4);
    for (const m of FEEL_MODEL_IDS) {
      const g = start(model(m), 122.5);
      fence(g, 124, 1, Tile.Solid);
      run(g, 45, { moveX: 1, moveY: 0.5 });
      expect(g.player.vx, m).toBe(0);
      expect(g.player.vy / topWalkSpeed(g.spec), m).toBeGreaterThan(share * 0.9);
      const near = start(model(m), 122.5);
      fence(near, 124, 1, Tile.Solid);
      run(near, 45, { moveX: 1, moveY: 0.06 });
      expect(near.player.vy / topWalkSpeed(near.spec), m).toBeGreaterThan(0.05);
    }
  });

  it("crosses a low wall one tile thick and keeps speed in the running model", () => {
    const g = start(model("momentum"), 120.5);
    fence(g, 124);
    const ev = run(g, 150, { moveX: 1, buttons: Button.Dash });
    expect(fx(ev, "mantle")).toBe(1);
    expect(g.player.x).toBeGreaterThan(125.3);
    expect(Math.abs(g.player.y - ROAD_Y)).toBeLessThan(0.2);
  });

  it("the heavy model climbs over slowly after a push; without the field the wall holds", () => {
    const time = (m: FeelModel) => {
      const g = start(model(m), 122.5);
      fence(g, 124);
      let n = 0;
      while (g.player.x < 125.3 && n < 600) (run(g, 1, { moveX: 1 }), n++);
      return n / 60;
    };
    expect(time("heavy")).toBeGreaterThan(time("momentum") + 0.8);
    const g = start(city(), 122.5);
    fence(g, 124);
    run(g, 240, { moveX: 1 });
    expect(g.player.x).toBeLessThan(124);
  });

  it("never crosses a wall, a wall behind the low one, or a low wall two tiles thick", () => {
    for (const build of [
      (g: Game) => fence(g, 124, 1, Tile.Solid),
      (g: Game) => (fence(g, 124), fence(g, 125, 1, Tile.Solid)),
      (g: Game) => fence(g, 124, 2),
    ]) {
      const g = start(model("momentum"), 121.5);
      build(g);
      const ev = run(g, 240, { moveX: 1, buttons: Button.Dash });
      expect(fx(ev, "mantle")).toBe(0);
      expect(g.player.x).toBeLessThan(124);
    }
  });

  it("does not start when the player brushes along the wall", () => {
    const g = start(model("momentum"), 123.2);
    fence(g, 124);
    const ev = run(g, 120, { moveX: 0.3, moveY: 1 });
    expect(fx(ev, "mantle")).toBe(0);
  });
});

describe("weapons", () => {
  it("a switch holsters, then draws; the weapon fires only when it is up", () => {
    const g = armed(model("tactical"));
    tap(g, Button.Next);
    const ev = tap(g, Button.Next);
    expect(fx(ev, "holster")).toBe(1);
    expect(g.state.feel!.draw).toBeLessThan(0.2);
    const W = g.handling!.weapons;
    const during = run(g, Math.floor((W.holster + W.draw) * 60) - 4, { ...AIM, buttons: Button.Attack });
    expect(count(during, "shoot")).toBe(0);
    expect(fx(during, "draw")).toBe(1);
    const after = run(g, 12, { ...AIM, buttons: Button.Attack });
    expect(count(after, "shoot")).toBe(1);
    expect(g.state.feel!.draw).toBe(1);
  });

  it("the quick swap returns to the last weapon almost at once where the model has one", () => {
    const g = armed(model("arcade"));
    expect(g.state.player.weapons.primary).toBe("pistol");
    tap(g, Button.Next);
    expect(g.state.player.weapons.primary).toBe("fists");
    tap(g, Button.Prev);
    expect(g.state.player.weapons.primary).toBe("pistol");
    const ev = run(g, 8, { ...AIM, buttons: Button.Attack });
    expect(count(ev, "shoot")).toBe(1);
    const t = armed(model("tactical"));
    giveItem(t, "bat_item", 1);
    run(t, 60);
    tap(t, Button.Next);
    expect(t.state.player.weapons.primary).toBe("bat");
    tap(t, Button.Prev);
    expect(t.state.player.weapons.primary).toBe("pistol");
    tap(t, Button.Prev);
    expect(t.state.player.weapons.primary).toBe("fists");
  });

  it("aiming down sights slows the walk and tightens the shot; a model without sights ignores the button", () => {
    const g = armed(model("tactical"));
    run(g, 60, { moveX: 1 });
    const walk = speed(g);
    const hip = g.state.feel!.bloom;
    const ev = run(g, 60, { moveX: 1, buttons: Button.Secondary });
    expect(fx(ev, "aim")).toBe(1);
    expect(g.state.feel!.aim).toBe(1);
    expect(speed(g)).toBeLessThan(walk * 0.7);
    expect(g.state.feel!.bloom).toBeLessThan(hip * 0.5);
    expect(fx(run(g, 2, { moveX: 1 }), "unaim")).toBe(1);
    const a = armed(model("arcade"));
    run(a, 30, { buttons: Button.Secondary });
    expect(a.state.feel!.aim).toBe(0);
  });

  it("fists have no sights, and a game with a second weapon keeps its button", () => {
    const g = start(model("tactical"));
    run(g, 30, { buttons: Button.Secondary });
    expect(g.state.feel!.aim).toBe(0);
    const s = armed(model("tactical", (sp) => (sp.player.secondary = "bat")));
    run(s, 30, { buttons: Button.Secondary });
    expect(s.state.feel!.aim).toBe(0);
  });

  it("shots kick the aim off and the kick settles; bloom grows with fire and with movement", () => {
    const g = armed(model("gunslinger"));
    const still = g.state.feel!.bloom;
    const ev = tap(g, Button.Attack, AIM);
    expect(count(ev, "shoot")).toBe(1);
    expect(fx(ev, "kick")).toBe(1);
    expect(g.state.feel!.rise).toBeGreaterThan(2);
    expect(Math.abs(g.state.feel!.kick)).toBeGreaterThan(0.01);
    expect(g.state.feel!.bloom).toBeGreaterThan(still + 3);
    run(g, 180);
    expect(g.state.feel!.rise).toBeLessThan(0.1);
    expect(g.state.feel!.bloom).toBeCloseTo(still, 1);
    run(g, 60, { moveX: 1 });
    expect(g.state.feel!.bloom).toBeGreaterThan(still);
  });

  it("sprinting lowers a gun: the shot waits for the sprint to end", () => {
    const g = armed(model("heavy"));
    run(g, 90, { moveX: 1, buttons: Button.Dash });
    expect(g.d.pl.sprinting).toBe(true);
    const out = Math.round(g.handling!.move.sprint.out * 60);
    const ev = run(g, out - 3, { moveX: 1, ...AIM, buttons: Button.Dash | Button.Attack });
    expect(count(ev, "shoot")).toBe(0);
    expect(g.d.pl.sprinting).toBe(false);
    expect(count(run(g, 8, { moveX: 1, ...AIM, buttons: Button.Dash | Button.Attack }), "shoot")).toBe(1);
  });

  it("a gun fires from a seat right after a sprint to the car, without the spread of running", () => {
    for (const m of ["heavy", "momentum", "gunslinger"] as const) {
      const g = armed(model(m));
      run(g, 90, { moveX: 1, buttons: Button.Dash });
      expect(fl(g).sprintOut, m).toBeGreaterThan(0);
      const v = spawnVehicle(g, "sedan", g.player.x + 3, ROAD_Y, { dir: 0, owned: true })!;
      expect(enterVehicle(g, v, true), m).toBe(true);
      run(g, 1, { moveX: 1, buttons: Button.Dash });
      expect(fl(g).sprintOut, m).toBe(0);
      run(g, 90, { moveX: 1 });
      expect(Math.hypot(g.player.vx, g.player.vy), m).toBeGreaterThan(g.moveSpeed);
      expect(spreadNow(g, g.handling!), m).toBeCloseTo(g.handling!.weapons.hip, 5);
      expect(count(tap(g, Button.Attack, AIM), "shoot"), m).toBe(1);
    }
  });

  it("the gunslinger loads one round at a time and can fire between rounds", () => {
    const g = armed(model("gunslinger"));
    const c = crime(g);
    const size = c.mags.pistol!;
    c.mags.pistol = 0;
    tap(g, Button.Reload);
    let rounds = 0, ticks = 0;
    while (rounds < 2 && ticks++ < 600) rounds += fx(run(g, 1), "round");
    expect(c.mags.pistol).toBe(2);
    const ev = tap(g, Button.Attack, AIM);
    expect(count(ev, "shoot")).toBe(1);
    expect(c.mags.pistol).toBe(1);
    expect(c.reload.pistol).toBeUndefined();
    tap(g, Button.Reload);
    let n = 0;
    while (g.state.open!.arsenal!.reload < 1 && n++ < 1200) run(g, 1);
    expect(c.mags.pistol).toBe(size);
  });

  it("a magazine model reloads in one go, faster or slower by its model", () => {
    const time = (m: FeelModel) => {
      const g = armed(model(m));
      crime(g).mags.pistol = 0;
      tap(g, Button.Reload);
      let n = 0;
      while (g.state.open!.arsenal!.reload < 1 && n++ < 1200) run(g, 1);
      return n / 60;
    };
    const base = t5(ARSENAL.reload, 3);
    expect(time("arcade")).toBeLessThan(base * 0.75);
    expect(time("heavy")).toBeGreaterThan(base * 1.25);
  });
});

describe("fairness under every model", () => {
  it("enemy shots stay under the cap of the model's own walk, and a driven land vehicle outruns its sprint", () => {
    for (const m of FEEL_MODEL_IDS) {
      const g = model(m);
      const walk = topWalkSpeed(g.spec);
      expect(g.moveSpeed).toBeCloseTo(walk, 5);
      expect(fairShotSpeed(g.spec, 99)).toBeCloseTo(walk * FAIR.maxProjectileSpeedRatio, 5);
      expect(sprintSpeed(g.spec)).toBeCloseTo(walk * g.handling!.move.sprint.mul, 5);
      g.spec.meta.sim = 3;
      expect(driveFloor(g.spec, "car")).toBeCloseTo(VEHICLE.minOverSprint * sprintSpeed(g.spec), 5);
    }
  });

  it("the hurt pause and the shake follow the model", () => {
    const g = start(model("tactical"));
    g.hitstop(6);
    expect(g.d.hitstop).toBe(0);
    g.hitstop(6, true);
    expect(g.d.hitstop).toBeGreaterThan(0);
    const b = start(model("brawler"));
    b.hitstop(6);
    expect(b.d.hitstop).toBeGreaterThan(8);
  });
});

it("fl is created only for a game with handling", () => {
  const g = start(model("steady"));
  expect(fl(g).stance).toBe("stand");
  expect(g.save()).toContain('"fl"');
});
