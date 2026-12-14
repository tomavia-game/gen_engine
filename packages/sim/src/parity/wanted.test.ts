/**
 * Parity: the wanted level and police pursuit in open worlds, against the reference behaviours of
 * shipped games (docs/feedback/research/mechanics-reference.md, section 4). One `it` per behaviour,
 * driven on the city reference game; tables are checked whole.
 *
 * Where the engine is deliberately kinder than the reference (a faster escape at low stars, no jump
 * to three stars for hitting an officer, no car at one star), the assertion is "never harsher than
 * the reference" and the reason is in the comment: this round may not make a fight harder.
 */
import { describe, expect, it } from "vitest";
import { Button, OPEN_FAIR, PROPERTY, WANTED, type SimEvent } from "@gen/spec";
import { hurtPlayer } from "../combat/damage";
import { input, run, tap } from "../testing";
import { live, place } from "../open/core/test-helpers";
import { crime } from "../open/crime/data";
import { garagePrice } from "../open/crime/economy";
import { rankFor } from "../open/crime/pursuit";
import { reportCrime, setStars, stars } from "../open/crime/wanted";
import { city, enemies, onRoad, put } from "../open/crime/test-helpers";
import { cityGame, door } from "../open/city/test-helpers";
import { city as cityData } from "../open/city/data";
import { bustable } from "../open/city/busted";
import { enterVehicle, spawnVehicle } from "../open/vehicles";

/** Reference thresholds (research note 4.1 and 4.2; [C] community-timed, [D] developer). */
export const WANTED_REF = {
  /**
   * 4.1 table / 4.2 #6 [C, S24]: seconds out of sight to lose the whole level from n stars
   * (index 1..5). Ours drops one star per WANTED.escape[stars]; the sum must never exceed these
   * (a faster escape is kinder, and this round may not make the chase harder).
   */
  clearSeconds: [0, 30, 45, 60, 75, 90],
  /** And it is never a formality: at least this long per star out of sight. */
  minSecondsPerStar: 5,
  /** 4.2 #8 [C]: new units appear past the camera's view (tiles from the player on foot). */
  spawnBeyond: OPEN_FAIR.view.foot + OPEN_FAIR.hostileEdge.foot,
  /** 4.2 #9-10 [D S26]: an arrest costs less than a fall would. */
  bustCostShareMax: 1,
};

const hitOpts = (source = 0) => ({ source, element: "physical", kb: 0, dirX: 0, dirY: 0, kind: "melee" as const });

describe("heat", () => {
  it("a crime nobody sees adds no heat; the same crime in front of an officer does", () => {
    const g = city();
    onRoad(g, 60.5);
    run(g, 2);
    reportCrime(g, "murder", g.player.x, g.player.y);
    run(g, 60 * 4);
    expect(crime(g).heat).toBe(0);
    put(g, "watch_officer", 66.5);
    run(g, 2);
    reportCrime(g, "murder", g.player.x, g.player.y);
    run(g, 1);
    expect(crime(g).heat).toBeGreaterThan(0);
  });

  // 4.2 #3 [C]: shipped games jump straight to three stars for attacking an officer. The engine raises
  // the level one star per crime and per WANTED.riseGap (wanted.ts riseOne), on purpose: every star's
  // rank is seen before the next, and a sudden three stars would make the chase harder.
  it.todo("attacking an officer raises the level to at least three stars at once (kept one star at a time, see wanted.ts riseOne)");
});

describe("who answers", () => {
  it("every star adds responders: the cap of law units on foot and in cars grows with each star", () => {
    let prev = 0;
    for (let s = 1; s <= 5; s++) {
      const cap = WANTED.foot[s]! + WANTED.cars[s]! * 2;
      expect(cap, `${s} stars`).toBeGreaterThan(prev);
      prev = cap;
      expect(WANTED.cars[s]!).toBeGreaterThanOrEqual(WANTED.cars[s - 1]!);
      expect(WANTED.foot[s]!).toBeGreaterThanOrEqual(WANTED.foot[s - 1]!);
    }
    expect(WANTED.cars.slice(2).some((n) => n > 0)).toBe(true);
    // The city game's ranks escalate with the stars too.
    const g = city();
    const law = g.spec.factions!.find((f) => f.kind === "law")!;
    const ranks = [1, 2, 3, 4, 5].map((s) => rankFor(law, s)!.stars);
    for (let i = 1; i < ranks.length; i++) expect(ranks[i]!).toBeGreaterThanOrEqual(ranks[i - 1]!);
    expect(new Set(ranks).size).toBeGreaterThan(1);
  });

  // 4.2 #4 and #8 [C]: helicopters and roadblocks ahead on the player's road from three stars. The
  // engine escalates by rank (a heavier unit per star), foot cap and car cap only; roadblocks are a
  // new tactic for the stream lead to schedule, not a number to tune.
  it.todo("from three stars roadblocks are placed ahead on the player's road (no roadblock tactic exists)");

  it("new pursuers appear past every camera's view, never on screen", () => {
    const g = city();
    onRoad(g, 120.5);
    g.inject({ wanted: 3, godMode: true });
    crime(g).spawnT = 0;
    const seen: number[] = [];
    for (let t = 0; t < 60 * 15; t++) {
      const before = new Set(enemies(g).map((e) => e.id));
      g.step(input());
      g.drainEvents();
      for (const e of enemies(g)) if (!before.has(e.id) && e.ai.owPur && e.ai.fromVehicle === undefined) seen.push(Math.hypot(e.x - g.player.x, e.y - g.player.y));
      crime(g).escapeT = 0;
    }
    expect(seen.length).toBeGreaterThan(0);
    for (const d of seen) expect(d).toBeGreaterThan(WANTED_REF.spawnBeyond);
  });
});

describe("losing them", () => {
  it("breaking line of sight starts the search (the stars flash: searching, the escape fills); being seen again resets it", () => {
    const g = city();
    onRoad(g, 60.5);
    g.inject({ wanted: 1 });
    const cop = put(g, "watch_officer", 66.5);
    cop.ai.owPur = true;
    run(g, 5);
    expect(g.state.open!.wanted!.searching).toBe(false);
    g.remove(cop);
    onRoad(g, 60.5 + WANTED.searchRadius[1]! + 5);
    run(g, Math.round(WANTED.escape[1]! * 30));
    const w = g.state.open!.wanted!;
    expect(w.searching).toBe(true);
    expect(w.escape).toBeGreaterThan(0.3);
    put(g, "watch_officer", g.player.x + 6);
    run(g, 2);
    expect(g.state.open!.wanted!.searching).toBe(false);
    expect(g.state.open!.wanted!.escape).toBe(0);
  });

  it("out of sight inside the search area the level holds; it only cools once the player has left it", () => {
    const g = city();
    onRoad(g, 60.5);
    g.inject({ wanted: 1 });
    run(g, Math.round(WANTED.escape[1]! * 60) * 2);
    expect(stars(g)).toBe(1);
  });

  it("the whole level clears out of sight no slower than the reference times, and no faster than 5 s a star", () => {
    for (let n = 1; n <= 5; n++) {
      let total = 0;
      for (let s = n; s >= 1; s--) {
        expect(WANTED.escape[s]!, `${s} stars`).toBeGreaterThanOrEqual(WANTED_REF.minSecondsPerStar);
        total += WANTED.escape[s]!;
      }
      expect(total, `from ${n} stars`).toBeLessThanOrEqual(WANTED_REF.clearSeconds[n]!);
    }
    // Driven: two stars, out of sight and outside the circle, clear in escape[2] + escape[1].
    const g = city();
    onRoad(g, 60.5);
    g.inject({ wanted: 2 });
    onRoad(g, 60.5 + WANTED.searchRadius[2]! + 5);
    let t = 0;
    while (stars(g) > 0 && t < 60 * 120) {
      run(g, 1);
      t++;
    }
    expect(t / 60).toBeCloseTo(WANTED.escape[2]! + WANTED.escape[1]!, 0);
  });

  // 4.2 #7 [C]: switching vehicles while unseen moves the search to the old car. The engine's search
  // follows the player's last seen position, so a switch unseen changes nothing either way.
  it.todo("changing vehicles while unseen leaves the search on the old car (the search follows the last seen position)");

  it("a paid way out: the garage clears the level for its price", () => {
    const g = city();
    const gar = live(g).find((e) => e.kind === "object" && e.variant === "garage")!;
    place(g, gar.x, gar.y + 1);
    g.inject({ wanted: 2, items: { chits: garagePrice() + 5 } });
    run(g, 20);
    const ev = tap(g, Button.Interact);
    expect(stars(g)).toBe(0);
    expect(ev.find((e) => e.t === "wanted")).toMatchObject({ level: 0, from: 2 });
  });
});

describe("busted", () => {
  function wanted(n: number) {
    const g = cityGame();
    place(g, door(g, "rooks_garage").x, door(g, "rooks_garage").y + 3);
    run(g, 2);
    setStars(g, n);
    return g;
  }

  it("at one star the law walks up to arrest a player on foot and never shoots first", () => {
    const g = wanted(1);
    crime(g).spawnT = 1e9;
    const cop = put(g, "watch_gunner", g.player.x + 8, g.player.y);
    cop.ai.owPur = true;
    let ev: SimEvent[] = [];
    let tells = 0;
    for (let i = 0; i < 60 * 12 && !ev.some((e) => e.t === "busted"); i++) {
      ev = ev.concat(run(g, 1));
      if (cop.telegraphs.length) tells++;
    }
    expect(ev.some((e) => e.t === "busted")).toBe(true);
    expect(tells).toBe(0);
  });

  it("a fall to the law at low stars is an arrest that costs less than a fall and clears the level", () => {
    expect(PROPERTY.bustedShare).toBeLessThan(WANTED_REF.bustCostShareMax);
    for (let n = 1; n <= PROPERTY.bustMaxStars; n++) {
      const g = wanted(n);
      const cop = put(g, "watch_officer", g.player.x + 1, g.player.y);
      g.player.hp = 1;
      hurtPlayer(g, 50, hitOpts(cop.id));
      expect(g.player.alive).toBe(true);
      const ev = run(g, 2);
      expect(ev.some((e) => e.t === "busted")).toBe(true);
      expect(ev.some((e) => e.t === "death" && e.kind === "player")).toBe(false);
      expect(stars(g)).toBe(0);
    }
  });

  it("never while driving", () => {
    const g = wanted(1);
    const v = spawnVehicle(g, "sedan", g.player.x + 1.5, g.player.y)!;
    expect(enterVehicle(g, v, true)).toBe(true);
    run(g, 2);
    setStars(g, 1);
    expect(bustable(g)).toBe(false);
    expect(cityData(g).bust ?? false).toBe(false);
  });
});
