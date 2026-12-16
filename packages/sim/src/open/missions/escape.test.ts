/**
 * The escape rule (#211, escape.ts): under spec.meta.sim >= SIM_ESCAPE_ALIVE an escape stage passes only when the
 * player loses the law alive and free. A knockout or an arrest fails it with Retry, the retry puts back the stars
 * the stage began with, and a real escape afterwards passes it. A game without the field plays as it was verified:
 * the knockout cleared the stars and the stage passed.
 */
import { describe, expect, it } from "vitest";
import { NO_INPUT, PROPERTY, SIM_ESCAPE_ALIVE, WANTED, type GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { hurtPlayer } from "../../combat/damage";
import { playerDie } from "../../modes";
import { run } from "../../testing";
import { core } from "../core";
import { quest } from "../core/test-helpers";
import { crime, setStars, stars } from "../crime";
import { onRoad, put } from "../crime/test-helpers";
import { cityGame } from "../city/test-helpers";

const mission = (stages: Record<string, unknown>[]) => ({
  id: "m", title: "Lose the Watch", desc: "Get away from the Harbor Watch.", main: true, stages,
  mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
});

const hit = (source = 0) => ({ source, element: "physical", kb: 0, dirX: 0, dirY: 0, kind: "melee" as const });

function game(stages: Record<string, unknown>[], sim: number | undefined): Game {
  const g = cityGame((s: GameSpec) => {
    s.quests = [quest(mission(stages))];
    if (sim === undefined) delete s.meta.sim;
    else s.meta.sim = sim;
  });
  crime(g).spawnT = 1e9;
  onRoad(g, 120.5);
  run(g, 2);
  return g;
}

const q = (g: Game) => g.d.quests.find((x) => x.id === "m")!;

function start(g: Game): void {
  g.inject({ quests: { m: 0 } });
  run(g, 2);
}

/** Knock the player out, take the respawn, and run until the respawn has been counted. */
function knockOut(g: Game): void {
  const before = core(g).respawns;
  playerDie(g);
  run(g, 2);
  expect(g.state.mode).toBe("dead");
  g.step({ ...NO_INPUT, ui: { type: "respawn" } });
  run(g, 5);
  expect(core(g).respawns).toBe(before + 1);
}

/** Get out of the search circle and wait the stars out. */
function getAway(g: Game): void {
  onRoad(g, 120.5 + WANTED.searchRadius[4]! + 10);
  for (let i = 0; i < 60 * 240 && q(g).state === "active"; i++) run(g, 1);
}

const retry = (g: Game) => {
  g.step({ ...NO_INPUT, ui: { type: "retry" } });
  run(g, 3);
};

const STARS3 = [{ text: "x", objective: { type: "escape", ref: "harbor_watch", n: 1 }, begin: [{ do: "add_wanted", n: 3 }] }];

describe("an escape stage under the escape rule", () => {
  it("is failed, not passed, by a knockout; the retry brings the stars back and losing the law passes it", () => {
    const g = game(STARS3, SIM_ESCAPE_ALIVE);
    start(g);
    expect(stars(g)).toBe(3);
    knockOut(g);
    expect(q(g).state).toBe("active");
    expect(g.state.mode).toBe("failed");
    expect(g.state.open!.failed?.why).toBe("You were knocked out.");
    retry(g);
    expect(g.state.mode).toBe("playing");
    expect(q(g).state).toBe("active");
    expect(stars(g)).toBe(3);
    getAway(g);
    expect(stars(g)).toBe(0);
    expect(g.player.alive).toBe(true);
    expect(q(g).state).toBe("done");
  });

  it("is failed, not passed, by an arrest", () => {
    const g = game([{ text: "x", objective: { type: "escape", ref: "harbor_watch", n: 1 }, begin: [{ do: "add_wanted", n: 1 }] }], SIM_ESCAPE_ALIVE);
    start(g);
    expect(stars(g)).toBeLessThanOrEqual(PROPERTY.bustMaxStars);
    const cop = put(g, "watch_officer", g.player.x + 1, g.player.y);
    g.player.hp = 1;
    hurtPlayer(g, 50, hit(cop.id));
    const ev = run(g, 120);
    expect(ev.some((e) => e.t === "busted")).toBe(true);
    expect(q(g).state).toBe("active");
    expect(g.state.open!.failed?.why).toBe("You were arrested.");
    retry(g);
    expect(stars(g)).toBe(1);
    getAway(g);
    expect(q(g).state).toBe("done");
  });

  it("stars from before the stage come back on its retry (a retry with none is not an escape)", () => {
    const g = game([{ text: "x", objective: { type: "escape", ref: "harbor_watch", n: 1 } }], SIM_ESCAPE_ALIVE);
    setStars(g, 3);
    start(g);
    expect(q(g).state).toBe("active");
    knockOut(g);
    expect(g.state.open!.failed?.why).toBe("You were knocked out.");
    expect(stars(g)).toBe(0);
    retry(g);
    expect(stars(g)).toBe(3);
    expect(q(g).state).toBe("active");
    getAway(g);
    expect(q(g).state).toBe("done");
  });

  it("tells the player a knockout or an arrest fails it", () => {
    const g = game(STARS3, SIM_ESCAPE_ALIVE);
    start(g);
    const view = g.state.quests.find((m) => m.id === "m");
    expect(view?.fails ?? []).toContain("Do not get knocked out or arrested");
  });
});

describe("an escape stage in a game stored before the rule", () => {
  for (const sim of [undefined, 2]) {
    it(`meta.sim ${sim ?? "absent"}: a knockout clears the stars and passes it, as the game was verified`, () => {
      const g = game(STARS3, sim);
      start(g);
      expect(stars(g)).toBe(3);
      knockOut(g);
      expect(q(g).state).toBe("done");
      expect(g.state.open!.failed ?? null).toBeNull();
      const view = g.state.quests.find((m) => m.id === "m");
      expect(view?.fails ?? []).not.toContain("Do not get knocked out or arrested");
    });
  }
});
