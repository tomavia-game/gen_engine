/** Death and respawn, saving and loading, determinism, spawn fairness. */
import { describe, expect, it } from "vitest";
import { AMBIENT, ECONOMY, OPEN_FAIR, type SimEvent } from "@gen/spec";
import { Game } from "../../game";
import { playerDie } from "../../modes";
import { input, run, stateHash } from "../../testing";
import { core } from "./data";
import { ambientKind } from "./ambient";
import { inSafeZone, onScreen } from "./safety";
import { openTestWorld } from "./testworld";
import { OPEN_IDS, hash, inputs, live, openGame, openSpec, place } from "./test-helpers";

describe("death and respawn", () => {
  it("wakes at the nearest unlocked respawn point, pays the death cost, keeps items, and starts the grace", () => {
    const spec = openSpec("open_saltmarrow", true, (s) => (s.open!.deathCost = 2));
    const g = openGame(spec);
    const o = g.area.open!;
    g.inject({ items: { chits: 200, firebombs: 2 } });
    // Discover the clinic, then fall near it.
    const clinic = o.pois.find((p) => p.kind === "clinic")!;
    place(g, clinic.x + 3, clinic.y);
    run(g, 20);
    expect(core(g).found).toContain(clinic.id);
    place(g, clinic.x + 6, clinic.y + 2);
    run(g, 1);
    const ev: SimEvent[] = [];
    playerDie(g);
    ev.push(...run(g, 2));
    expect(g.state.mode).toBe("dead");
    expect(g.d.checkpoint).toMatchObject({ area: g.area.id, x: clinic.door!.x, y: clinic.door!.y });
    const lost = Math.floor((200 * ECONOMY.deathCost[2]!) / 100);
    expect(g.state.player.inventory.chits).toBe(200 - lost);
    expect(ev.some((e) => e.t === "money" && e.n === -lost)).toBe(true);
    g.step(input({ ui: { type: "respawn" } }));
    expect(g.state.mode).toBe("playing");
    expect(g.player.x).toBeCloseTo(clinic.door!.x, 3);
    expect(g.state.player.inventory.firebombs).toBe(2);
    expect(core(g).respawns).toBe(1);
    expect(core(g).respawnAt).toBeCloseTo(g.d.playTime, 1);
  });

  it("falls back to the home when nothing else is unlocked", () => {
    const g = openGame(openSpec("open_sundered_vale", true));
    const o = g.area.open!;
    const home = o.pois.find((p) => p.id === g.spec.open!.home)!;
    const far = o.districts[o.districts.length - 1]!;
    place(g, far.center.x, far.center.y);
    run(g, 2);
    playerDie(g);
    run(g, 2);
    g.step(input({ ui: { type: "respawn" } }));
    expect(Math.hypot(g.player.x - home.x, g.player.y - home.y)).toBeLessThan(1);
  });
});

describe("save and load", () => {
  for (const id of OPEN_IDS) {
    it(`${id}: save, load and continue equal an uninterrupted run`, () => {
      const spec = openSpec(id);
      const world = openTestWorld(spec, 3, { filler: 6 });
      const a = new Game({ spec, world, seed: 3, autostart: true });
      const next = inputs(11);
      for (let t = 0; t < 2400; t++) a.step(input(next(t)));
      a.drainEvents();
      const saved = a.save();
      const b = new Game({ spec, world, seed: 99, autostart: false });
      b.load(saved);
      // The guide's no-progress timer counts view syncs, and load() runs one; everything else matches exactly.
      const strip = (x: string) => JSON.stringify({ ...JSON.parse(x), nag: null });
      expect(strip(b.save())).toBe(strip(saved));
      for (let t = 2400; t < 4800; t++) {
        const f = input(next(t));
        a.step(f);
        b.step(f);
      }
      expect(hash(strip(b.save()))).toBe(hash(strip(a.save())));
      expect(stateHash(b)).toBe(stateHash(a));
      expect(b.state.open!.clock).toEqual(a.state.open!.clock);
    });
  }

  it("refuses a save from a newer open-world core", () => {
    const g = openGame(openSpec("open_saltmarrow", true));
    const data = JSON.parse(g.save());
    data.ow.core.v = 99;
    expect(() => g.load(JSON.stringify(data))).toThrow(/newer/);
  });

  it("emits a save point every OPEN.autosaveSeconds of play with a label", () => {
    const g = openGame(openSpec("open_saltmarrow"));
    const ev = run(g, 60 * 125);
    const saves = ev.filter((e): e is Extract<SimEvent, { t: "save" }> => e.t === "save");
    expect(saves.length).toBeGreaterThanOrEqual(1);
    expect(saves[0]!.label).toMatch(/^Day 1, .+, 0 of \d+ story missions$/);
  });
});

describe("determinism", () => {
  for (const id of OPEN_IDS) {
    it(`${id}: same spec, world, seed and inputs give the same state over 10,000 ticks`, () => {
      const spec = openSpec(id);
      const go = () => {
        const g = new Game({ spec, world: openTestWorld(spec, 5, { filler: 8 }), seed: 5, autostart: true });
        const next = inputs(7);
        for (let t = 0; t < 10_000; t++) g.step(input(next(t)));
        return g.save();
      };
      const a = go();
      expect(hash(go())).toBe(hash(a));
    });
  }
});

describe("ambient spawn fairness", () => {
  it("night enemies spawn off screen, away from the player and outside safe places, and never during respawn grace", () => {
    const g = openGame(openSpec("open_sundered_vale", true), { camps: 0 });
    g.inject({ hour: 21, godMode: true });
    const o = g.area.open!;
    const next = inputs(3);
    const seen = new Set<number>();
    let spawned = 0;
    const check = () => {
      for (const e of live(g)) {
        if (!ambientKind(e) || seen.has(e.id)) continue;
        seen.add(e.id);
        spawned++;
        const p = g.player;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        expect(d).toBeGreaterThanOrEqual(Math.max(OPEN_FAIR.minSpawnDistance, AMBIENT.ringMin) - 1);
        expect(onScreen(g, e.x, e.y)).toBe(false);
        expect(inSafeZone(g, e.x, e.y)).toBe(false);
      }
    };
    for (const d of o.districts) {
      place(g, d.center.x, d.center.y);
      for (let t = 0; t < 900; t++) {
        g.step(input(next(t)));
        check();
      }
      g.inject({ hour: 21 });
    }
    expect(spawned).toBeGreaterThan(0);
    // Respawn grace: nothing new for OPEN_FAIR.respawnGrace.
    for (const e of live(g)) if (ambientKind(e)) g.remove(e);
    g.inject({ godMode: false });
    playerDie(g);
    run(g, 2);
    g.step(input({ ui: { type: "respawn" } }));
    const before = new Set(live(g).map((e) => e.id));
    run(g, Math.floor(OPEN_FAIR.respawnGrace * 60) - 5);
    expect(live(g).filter((e) => ambientKind(e) && !before.has(e.id))).toHaveLength(0);
  });

  it("safe districts and the home circle never get ambient enemies", () => {
    const g = openGame(openSpec("open_sundered_vale", true), { camps: 0 });
    g.inject({ hour: 22, godMode: true });
    const home = g.area.open!.pois.find((p) => p.id === g.spec.open!.home)!;
    place(g, home.x, home.y);
    for (let t = 0; t < 3000; t++) {
      g.step(input({ moveX: 0, moveY: 0 }));
      for (const e of live(g)) if (ambientKind(e)) expect(inSafeZone(g, e.x, e.y)).toBe(false);
    }
  });
});
