/**
 * Side jobs: the offer at the job's place, the taxi and courier loops with their pay,
 * streak and clocks, the ways a run ends, the hunt kinds and the rampage, missions and
 * jobs never running together, and every fare and target appearing out of sight.
 */
import { describe, expect, it } from "vitest";
import { JOBS, NO_INPUT, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import { Team } from "../../entity";
import { damage } from "../../combat/damage";
import { input, run } from "../../testing";
import { viewRadius } from "../core";
import { place, quest } from "../core/test-helpers";
import { money } from "../crime";
import { playerVehicle, exitVehicle } from "../vehicles";
import { city } from "./data";
import { payFor } from "./jobs";
import { board, cityGame, door, teleport } from "./test-helpers";
import type { Game } from "../../game";

const ui = (g: Game, cmd: Parameters<Game["step"]>[0]["ui"]) => {
  g.step({ ...NO_INPUT, ui: cmd });
  return g.drainEvents();
};
const jobEvents = (ev: SimEvent[]) => ev.filter((e): e is Extract<SimEvent, { t: "job" }> => e.t === "job");

/** Start a job at its place and, for a driving job, board its vehicle. */
function startAt(g: Game, job: string, at: string): void {
  const d = door(g, at);
  place(g, d.x, d.y);
  run(g, 2);
  expect(g.state.open!.job).toMatchObject({ job, state: "offer" });
  const ev = ui(g, { type: "job", job });
  expect(jobEvents(ev)[0]).toMatchObject({ job, state: "start" });
  const r = city(g).run!;
  if (r.step.phase === "board") {
    const v = g.get(r.step.ent) as Entity;
    expect(v?.kind).toBe("vehicle");
    board(g, v);
    run(g, 2);
  }
}

/** Run ticks until the step has a target (fares and targets are placed out of sight, maybe a few ticks later). */
function waitTarget(g: Game, max = 600): void {
  for (let i = 0; i < max && !city(g).run?.step.has; i++) run(g, 1);
  expect(city(g).run?.step.has).toBe(true);
}

describe("side jobs: taxi", () => {
  it("offers the job at its place, gives its cab, and pays fare after fare with a streak", () => {
    const g = cityGame();
    const before = money(g);
    startAt(g, "cab_fares", "cab_rank");
    expect(playerVehicle(g)?.ref).toBe("hatchback");
    waitTarget(g);
    const r = city(g).run!;
    expect(r.step.phase).toBe("pickup");
    expect(g.state.open!.job).toMatchObject({ state: "running", job: "cab_fares", timeLeft: -1 });
    expect(g.state.open!.job!.instruction).toMatch(/^Pick up the fare/);
    // The fare stands at the kerb, out of sight.
    const fare = g.get(r.step.ent) as Entity;
    expect(fare.kind).toBe("ped");
    let paid = 0;
    for (let n = 0; n < 2; n++) {
      waitTarget(g);
      teleport(g, city(g).run!.step.x, city(g).run!.step.y);
      run(g, 2);
      const s = city(g).run!.step;
      expect(s.phase).toBe("ride");
      expect(s.limit).toBeGreaterThan(0);
      expect(g.state.open!.job!.timeLeft).toBeGreaterThan(0);
      expect(g.state.open!.job!.instruction).toMatch(/^Drive the fare to /);
      teleport(g, s.x, s.y);
      const ev = run(g, 2);
      const step = jobEvents(ev).find((e) => e.state === "step" && e.pay > 0)!;
      expect(step.pay).toBe(payFor(g.spec.jobs![0]!, n));
      paid += step.pay;
    }
    expect(payFor(g.spec.jobs![0]!, 1)).toBeGreaterThan(payFor(g.spec.jobs![0]!, 0));
    expect(payFor(g.spec.jobs![0]!, 0)).toBe(JOBS.pay[1]);
    expect(money(g)).toBe(before + paid);
    expect(city(g).total.cab_fares).toBe(2);
    expect(g.state.open!.job).toMatchObject({ done: 2, earned: paid });
  });

  it("fails when the fare's clock runs out", () => {
    const g = cityGame();
    startAt(g, "cab_fares", "cab_rank");
    waitTarget(g);
    teleport(g, city(g).run!.step.x, city(g).run!.step.y);
    run(g, 2);
    const s = city(g).run!.step;
    const ev = run(g, Math.ceil((s.limit - s.t) * 60) + 10);
    expect(jobEvents(ev).find((e) => e.state === "failed")?.text).toMatch(/patience/);
    expect(city(g).run).toBeNull();
    expect(g.state.open!.job).toBeNull();
  });

  it("fails after JOBS.outSeconds out of the cab, and stops on the job command", () => {
    const g = cityGame();
    startAt(g, "cab_fares", "cab_rank");
    exitVehicle(g, true);
    run(g, 2);
    expect(g.state.open!.job!.instruction).toMatch(/^Get back in the Hatchback within/);
    const ev = run(g, (JOBS.outSeconds + 1) * 60);
    expect(jobEvents(ev).find((e) => e.state === "failed")?.text).toMatch(/left the Hatchback/);

    const h = cityGame();
    startAt(h, "cab_fares", "cab_rank");
    const ev2 = ui(h, { type: "job", job: "cab_fares" });
    expect(jobEvents(ev2).find((e) => e.state === "done")).toBeTruthy();
    expect(city(h).run).toBeNull();
    expect(city(h).cd).toBeGreaterThan(0);
  });

  it("places every fare out of sight", () => {
    const g = cityGame(undefined, 4);
    startAt(g, "cab_fares", "cab_rank");
    for (let n = 0; n < 4; n++) {
      waitTarget(g);
      const s = city(g).run!.step;
      expect(Math.hypot(s.x - g.player.x, s.y - g.player.y)).toBeGreaterThan(viewRadius(g));
      teleport(g, s.x, s.y);
      run(g, 2);
      const r = city(g).run!.step;
      teleport(g, r.x, r.y);
      run(g, 2);
    }
    expect(city(g).total.cab_fares).toBe(4);
  });
});

describe("side jobs: courier", () => {
  it("loads at the depot and delivers to marked doors against the clock", () => {
    const g = cityGame();
    const before = money(g);
    startAt(g, "parcels", "courier_depot");
    waitTarget(g);
    const r = city(g).run!;
    expect(r.step.phase).toBe("deliver");
    expect(r.carried).toBe(JOBS.courierLoad);
    expect(r.step.limit).toBeGreaterThan(0);
    for (let n = 0; n < JOBS.courierLoad; n++) {
      waitTarget(g);
      const s = city(g).run!.step;
      expect(s.phase).toBe("deliver");
      teleport(g, s.x, s.y);
      run(g, 2);
    }
    expect(city(g).total.parcels).toBe(JOBS.courierLoad);
    expect(money(g)).toBeGreaterThan(before);
    // Empty: back to the depot.
    expect(city(g).run!.step.phase).toBe("load");
    expect(g.state.open!.job!.instruction).toMatch(/Go back to/);
  });
});

describe("side jobs: vigilante, bounty, rampage", () => {
  it("hunt targets appear at least JOBS.targetMin away, hostile, and pay when brought down", () => {
    const g = cityGame((s) => {
      s.jobs![2]!.at = "glass_plaza";
      s.regions.find((r) => r.id === "glass_mile")!.landmarks.find((l) => l.id === "glass_plaza")!.poi = "job";
    });
    startAt(g, "watch_duty", "glass_plaza");
    waitTarget(g);
    const s = city(g).run!.step;
    expect(Math.hypot(s.x - g.player.x, s.y - g.player.y)).toBeGreaterThanOrEqual(JOBS.targetMin - 1);
    const e = g.get(s.ent) as Entity;
    expect(e.ref).toBe("nightjar_thug");
    expect(e.team).toBe(Team.Hostile);
    const before = money(g);
    damage(g, e, 9999, { source: g.player.id, element: "physical", kb: 0, dirX: 0, dirY: 0 });
    // A kill holds the world for its hitstop first.
    const ev = run(g, 30);
    expect(jobEvents(ev).find((x) => x.state === "step")?.pay).toBe(payFor(g.spec.jobs![2]!, 0));
    expect(money(g)).toBeGreaterThan(before);
  });

  it("rampage counts the faction members the player brings down until the time is up", () => {
    const g = cityGame((s) => {
      s.jobs![4]!.at = "glass_plaza";
      s.regions.find((r) => r.id === "glass_mile")!.landmarks.find((l) => l.id === "glass_plaza")!.poi = "job";
    });
    startAt(g, "gull_rampage", "glass_plaza");
    expect(city(g).run!.step.phase).toBe("rampage");
    let downs = 0;
    for (let i = 0; i < 600 && downs < 2; i++) {
      run(g, 1);
      for (const id of [...city(g).run!.ents]) {
        const e = g.get(id) as Entity | undefined;
        if (e?.alive) {
          damage(g, e, 9999, { source: g.player.id, element: "physical", kb: 0, dirX: 0, dirY: 0 });
          downs++;
          break;
        }
      }
    }
    expect(downs).toBe(2);
    run(g, 30);
    expect(city(g).total.gull_rampage).toBe(2);
    const ev = run(g, JOBS.rampageSeconds * 60);
    expect(jobEvents(ev).find((e) => e.state === "done")?.text).toMatch(/Time is up/);
  });
});

describe("side jobs and missions", () => {
  it("a mission blocks the offer, and taking one stops the running job", () => {
    const g = cityGame((s) => {
      s.quests = [quest({ id: "m", title: "Test Run", desc: "Go to Pier Four.", main: true, stages: [{ text: "Go to Pier Four", objective: { type: "reach", ref: "pier_four" } }], mission: { kind: "story", giver: "rook_tamsin", reward: 1 } })];
    });
    startAt(g, "cab_fares", "cab_rank");
    g.inject({ quests: { m: 0 } });
    const ev = run(g, 3);
    expect(jobEvents(ev).find((e) => e.state === "done")?.text).toMatch(/You took a mission/);
    expect(city(g).run).toBeNull();
  });

  it("a mission stage that asks for the job lets it run and counts it", () => {
    const g = cityGame((s) => {
      s.quests = [quest({ id: "m", title: "Cab Shift", desc: "Drive two fares.", main: true, stages: [{ text: "Drive two fares", objective: { type: "job", ref: "cab_fares", n: 2 } }], mission: { kind: "side", giver: "rook_tamsin", reward: 1 } })];
    });
    g.inject({ quests: { m: 0 } });
    run(g, 2);
    startAt(g, "cab_fares", "cab_rank");
    for (let n = 0; n < 2; n++) {
      waitTarget(g);
      teleport(g, city(g).run!.step.x, city(g).run!.step.y);
      run(g, 2);
      const s = city(g).run!.step;
      teleport(g, s.x, s.y);
      run(g, 2);
      if (n === 0) expect(g.state.quests.find((q) => q.id === "m")?.progress).toBe(1);
    }
    run(g, 2);
    expect(g.d.quests.find((q) => q.id === "m")?.state).toBe("done");
  });
});

describe("side jobs: determinism and saves", () => {
  function script(g: Game): number[] {
    // A fixed command stream: start the cab job, then drive fares by teleporting.
    const d = door(g, "cab_rank");
    place(g, d.x, d.y);
    run(g, 2);
    g.step(input({ ui: { type: "job", job: "cab_fares" } }));
    const v = g.get(city(g).run!.step.ent) as Entity;
    board(g, v);
    const out: number[] = [];
    for (let i = 0; i < 900; i++) {
      g.step(input({}));
      const s = city(g).run?.step;
      if (s?.has && i % 60 === 59) teleport(g, s.x, s.y);
      if (i % 100 === 0) out.push(Math.round(g.player.x * 100), city(g).run?.done ?? -1);
    }
    return out;
  }

  it("the same inputs give the same run", () => {
    const a = cityGame(undefined, 2);
    const b = cityGame(undefined, 2);
    expect(script(a)).toEqual(script(b));
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
  });

  it("save and load mid-job continue exactly like the original run", () => {
    const a = cityGame(undefined, 3);
    startAt(a, "cab_fares", "cab_rank");
    waitTarget(a);
    teleport(a, city(a).run!.step.x, city(a).run!.step.y);
    run(a, 2);
    expect(city(a).run!.step.phase).toBe("ride");
    a.drainEvents();
    const saved = a.save();
    const b = cityGame(undefined, 3);
    b.load(saved);
    expect(city(b).run).toEqual(city(a).run);
    const strip = (x: string) => JSON.stringify({ ...JSON.parse(x), nag: null });
    for (let t = 0; t < 600; t++) {
      a.step(input({ moveX: 0.3 }));
      b.step(input({ moveX: 0.3 }));
    }
    expect(strip(b.save())).toBe(strip(a.save()));
  });
});

