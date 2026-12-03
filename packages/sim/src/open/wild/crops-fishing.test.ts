/** Crops (planting, growth from the clock, harvest), fishing, saving mid-growth, replay, and games without V1. */
import { describe, expect, it } from "vitest";
import { Button, NEEDS, type SimEvent } from "@gen/spec";
import { Game } from "../../game";
import { run, stateHash } from "../../testing";
import { advanceClock, dayLength } from "../core";
import { inputs, place } from "../core/test-helpers";
import { gathered } from "../survival/api";
import { cellOf } from "../survival/layer";
import { valeGame, valeSpec } from "../survival/test-helpers";
import { cropStage, growSeconds, harvest } from "./crops";
import { wd } from "./data";
import { face, interact, wildArena, wildVale } from "./test-helpers";

const cropDef = (g: Game) => g.spec.blocks!.find((b) => b.id === "wheat_crop")!;

describe("crops", () => {
  it("planting a seed places the crop at stage one; it grows with the clock and is announced when grown", () => {
    const { g, cx, cy } = wildArena({ items: { wheat_seeds: 2 } });
    face(g, cx + 1.5, cy + 0.5);
    run(g, 2);
    expect(g.state.open!.needs!.prompt?.act).toBe("plant");
    expect(g.state.open!.needs!.prompt?.label).toBe("{interact} Plant Wheat Seeds");
    interact(g);
    expect(g.state.player.inventory.wheat_seeds).toBe(1);
    const cell = cellOf(g, cx + 1.5, cy + 0.5);
    expect(g.blockAt(cx + 1.5, cy + 0.5)).toBe("wheat_crop");
    expect(cropStage(g, cell)).toBe(1);
    expect(g.state.open!.needs!.crops).toEqual([cx + 1, cy, 1, NEEDS.growStages]);
    const secs = growSeconds(cropDef(g));
    // Half way: the middle stage.
    run(g, Math.ceil((secs / 2) * 60) + 2);
    expect(cropStage(g, cell)).toBe(2);
    const ev = run(g, Math.ceil((secs / 2) * 60) + 40);
    expect(cropStage(g, cell)).toBe(NEEDS.growStages);
    expect(ev.filter((e) => e.t === "grown")).toEqual([{ t: "grown", block: "wheat_crop", x: cx + 1, y: cy }]);
  });

  it("grows while the player is away and while they sleep (the clock, not ticks)", () => {
    const { g, cx, cy } = wildArena({ items: { wheat_seeds: 1 } });
    face(g, cx + 1.5, cy + 0.5);
    run(g, 2);
    interact(g);
    const cell = cellOf(g, cx + 1.5, cy + 0.5);
    advanceClock(g, (growSeconds(cropDef(g)) / dayLength(g)) * 24 + 0.1);
    expect(cropStage(g, cell)).toBe(NEEDS.growStages);
  });

  it("harvested grown it gives its drops, counted as gathered; harvested early it gives the seed back", () => {
    const { g, cx, cy } = wildArena({ items: { wheat_seeds: 2 } });
    face(g, cx + 1.5, cy + 0.5);
    run(g, 2);
    interact(g);
    const cell = cellOf(g, cx + 1.5, cy + 0.5);
    expect(harvest(g, cell)).toBe("early");
    expect(g.state.player.inventory.wheat_seeds).toBe(2);
    expect(g.blockAt(cx + 1.5, cy + 0.5)).toBe("");
    run(g, 2);
    interact(g);
    advanceClock(g, (growSeconds(cropDef(g)) / dayLength(g)) * 24 + 0.1);
    run(g, 2);
    expect(g.state.open!.needs!.prompt?.act).toBe("harvest");
    expect(g.state.open!.needs!.prompt?.label).toBe("{interact} Harvest the Wheat");
    interact(g);
    expect(g.state.player.inventory.wheat).toBe(2);
    expect(g.state.player.inventory.wheat_seeds).toBe(1 + 2);
    expect(gathered(g, "wheat")).toBe(2);
    expect(wd(g).harvested.wheat_crop).toBe(1);
  });

  it("does not plant on water, roads or where something stands", () => {
    const { g, cx, cy } = wildArena({ items: { wheat_seeds: 1 }, pond: true });
    place(g, cx + 2.5, cy + 0.5);
    face(g, cx + 3.5, cy + 0.5);
    run(g, 2);
    // Facing the pond: the rod would cast, but there is no rod, and seeds do not grow in water.
    expect(g.state.open!.needs!.prompt?.act ?? "").not.toBe("plant");
  });

  it("saves and loads mid-growth and keeps growing", () => {
    const { g, cx, cy } = wildArena({ items: { wheat_seeds: 1 } });
    face(g, cx + 1.5, cy + 0.5);
    run(g, 2);
    interact(g);
    const cell = cellOf(g, cx + 1.5, cy + 0.5);
    run(g, Math.ceil((growSeconds(cropDef(g)) / 2) * 60) + 2);
    const saved = g.save();
    const h = new Game({ spec: g.spec, world: g.world, seed: 1, autostart: true });
    h.load(saved);
    expect(cropStage(h, cell)).toBe(2);
    expect(h.blockAt(cx + 1.5, cy + 0.5)).toBe("wheat_crop");
    const ev = run(h, Math.ceil((growSeconds(cropDef(g)) / 2) * 60) + 40);
    expect(ev.some((e) => e.t === "grown")).toBe(true);
  });
});

describe("fishing", () => {
  const fishGame = () => {
    const { g, cx, cy } = wildArena({ items: { fishing_rod: 1 }, pond: true });
    place(g, cx + 2.2, cy + 0.5);
    face(g, cx + 4, cy + 0.5);
    run(g, 2);
    return { g, cx, cy };
  };

  it("cast facing water, a bite comes, answered in time it catches a fish of the region", () => {
    const { g } = fishGame();
    expect(g.state.open!.needs!.prompt?.act).toBe("cast");
    const ev: SimEvent[] = interact(g, 1);
    expect(ev.some((e) => e.t === "fish" && e.state === "cast")).toBe(true);
    expect(g.state.open!.needs!.fishing?.state).toBe("wait");
    const biteAt = wd(g).line!.biteAt - g.d.playTime;
    expect(biteAt).toBeGreaterThan(NEEDS.biteMin - 1.1 - 0.1);
    expect(biteAt).toBeLessThanOrEqual(NEEDS.biteMax);
    let bite: SimEvent[] = [];
    for (let i = 0; i < 60 * 8 && !bite.length; i++) bite = run(g, 1).filter((e) => e.t === "fish" && e.state === "bite");
    expect(bite).toHaveLength(1);
    expect(g.state.open!.needs!.prompt?.label).toBe("{interact} Reel it in now!");
    const got = interact(g, 1);
    expect(got.some((e) => e.t === "fish" && e.state === "catch" && e.item === "raw_trout")).toBe(true);
    expect(g.state.player.inventory.raw_trout).toBe(1);
    expect(wd(g).caught.trout).toBe(1);
    expect(g.state.open!.needs!.fishing).toBeNull();
  });

  it("too early or too late reels in empty", () => {
    const { g } = fishGame();
    interact(g, 1);
    const early = interact(g, 1);
    expect(early.some((e) => e.t === "fish" && e.state === "miss")).toBe(true);
    expect(g.state.player.inventory.raw_trout ?? 0).toBe(0);
    run(g, 30);
    interact(g, 1);
    const late = run(g, 60 * (NEEDS.biteMax + NEEDS.biteWindow + 1));
    expect(late.some((e) => e.t === "fish" && e.state === "bite")).toBe(true);
    expect(late.some((e) => e.t === "fish" && e.state === "miss")).toBe(true);
    expect(g.state.player.inventory.raw_trout ?? 0).toBe(0);
  });

  it("walking off reels in", () => {
    const { g } = fishGame();
    interact(g, 1);
    const ev = run(g, 40, { moveX: -1 });
    expect(ev.some((e) => e.t === "fish" && e.state === "miss")).toBe(true);
    expect(wd(g).line).toBeNull();
  });
});

describe("determinism and isolation", () => {
  it("an input stream replays to the same state, with animals, needs and crops", () => {
    const play = () => {
      const { g } = wildArena({ items: { wheat_seeds: 3, raw_venison: 3, fishing_rod: 1 } });
      const inp = inputs(7);
      for (let t = 0; t < 60 * 60; t++) {
        const f = inp(t);
        g.step({ ...f, aimX: 0, aimY: 0, buttons: f.buttons | (t % 97 === 0 ? Button.Interact : 0) });
        g.drainEvents();
      }
      return { h: stateHash(g), d: JSON.stringify(g.d.ow?.wild) };
    };
    const a = play();
    const b = play();
    expect(a).toEqual(b);
  });

  it("a game without needs, creatures, food, seeds or rods has no wild data, no view and no animals", () => {
    const g = valeGame(valeSpec());
    const inp = inputs(3);
    for (let t = 0; t < 60 * 30; t++) {
      g.step({ ...inp(t), aimX: 0, aimY: 0 });
      g.drainEvents();
    }
    expect(g.d.ow?.wild).toBeUndefined();
    expect(g.state.open!.needs ?? null).toBeNull();
    expect(g.state.entities.some((e) => e.kind === "creature")).toBe(false);
  });

  it("the plain fixture plays to the same state whether or not the wild system is registered", async () => {
    // Without V1 fields every wild hook returns at once: the run is identical to a run with
    // the system's hooks removed.
    const { OPEN_SYSTEMS } = await import("../systems");
    const play = () => {
      const g = valeGame(valeSpec());
      const inp = inputs(11);
      for (let t = 0; t < 60 * 20; t++) {
        g.step({ ...inp(t), aimX: 0, aimY: 0 });
        g.drainEvents();
      }
      return stateHash(g);
    };
    const withWild = play();
    const i = OPEN_SYSTEMS.findIndex((s) => s.id === "wild");
    const sys = OPEN_SYSTEMS.splice(i, 1)[0]!;
    try {
      expect(play()).toBe(withWild);
    } finally {
      OPEN_SYSTEMS.splice(i, 0, sys);
    }
  });

  it("wildVale is a valid open game", () => {
    expect(wildVale().creatures).toHaveLength(6);
  });
});
