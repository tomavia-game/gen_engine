import { describe, expect, it } from "vitest";
import { FAIR, Flag, NO_INPUT, OPEN_FAIR, VEHICLE, type SimEvent } from "@gen/spec";
import { Team } from "../../entity";
import { spawnEnemy } from "../../spawn";
import { spawnShot } from "../../combat/projectiles";
import {
  damageVehicle, exitVehicle, forwardSpeed, isDriving, pursue, spawnPed, spawnVehicle, statsOf, wrecking, joinTraffic,
} from "./index";
import { ROAD_Y, cityVehicleSpec, hold, rideAt, vehicleGame } from "./testkit";

const T = (g: { state: { tick: number } }) => g.state.tick / 60;

describe("crashes, wrecks and explosions", () => {
  it("a hard crash into a wall damages the vehicle by the speed over crashSpeed; a bump does not", () => {
    const g = vehicleGame(cityVehicleSpec());
    // Drive north up the street at x = 66 into a wall built across it.
    for (let x = 64; x < 68; x++) g.grid.set(x, 80, 1);
    const v = rideAt(g, "sedan", 66, ROAD_Y - 1, -Math.PI / 2);
    const hp0 = v.hp;
    g.drainEvents();
    hold(g, 3, 0, -1);
    const crash = g.drainEvents().find((e) => e.t === "crash") as Extract<SimEvent, { t: "crash" }> | undefined;
    expect(crash).toBeDefined();
    expect(crash!.speed).toBeGreaterThan(VEHICLE.crashSpeed);
    expect(hp0 - v.hp).toBeCloseTo(Math.max(1, Math.round(VEHICLE.crashDamage * (crash!.speed - VEHICLE.crashSpeed))), -1);
    // Creep into it again: no damage.
    const hp1 = v.hp;
    hold(g, 1, 0, 0);
    hold(g, 0.3, 0, -0.3);
    expect(v.hp).toBe(hp1);
  });

  it("a wrecked vehicle burns with a blast telegraph for wreckDelay, the player can get out, then it explodes", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    const v = rideAt(g, "hatchback", 60, ROAD_Y + 1);
    g.drainEvents();
    v.hp = 5;
    // Damage it with a shot from an enemy-less source: the explosion has to wait for the telegraph.
    damageVehicle(g, v, 10, 0);
    expect(wrecking(v)).toBe(true);
    expect(v.flags & Flag.Wrecking).toBeTruthy();
    expect(v.telegraphs[0]?.shape).toBe("circle");
    expect(VEHICLE.wreckDelay).toBeGreaterThan(FAIR.minTell * 3);
    const t0 = T(g);
    hold(g, 0.5, 0, 0);
    expect(exitVehicle(g)).toBe(true);
    // Walk well clear.
    hold(g, 1.5, 0, -1);
    let boom = -1;
    for (let i = 0; i < 300 && boom < 0; i++) {
      g.step(NO_INPUT);
      if (g.drainEvents().some((e) => e.t === "explosion")) boom = T(g);
    }
    expect(boom - t0).toBeGreaterThanOrEqual(VEHICLE.wreckDelay - 0.02);
    // The burnt wreck stays (parity/destruction.test.ts covers what it is).
    expect(v.gone).toBe(false);
    expect(v.flags & Flag.Wrecked).toBeTruthy();
    expect(g.player.hp).toBe(g.player.maxHp);
  });

  it("the player's shots damage vehicles and not the one they sit in", () => {
    const g = vehicleGame(cityVehicleSpec());
    const v = spawnVehicle(g, "sedan", 70, ROAD_Y + 1, { dir: 0 })!;
    g.player.x = 62;
    g.player.y = ROAD_Y - 3;
    const hp0 = v.hp;
    spawnShot(g, { owner: g.player.id, team: Team.Player, x: 66, y: ROAD_Y + 1, dir: 0, speed: 14, range: 10, dmg: 20, element: "none", kb: 1, variant: "t" });
    hold(g, 0.5, 0, 0);
    expect(v.hp).toBe(hp0 - 20);
  });
});

describe("ramming fairness", () => {
  it("a hostile pursuer hurts the player on foot only after a ram telegraph of at least ramTell, without speeding up during it", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    g.player.x = 100;
    g.player.y = ROAD_Y + 1;
    const v = spawnVehicle(g, "runner_car", 75, ROAD_Y + 1, { dir: 0, crew: ["enemy:syndicate_driver"] })!;
    pursue(v, g.player.id, true);
    let tellAt = -1;
    let tellSpeed = 0;
    let maxDuringTell = 0;
    const hurts: number[] = [];
    for (let i = 0; i < 60 * 12; i++) {
      // The player stands still: the worst case.
      g.step(NO_INPUT);
      for (const e of g.drainEvents()) {
        if (e.t === "tell" && e.id === v.id) (tellAt = T(g)), (tellSpeed = forwardSpeed(v)), (maxDuringTell = 0);
        if (e.t === "player_hurt") hurts.push(T(g));
      }
      if (tellAt >= 0 && v.telegraphs.length) maxDuringTell = Math.max(maxDuringTell, forwardSpeed(v));
      if (hurts.length) break;
    }
    expect(tellAt).toBeGreaterThan(0);
    expect(maxDuringTell).toBeLessThanOrEqual(tellSpeed + 0.05);
    expect(hurts.length).toBeGreaterThan(0);
    expect(hurts[0]! - tellAt).toBeGreaterThanOrEqual(Math.max(OPEN_FAIR.ramTell, FAIR.minTell) - 1 / 60);
  });

  it("traffic never hurts the player on foot: it stops in front of them and honks", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    // Past the crossing at x = 66 so it does not turn off before reaching the player.
    const v = spawnVehicle(g, "sedan", 70, ROAD_Y + 1, { dir: 0, crew: ["ped:office_worker"] })!;
    joinTraffic(g, v);
    g.player.x = 85;
    g.player.y = ROAD_Y + 1;
    const ev: SimEvent[] = [];
    hold(g, 6, 0, 0, 0, () => ev.push(...g.drainEvents()));
    expect(ev.some((e) => e.t === "player_hurt")).toBe(false);
    expect(ev.some((e) => e.t === "vehicle" && e.state === "horn" && e.id === v.id)).toBe(true);
    expect(v.x).toBeLessThan(85 - 1);
    expect(Math.abs(forwardSpeed(v))).toBeLessThan(0.5);
  });

  it("the player's car hurts an enemy it hits at speed; a mount only shoves", () => {
    for (const [ref, hurt] of [["sedan", true], ["test_horse", false]] as const) {
      const g = vehicleGame(cityVehicleSpec());
      const en = spawnEnemy(g, "nightjar_thug", 80, ROAD_Y + 1, false)!;
      en.ai.speed = 0;
      const hp0 = en.hp;
      rideAt(g, ref, 50, ROAD_Y + 1, 0);
      hold(g, 3, 1, 0);
      expect(en.hp < hp0, ref).toBe(hurt);
    }
  });

  it("in a world without fighting the player's car at speed shoves a law walker and kills nobody; the law sends no one on foot at a driver (#251)", () => {
    // The game states "no fighting" by having no weapon but one of kind none.
    const peace = (s: Parameters<NonNullable<Parameters<typeof cityVehicleSpec>[0]>>[0]) => {
      s.weapons = [{ ...s.weapons[0]!, id: "no_weapon", name: "No Weapon", kind: "none" }];
      s.player.primary = "no_weapon";
      s.player.secondary = "";
      s.player.special = "";
      for (const it of s.items) if (it.kind === "weapon") it.ref = "no_weapon";
      for (const e of s.enemies) if ((e as { weapon?: string }).weapon) (e as { weapon?: string }).weapon = "";
    };
    for (const peaceful of [true, false]) {
      const g = vehicleGame(cityVehicleSpec(peaceful ? peace : undefined));
      const law = g.spec.factions!.find((f) => f.kind === "law")!;
      const en = spawnEnemy(g, law.members[0]!, 80, ROAD_Y + 1, false)!;
      en.ai.speed = 0;
      const hp0 = en.hp;
      const x0 = en.x;
      rideAt(g, "sedan", 50, ROAD_Y + 1, 0);
      g.drainEvents();
      hold(g, 3, 1, 0);
      const ev = g.drainEvents();
      expect(en.hp < hp0, `peaceful ${peaceful}`).toBe(!peaceful);
      expect(ev.some((e) => e.t === "hit" && e.target === en.id), `peaceful ${peaceful}`).toBe(!peaceful);
      if (peaceful) {
        expect(en.alive).toBe(true);
        expect(en.x).toBeGreaterThan(x0); // shoved along, not driven through
        // Wanted while driving: cars may come, nobody on foot does.
        g.inject({ wanted: 3 });
        for (let i = 0; i < 20; i++) hold(g, 1, 1, 0);
        const foot = (g.state.entities as unknown as { kind: string; ai: Record<string, unknown>; alive: boolean }[]).filter((e) => e.kind === "enemy" && e.alive && e.ai.owPur && e.ai.fromVehicle === undefined);
        expect(foot).toEqual([]);
      }
    }
  });

  it("pedestrians dodge a car coming at them", () => {
    const g = vehicleGame(cityVehicleSpec());
    const ped = spawnPed(g, "office_worker", 85, ROAD_Y + 1)!;
    ped.ai.st = "wander";
    ped.ai.wt = 99;
    ped.ai.wx = ped.ai.wy = 0;
    rideAt(g, "hatchback", 60, ROAD_Y + 1, 0);
    hold(g, 4.5, 0.6, 0);
    expect(ped.hp).toBe(ped.maxHp);
    expect(Math.abs(ped.y - (ROAD_Y + 1))).toBeGreaterThan(0.5);
  });

  it("a bike rider is thrown off in a hard crash", () => {
    const g = vehicleGame(cityVehicleSpec(), { god: false });
    for (let x = 64; x < 68; x++) g.grid.set(x, 84, 1);
    const v = rideAt(g, "scooter", 66, ROAD_Y - 1, -Math.PI / 2);
    // Scooters top out below throwSpeed: make this one fast for the test.
    statsOf(g, v);
    hold(g, 0.1, 0, 0);
    v.vy = -(VEHICLE.throwSpeed + 3);
    v.dir = -Math.PI / 2;
    hold(g, 1.5, 0, -1);
    expect(isDriving(g)).toBe(false);
    expect(g.player.hp).toBeLessThan(g.player.maxHp);
  });
});
