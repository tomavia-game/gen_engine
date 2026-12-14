/**
 * Parity: vehicle damage and destruction (docs/feedback/research/mechanics-reference.md, family 2).
 *
 * The reference sequence of the games people know: damage shows in stages before it
 * matters, a badly hurt vehicle drives worse, fatal damage sets it on fire for a few
 * seconds in which the driver can still get out, the blast hurts most at its centre,
 * throws what stands around and sets off the next burning vehicle sooner, and what is
 * left is a burnt wreck that stays as an obstacle and is cleared away out of sight.
 */
import { describe, expect, it } from "vitest";
import { FAIR, Flag, NO_INPUT, OPEN_FAIR, VEHICLE, damageStage, type DestructEvent, type SimEvent } from "@gen/spec";
import type { Entity } from "../entity";
import { blastShare, damageVehicle, enterable, exitVehicle, forwardSpeed, spawnPed, spawnVehicle, statsOf, wrecked, wrecking } from "../open/vehicles/index";
import { ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame, vehicles } from "../open/vehicles/testkit";
import { vehicleWorld } from "../open/vehicles/testkit";
import { Game } from "../game";

type Destruct = DestructEvent & { t: "destruct" };
const destructs = (ev: SimEvent[], id?: number) => ev.filter((e): e is Destruct => e.t === "destruct" && (id === undefined || e.id === id));

/**
 * The ranges this file holds the sim to. Sources (docs/feedback/research/mechanics-reference.md, section 2):
 * only the stage thresholds have a documented source (the vehicle health documentation of a multiplayer mod
 * of a well-known open-world game, read from search excerpts: smoke from about 65% of health, dark smoke under
 * about 39%, fire under 25%; ours are VEHICLE.stage). Every range below is CHOSEN HERE from community
 * convention ([C] in the note: no published measurement was found), sized to this engine's tiles and fairness
 * floors. They are design targets, not measured reference values.
 */
const REF = {
  /** Chosen here: seconds from fatal damage to the blast: long enough to bail out, short enough to stay tense (convention: 3 to 6 s). */
  fuse: [2.5, 6],
  /** Chosen here: a chain reaction is quicker than a first fire but never under the telegraph floor. */
  chainFuse: [FAIR.minTell * 2, 2],
  /** Chosen here: blast radius in car lengths (a sedan is 1.9 tiles long; convention is 2 to 3, kept smaller because streets are two lengths wide). */
  radiusLengths: [1, 2.5],
  /** Chosen here: damage at the rim as a share of the centre. */
  rimShare: [0.2, 0.6],
  /** Chosen here: a smoking vehicle keeps this share of its top speed. */
  smokingTop: [0.7, 0.95],
  /** Chosen here: seconds a wreck stays at least (convention: until off screen). */
  linger: [10, 60],
};
const within = (v: number, [lo, hi]: readonly number[]) => v >= lo! && v <= hi!;

describe("parity: damage stages", () => {
  it("hit points take a vehicle through intact, dented and smoking, one destruct event per change, with the cause", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1)!;
    g.step(NO_INPUT);
    g.drainEvents();
    expect(damageStage(v)).toBe("intact");
    damageVehicle(g, v, v.maxHp * 0.45, 0, "crash");
    expect(damageStage(v)).toBe("dented");
    damageVehicle(g, v, v.maxHp * 0.3, 0, "shot");
    expect(damageStage(v)).toBe("smoking");
    const ev = destructs(g.drainEvents(), v.id);
    expect(ev.map((e) => `${e.from}>${e.stage}:${e.cause}`)).toEqual(["intact>dented:crash", "dented>smoking:shot"]);
    // Small damage inside a stage announces nothing.
    damageVehicle(g, v, 1, 0, "shot");
    expect(destructs(g.drainEvents(), v.id)).toHaveLength(0);
  });

  it("a smoking vehicle is slower, and a repair restores it and announces the way back", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = rideAt(g, "sedan", 40, ROAD_Y + 1, 0);
    const st = statsOf(g, v);
    damageVehicle(g, v, v.maxHp * (1 - VEHICLE.stage.smoking), 0, "shot");
    expect(damageStage(v)).toBe("smoking");
    hold(g, 6, 1, 0);
    const share = forwardSpeed(v) / st.top;
    expect(within(share, REF.smokingTop), `smoking top share ${share}`).toBe(true);
    g.drainEvents();
    v.hp = v.maxHp;
    hold(g, 6, 1, 0);
    expect(forwardSpeed(v)).toBeGreaterThan(st.top * 0.97);
    expect(destructs(g.drainEvents(), v.id).map((e) => `${e.stage}:${e.cause}`)).toEqual(["intact:repair"]);
  });

  it("a vehicle that starts damaged (a spawn, an old save) takes its stage without an event", () => {
    const g = vehicleGame(cityVehicleSpec());
    g.drainEvents();
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1, { hp: 20 })!;
    hold(g, 0.2, 0, 0);
    expect(damageStage(v)).toBe("smoking");
    expect(destructs(g.drainEvents(), v.id)).toHaveLength(0);
  });
});

describe("parity: fire, blast and wreck", () => {
  function blowUp(g: ReturnType<typeof vehicleGame>, v: Entity): { fuse: number; events: SimEvent[] } {
    g.drainEvents();
    damageVehicle(g, v, 99999, 0, "shot");
    const events: SimEvent[] = [];
    let fuse = -1;
    for (let i = 0; i < 60 * 10; i++) {
      g.step(NO_INPUT);
      const ev = g.drainEvents();
      events.push(...ev);
      if (fuse < 0 && ev.some((e) => e.t === "explosion" && e.source === v.id)) {
        fuse = (i + 1) / 60;
        break;
      }
    }
    return { fuse, events };
  }

  it("fatal damage sets the vehicle burning for the fuse, then the blast; the numbers sit in the reference ranges", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1)!;
    g.step(NO_INPUT);
    const { fuse, events } = blowUp(g, v);
    expect(within(fuse, REF.fuse), `fuse ${fuse}`).toBe(true);
    expect(fuse).toBeGreaterThanOrEqual(FAIR.minTell * 3);
    expect(within(VEHICLE.explodeRadius / 1.9, REF.radiusLengths)).toBe(true);
    expect(within(VEHICLE.explodeEdge, REF.rimShare)).toBe(true);
    expect(within(VEHICLE.chainDelay, REF.chainFuse)).toBe(true);
    expect(within(VEHICLE.wreckLinger, REF.linger)).toBe(true);
    // The order a renderer relies on: burning (with the old "wreck" vehicle event), then the blast, then the wreck.
    const order = events.filter((e) => (e.t === "destruct" && e.id === v.id) || e.t === "explosion" || (e.t === "vehicle" && e.state === "wreck"))
      .map((e) => (e.t === "destruct" ? `destruct:${e.stage}` : e.t === "vehicle" ? "vehicle:wreck" : "explosion"));
    expect(order).toEqual(["vehicle:wreck", "destruct:burning", "explosion", "destruct:wreck"]);
  });

  it("the wreck stays: same entity, burnt, solid, pushable, not enterable, not damaged again", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1, { dir: 0.4 })!;
    g.step(NO_INPUT);
    blowUp(g, v);
    expect(v.gone).toBe(false);
    expect(v.alive).toBe(true);
    expect(wrecked(v)).toBe(true);
    expect(v.flags & Flag.Wrecked).toBeTruthy();
    expect(v.flags & Flag.Wrecking).toBeFalsy();
    expect(damageStage(v)).toBe("wreck");
    expect(v.anim).toBe("dead");
    expect(v.dir).toBeCloseTo(0.4, 5);
    expect(v.telegraphs).toHaveLength(0);
    // Not a ride and not a target.
    g.player.x = v.x;
    g.player.y = v.y - 1.6;
    hold(g, 0.1, 0, 0);
    expect(enterable(g)).toBeNull();
    expect(damageVehicle(g, v, 50, 0, "shot")).toBe(false);
    // Solid and pushable: a car driven into it is stopped short and the wreck moves.
    g.player.x = 40;
    g.player.y = ROAD_Y + 1;
    const car = rideAt(g, "sedan", 48, ROAD_Y + 1, 0);
    const x0 = v.x;
    g.drainEvents();
    let hit = false;
    hold(g, 2.5, 1, 0, 0, () => {
      for (const e of g.drainEvents()) if (e.t === "crash" && e.id === car.id && e.other === v.id) hit = true;
    });
    expect(hit, "the car crashed into the wreck").toBe(true);
    expect(v.x).toBeGreaterThan(x0 + 0.3);
    expect(wrecked(v)).toBe(true);
  });

  it("the blast hurts most at the centre, less at the rim and not beyond it", () => {
    expect(blastShare(0, VEHICLE.explodeRadius)).toBe(1);
    expect(blastShare(VEHICLE.explodeRadius, VEHICLE.explodeRadius)).toBeCloseTo(VEHICLE.explodeEdge, 5);
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1)!;
    const nearPed = spawnPed(g, g.spec.peds![0]!.id, 60, ROAD_Y + 2.2)!;
    const rimPed = spawnPed(g, g.spec.peds![0]!.id, 60 + VEHICLE.explodeRadius - 0.1, ROAD_Y + 1)!;
    const farPed = spawnPed(g, g.spec.peds![0]!.id, 60 + VEHICLE.explodeRadius + 2.5, ROAD_Y + 1)!;
    for (const p of [nearPed, rimPed, farPed]) (p.hp = p.maxHp = 1000), (p.ai.pin = 1);
    g.player.x = 60 - VEHICLE.explodeRadius + 0.2;
    g.player.y = ROAD_Y + 1;
    g.step(NO_INPUT);
    // Hold everyone where they are until the blast.
    const pos = [nearPed, rimPed, farPed].map((p) => ({ p, x: p.x, y: p.y }));
    const px = g.player.x;
    g.drainEvents();
    damageVehicle(g, v, 99999, 0, "shot");
    for (let i = 0; i < 600 && !wrecked(v); i++) {
      for (const q of pos) (q.p.x = q.x), (q.p.y = q.y), (q.p.vx = q.p.vy = 0);
      g.player.x = px;
      g.step(NO_INPUT);
    }
    const lost = (p: Entity) => 1000 - p.hp;
    expect(lost(nearPed)).toBeGreaterThan(lost(rimPed));
    expect(lost(rimPed)).toBeGreaterThan(0);
    expect(lost(farPed)).toBe(0);
    // The player at the rim loses less than the full share, and is never killed from full health.
    const share = (g.player.maxHp - g.player.hp) / g.player.maxHp;
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(VEHICLE.explodeDamagePct / 100);
  });

  it("a blast throws the vehicles around it outward and sets a weak one burning with the shorter fuse (a chain reaction)", () => {
    const g = vehicleGame(cityVehicleSpec());
    const a = spawnVehicle(g, "sedan", 60, ROAD_Y + 1)!;
    const weak = spawnVehicle(g, "hatchback", 60 + 2.6, ROAD_Y + 1, { hp: 10 })!;
    const strong = spawnVehicle(g, "courier_van", 60 - 3.2, ROAD_Y + 1)!;
    g.player.x = 60;
    g.player.y = ROAD_Y - 8;
    g.step(NO_INPUT);
    const sx = strong.x;
    const hp = strong.hp;
    const { events } = blowUp(g, a);
    expect(wrecking(weak)).toBe(true);
    expect(wrecked(weak)).toBe(false);
    expect(strong.hp).toBeLessThan(hp);
    expect(strong.vx).toBeLessThan(0);
    expect(destructs(events, weak.id).some((e) => e.stage === "burning" && e.cause === "blast")).toBe(true);
    let second = -1;
    for (let i = 0; i < 300 && second < 0; i++) {
      g.step(NO_INPUT);
      const ex = g.drainEvents().find((e) => e.t === "explosion" && e.source === weak.id) as Extract<SimEvent, { t: "explosion" }> | undefined;
      if (ex) {
        second = (i + 1) / 60;
        expect(ex.chain).toBe(true);
      }
    }
    expect(second).toBeGreaterThan(VEHICLE.chainDelay - 0.05);
    expect(second).toBeLessThan(VEHICLE.wreckDelay - 0.5);
    expect(second).toBeGreaterThanOrEqual(FAIR.minTell);
    expect(strong.x).toBeLessThan(sx);
  });

  it("the driver who stays in is thrown out and hurt by the blast, never killed from full health; getting out in time costs nothing", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    const v = rideAt(g, "sedan", 60, ROAD_Y + 1);
    damageVehicle(g, v, 99999, 0, "crash");
    for (let i = 0; i < 600 && !wrecked(v); i++) g.step(NO_INPUT);
    expect(g.player.flags & Flag.Driving).toBeFalsy();
    expect(g.player.alive).toBe(true);
    expect(g.player.hp).toBeLessThan(g.player.maxHp);
    const g2 = vehicleGame(cityVehicleSpec(), { god: false });
    const v2 = rideAt(g2, "sedan", 60, ROAD_Y + 1);
    damageVehicle(g2, v2, 99999, 0, "crash");
    hold(g2, 0.3, 0, 0);
    expect(exitVehicle(g2)).toBe(true);
    hold(g2, VEHICLE.wreckDelay - 0.6, 0, -1);
    for (let i = 0; i < 120; i++) g2.step(NO_INPUT);
    expect(wrecked(v2)).toBe(true);
    expect(g2.player.hp).toBe(g2.player.maxHp);
  });

  it("a mount never smokes, burns, explodes or leaves a wreck: at 0 it throws its rider unhurt and runs off", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    const horse = rideAt(g, "test_horse", 60, ROAD_Y + 1);
    g.drainEvents();
    damageVehicle(g, horse, horse.maxHp * 0.8, 0, "shot");
    expect(destructs(g.drainEvents(), horse.id)).toHaveLength(0);
    hold(g, 3, 1, 0);
    expect(forwardSpeed(horse)).toBeGreaterThan(statsOf(g, horse).top * 0.95);
    damageVehicle(g, horse, 99999, 0, "shot");
    const ev: SimEvent[] = [...g.drainEvents()];
    for (let i = 0; i < 60 * 6; i++) {
      g.step(NO_INPUT);
      ev.push(...g.drainEvents());
    }
    expect(horse.gone).toBe(true);
    expect(g.player.flags & Flag.Driving).toBeFalsy();
    expect(g.player.hp).toBe(g.player.maxHp);
    expect(ev.some((e) => e.t === "explosion")).toBe(false);
    expect(ev.some((e) => e.t === "vehicle" && e.state === "wreck")).toBe(false);
    expect(ev.some((e) => e.t === "hint" && /on fire/.test(e.text))).toBe(false);
    expect(destructs(ev, horse.id).map((e) => e.stage)).toEqual(["gone"]);
    expect(ev.some((e) => e.t === "toast" && /is hurt and runs off\.$/.test(e.text))).toBe(true);
    expect(vehicles(g).filter(wrecked)).toHaveLength(0);
  });

  it("the vehicle the player is in gets the long fuse even when a blast finishes it off", () => {
    const g = vehicleGame(cityVehicleSpec());
    const mine = rideAt(g, "sedan", 60, ROAD_Y + 1);
    mine.hp = 5;
    damageVehicle(g, mine, 50, 0, "blast");
    expect(wrecking(mine)).toBe(true);
    expect(mine.ai.wreckT).toBeCloseTo(VEHICLE.wreckDelay, 5);
    const other = spawnVehicle(g, "sedan", 80, ROAD_Y + 1, { hp: 5 })!;
    damageVehicle(g, other, 50, 0, "blast");
    expect(other.ai.wreckT).toBeCloseTo(VEHICLE.chainDelay, 5);
  });

  it("a wreck is cleared after it lingered and the player cannot see it, with a 'gone' event; in view it stays until the hard limit", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1)!;
    g.step(NO_INPUT);
    blowUp(g, v);
    g.player.x = 62;
    g.player.y = ROAD_Y + 2.5;
    hold(g, VEHICLE.wreckLinger + 2, 0, 0);
    expect(v.gone, "in view it stays").toBe(false);
    hold(g, VEHICLE.wreckLingerMax - VEHICLE.wreckLinger, 0, 0);
    expect(v.gone, "the hard limit").toBe(true);
    // Out of view: gone as soon as it lingered.
    const w = spawnVehicle(g, "sedan", 60, ROAD_Y + 1)!;
    g.step(NO_INPUT);
    blowUp(g, w);
    g.player.x = 60 + OPEN_FAIR.view.foot + 6;
    g.drainEvents();
    hold(g, VEHICLE.wreckLinger + 0.5, 0, 0);
    expect(w.gone).toBe(true);
    expect(destructs(g.drainEvents(), w.id).map((e) => e.stage)).toEqual(["gone"]);
  });

  it("never more than wreckCap wrecks at once", () => {
    const g = vehicleGame(cityVehicleSpec());
    for (let i = 0; i < VEHICLE.wreckCap + 4; i++) {
      const v = spawnVehicle(g, "scooter", 44 + i * 9, ROAD_Y + 1)!;
      g.step(NO_INPUT);
      damageVehicle(g, v, 99999, 0, "shot");
    }
    hold(g, VEHICLE.wreckDelay + 1, 0, 0);
    expect(vehicles(g).filter(wrecked).length).toBe(VEHICLE.wreckCap);
  });

  it("a save made with a wreck and a burning vehicle in it loads and plays on identically", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 60, ROAD_Y + 1)!;
    const b = spawnVehicle(g, "sedan", 80, ROAD_Y + 1)!;
    g.step(NO_INPUT);
    blowUp(g, v);
    damageVehicle(g, b, 99999, 0, "shot");
    hold(g, 0.5, 0, 0);
    const spec2 = cityVehicleSpec();
    const g2 = new Game({ spec: spec2, world: vehicleWorld(spec2, 1), seed: 1, autostart: true });
    g2.load(g.save());
    for (let i = 0; i < 240; i++) {
      g.step(NO_INPUT);
      g2.step(NO_INPUT);
    }
    const sig = (x: typeof g) => vehicles(x).map((e) => `${e.ref}:${e.x.toFixed(3)}:${e.y.toFixed(3)}:${e.flags}:${e.hp}`).sort().join("|");
    expect(sig(g2)).toBe(sig(g));
    expect(vehicles(g2).filter(wrecked).length).toBe(2);
  });
});
