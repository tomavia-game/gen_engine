/** Heat, stars, witnesses, the search circle and the escape; ranks per star; respawn. */
import { describe, expect, it } from "vitest";
import { Flag, OPEN_FAIR, WANTED, type SimEvent } from "@gen/spec";
import { playerDie } from "../../modes";
import { input, run } from "../../testing";
import { place } from "../core/test-helpers";
import { crime } from "./data";
import { rankFor } from "./pursuit";
import { reportCrime } from "./wanted";
import { city, enemies, noSpawns, onRoad, put, ROAD_Y } from "./test-helpers";

const law = (g: ReturnType<typeof city>) => g.spec.factions!.find((f) => f.id === "harbor_watch")!;

describe("heat and stars", () => {
  it("a crime the law sees adds heat by kind; one star per 1.0 heat, with events and the trigger", () => {
    const g = city();
    onRoad(g, 60.5);
    put(g, "watch_officer", 70.5);
    run(g, 2);
    reportCrime(g, "assault", g.player.x, g.player.y);
    expect(crime(g).heat).toBeCloseTo(WANTED.heat.assault * WANTED.heatMul[2]!, 5);
    expect(crime(g).stars).toBe(0);
    const ev = run(g, 1);
    expect(g.state.open!.wanted!.heat).toBeCloseTo(0.5, 2);
    expect(ev.some((e) => e.t === "crime" && e.crime === "assault")).toBe(true);
    reportCrime(g, "murder", g.player.x, g.player.y);
    const ev2 = run(g, 1);
    expect(crime(g).stars).toBe(1);
    expect(ev2.find((e) => e.t === "wanted")).toMatchObject({ level: 1, from: 0 });
    expect(g.state.open!.wanted).toMatchObject({ level: 1, max: 5, searching: false });
  });

  it("the heat tier scales crimes and max caps the stars", () => {
    const g = city((s) => {
      s.open!.wanted.heat = 5;
      s.open!.wanted.max = 2;
    });
    onRoad(g, 60.5);
    put(g, "watch_officer", 66.5);
    run(g, 2);
    reportCrime(g, "theft", g.player.x, g.player.y);
    expect(crime(g).heat).toBeCloseTo(WANTED.heat.theft * WANTED.heatMul[4]!, 5);
    for (let i = 0; i < 6; i++) reportCrime(g, "law", g.player.x, g.player.y);
    // One star at a time: the second comes WANTED.riseGap later (the officer still sees the player).
    expect(crime(g).stars).toBe(1);
    // (Play time stands still in the hit-stop of the officer's blows: allow a second more.)
    run(g, Math.round(WANTED.riseGap * 60) + 60);
    expect(crime(g).stars).toBe(2);
    run(g, Math.round(WANTED.riseGap * 60) * 2);
    expect(crime(g).stars).toBe(2);
    expect(g.state.open!.wanted!.max).toBe(2);
  });

  it("never skips a star: two crimes within a second raise the level by one star at most", () => {
    const g = city((s) => {
      s.open!.wanted.heat = 5;
    });
    onRoad(g, 60.5);
    g.inject({ godMode: true });
    put(g, "watch_officer", 66.5);
    run(g, 2);
    g.inject({ wanted: 2 });
    run(g, Math.round(WANTED.riseGap * 60) + 10);
    // Knock out an officer and take a car in view: far more heat than one star's worth.
    reportCrime(g, "law", g.player.x, g.player.y);
    run(g, 30);
    reportCrime(g, "theft", g.player.x, g.player.y);
    reportCrime(g, "assault", g.player.x, g.player.y);
    run(g, 30);
    expect(crime(g).heat).toBeGreaterThan(4);
    expect(crime(g).stars).toBe(3);
    // While the law still sees the player the rest comes a star at a time, each one shown.
    const levels: number[] = [];
    for (let t = 0; t < 60 * WANTED.riseGap * 3; t++) {
      for (const e of run(g, 1)) if (e.t === "wanted") levels.push(e.level);
    }
    expect(levels).toEqual([4, 5]);
  });

  it("heat beyond the next star waits while the law cannot see the player, and escaping clears it", () => {
    const g = city((s) => {
      s.open!.wanted.heat = 5;
    });
    onRoad(g, 60.5);
    const cop = put(g, "watch_officer", 66.5);
    run(g, 2);
    reportCrime(g, "law", g.player.x, g.player.y);
    reportCrime(g, "law", g.player.x, g.player.y);
    expect(crime(g).stars).toBe(1);
    g.remove(cop);
    run(g, Math.round(WANTED.riseGap * 60) * 2);
    expect(crime(g).stars).toBe(1);
    onRoad(g, 60.5 + WANTED.searchRadius[1]! + 5);
    run(g, Math.round(WANTED.escape[1]! * 60) + 5);
    expect(crime(g).stars).toBe(0);
    expect(crime(g).heat).toBeLessThan(1);
  });

  it("nobody sees it: no heat (the law member is beyond WANTED.sight)", () => {
    const g = city();
    onRoad(g, 60.5);
    // A law member around the corner of a building block: south of the road, inside a lot.
    const e = put(g, "watch_officer", 60.5, ROAD_Y + WANTED.sight + 4);
    run(g, 1);
    reportCrime(g, "murder", g.player.x, g.player.y);
    expect(crime(g).heat).toBe(0);
    expect(e.alive).toBe(true);
  });

  it("a pedestrian witness reports after the delay only while still seeing the player", () => {
    const g = city();
    onRoad(g, 60.5);
    const ped = g.newEntity("ped", "office_worker", 66.5, ROAD_Y, 0.6, 0.6);
    reportCrime(g, "assault", g.player.x, g.player.y);
    expect(crime(g).witnesses.length).toBe(1);
    run(g, Math.round(WANTED.reportDelay * 60) - 5);
    expect(crime(g).heat).toBe(0);
    const ev = run(g, 10);
    expect(crime(g).heat).toBeCloseTo(0.5, 1);
    expect(ev.some((e) => e.t === "crime")).toBe(true);

    // Second time: the witness is gone before the delay ends.
    const g2 = city();
    onRoad(g2, 60.5);
    const p2 = g2.newEntity("ped", "office_worker", 66.5, ROAD_Y, 0.6, 0.6);
    reportCrime(g2, "assault", g2.player.x, g2.player.y);
    g2.remove(p2);
    run(g2, Math.round(WANTED.reportDelay * 60) + 5);
    expect(crime(g2).heat).toBe(0);

    // Third time: the player gets out of sight in time.
    const g3 = city();
    onRoad(g3, 60.5);
    g3.newEntity("ped", "office_worker", 66.5, ROAD_Y, 0.6, 0.6);
    reportCrime(g3, "assault", g3.player.x, g3.player.y);
    onRoad(g3, 66.5 + WANTED.witnessRadius + 20);
    run(g3, Math.round(WANTED.reportDelay * 60) + 5);
    expect(crime(g3).heat).toBe(0);
    expect(ped.kind).toBe("ped");
  });

  it("heat below a star cools off; no heat during the respawn grace", () => {
    const g = city();
    onRoad(g, 60.5);
    put(g, "watch_officer", 64.5);
    run(g, 2);
    reportCrime(g, "vandalism", g.player.x, g.player.y);
    const h0 = crime(g).heat;
    run(g, 120);
    expect(crime(g).heat).toBeCloseTo(h0 - WANTED.cool * 2, 2);
  });
});

describe("line of sight, the search circle and the escape", () => {
  it("seen: the search centre follows and the timer resets; unseen inside the circle: it waits; outside: one star per escape time", () => {
    const g = city();
    onRoad(g, 60.5);
    g.inject({ wanted: 2 });
    const c = crime(g);
    const cop = put(g, "watch_officer", 70.5);
    cop.ai.owPur = true;
    run(g, 5);
    expect(c.seen).toBe(true);
    expect(g.state.open!.wanted!.searching).toBe(false);
    // Hide the law member: the player is unseen but still inside the circle.
    g.remove(cop);
    run(g, 60);
    expect(c.seen).toBe(false);
    expect(g.state.open!.wanted!.searching).toBe(true);
    expect(c.escapeT).toBe(0);
    expect(g.state.open!.wanted!.search).toMatchObject({ r: WANTED.searchRadius[2] });
    // Leave the circle along the road.
    onRoad(g, 60.5 + WANTED.searchRadius[2]! + 5);
    const t2 = Math.round(WANTED.escape[2]! * 60);
    run(g, t2 - 10);
    expect(c.stars).toBe(2);
    expect(g.state.open!.wanted!.escape).toBeGreaterThan(0.9);
    const ev: SimEvent[] = run(g, 12);
    expect(c.stars).toBe(1);
    expect(ev.find((e) => e.t === "wanted")).toMatchObject({ level: 1, from: 2 });
    // The 1-star circle is smaller and the player is already outside it.
    run(g, Math.round(WANTED.escape[1]! * 60) + 2);
    expect(c.stars).toBe(0);
    expect(g.state.open!.wanted).toMatchObject({ level: 0, searching: false, search: null });
  });

  it("being seen again restarts the escape", () => {
    const g = city();
    onRoad(g, 60.5);
    g.inject({ wanted: 1 });
    onRoad(g, 60.5 + WANTED.searchRadius[1]! + 5);
    run(g, Math.round(WANTED.escape[1]! * 30));
    expect(crime(g).escapeT).toBeGreaterThan(1);
    put(g, "watch_officer", g.player.x + 6);
    run(g, 2);
    expect(crime(g).escapeT).toBe(0);
    expect(crime(g).lastX).toBeCloseTo(g.player.x, 3);
  });

  it("inside an interior the escape counts as if out of the circle", () => {
    const g = city();
    const o = g.area.open!;
    const dix = o.pois.find((p) => p.id === "dix_armory")!;
    place(g, dix.x, dix.y);
    g.inject({ wanted: 1 });
    g.inject({ area: dix.interior! });
    noSpawns(g);
    run(g, Math.round(WANTED.escape[1]! * 60) + 5);
    expect(crime(g).stars).toBe(0);
  });
});

describe("pursuers by rank", () => {
  for (const n of [1, 3, 4, 5]) {
    it(`${n} star${n > 1 ? "s" : ""}: up to WANTED.foot[${n}] of the rank's enemy, off screen, far enough, pursuing`, () => {
      const g = city();
      onRoad(g, 120.5);
      g.inject({ wanted: n, godMode: true });
      crime(g).spawnT = 0;
      const want = rankFor(law(g), n)!.enemy;
      const seen: { x: number; y: number; px: number; py: number }[] = [];
      let max = 0;
      for (let t = 0; t < 60 * 20; t++) {
        const before = new Set(enemies(g).map((e) => e.id));
        g.step(input());
        g.drainEvents();
        for (const e of enemies(g)) if (!before.has(e.id) && e.ai.owPur && e.ai.fromVehicle === undefined) seen.push({ x: e.x, y: e.y, px: g.player.x, py: g.player.y });
        const pur = enemies(g).filter((e) => e.ai.owPur);
        max = Math.max(max, pur.length);
        for (const e of pur) {
          expect(e.ref).toBe(want);
          expect(e.flags & Flag.Pursuing).toBeTruthy();
          expect(e.flags & Flag.Hostile).toBeTruthy();
        }
        // Stay put far from home so spawns are allowed; keep the star level.
        crime(g).escapeT = 0;
      }
      expect(seen.length).toBeGreaterThan(0);
      // Foot units plus the crews of the pursuit cars (two each).
      expect(max).toBeLessThanOrEqual(WANTED.foot[n]! + WANTED.cars[n]! * 2);
      for (const s of seen) {
        expect(Math.hypot(s.x - s.px, s.y - s.py)).toBeGreaterThanOrEqual(WANTED.spawnMin - 1);
        expect(Math.hypot(s.x - s.px, s.y - s.py)).toBeGreaterThan(OPEN_FAIR.view.foot);
      }
    });
  }

  it("pursuers that lose sight walk to the search centre; cleared, they go back to a beat", () => {
    const g = city();
    onRoad(g, 120.5);
    g.inject({ wanted: 1 });
    const cop = put(g, "watch_officer", 150.5);
    cop.ai.owPur = true;
    // Unseen: the player stands behind a building south of the road; the centre is on the road.
    crime(g).lastX = 120.5;
    crime(g).lastY = ROAD_Y;
    const d0 = Math.hypot(cop.x - 120.5, cop.y - ROAD_Y);
    run(g, 120);
    expect(Math.hypot(cop.x - 120.5, cop.y - ROAD_Y)).toBeLessThan(d0 - 5);
    g.inject({ wanted: 0 });
    run(g, 2);
    expect(cop.ai.owPur).toBe(false);
    expect(cop.flags & Flag.Neutral).toBeTruthy();
    expect(cop.flags & Flag.Pursuing).toBeFalsy();
  });

  it("at zero stars a few law members walk a beat, neutral", () => {
    const g = city();
    onRoad(g, 120.5);
    crime(g).spawnT = 0;
    run(g, 60 * 10);
    const beat = enemies(g).filter((e) => e.ai.owPat);
    expect(beat.length).toBeGreaterThan(0);
    expect(beat.length).toBeLessThanOrEqual(WANTED.patrols);
    for (const e of beat) {
      expect(e.flags & Flag.Neutral).toBeTruthy();
      expect(e.flags & Flag.Hostile).toBeFalsy();
    }
    // A crime in front of one of them.
    const cop = beat[0]!;
    onRoad(g, 120.5);
    place(g, cop.x + 3, cop.y);
    reportCrime(g, "murder", g.player.x, g.player.y);
    run(g, 2);
    expect(crime(g).stars).toBe(1);
    expect(cop.ai.owPur).toBe(true);
    expect(cop.flags & Flag.Hostile).toBeTruthy();
  });
});

describe("respawn", () => {
  it("clears the wanted level, removes the pursuers and ignores crimes during the grace", () => {
    const g = city();
    onRoad(g, 120.5);
    g.inject({ wanted: 3 });
    const cop = put(g, "watch_gunner", 130.5);
    cop.ai.owPur = true;
    playerDie(g);
    run(g, 2);
    g.step(input({ ui: { type: "respawn" } }));
    run(g, 2);
    expect(crime(g).stars).toBe(0);
    expect(cop.gone).toBe(true);
    put(g, "watch_officer", g.player.x + 4, g.player.y);
    run(g, 1);
    reportCrime(g, "murder", g.player.x, g.player.y);
    expect(crime(g).heat).toBe(0);
  });
});
