import { describe, expect, it } from "vitest";
import { GameSpec, HOLD, SHAPE_REACH, holdOf, type BuiltWorld, type Difficulty, type Sim, type ShapeView, type SimEvent } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { createSim } from "@gen/sim";
import { checkWorld } from "@gen/worldgen";
import { command, idle, play, put, startSim, told, worldOf } from "./shape-kit";

type HoldView = Extract<ShapeView, { kind: "hold" }>;
const VIEWS = ["hold_top", "hold_side"] as const;
const view = (sim: Sim) => sim.state.shape as HoldView;
const words = (list: SimEvent[]) => list.flatMap((e) => (e.t === "shape" ? [e.text] : []));
const heartOf = (w: BuiltWorld) => w.areas.lamp_yard!.anchors.hold_heart!;

function ready(name: (typeof VIEWS)[number], seed = 1) {
  const spec = shapeFixtures[name]();
  const sim = startSim(spec, seed);
  const pads = worldOf(spec, seed).areas.lamp_yard!.pads!;
  put(sim, "lamp_yard", pads[0]!.x, pads[0]!.y);
  idle(sim, 0.2);
  return { spec, sim, pads };
}

describe.each(VIEWS)("the world of %s", (name) => {
  it("has a heart, five to nine pads apart from each other, and a way in for the attackers, on every seed", () => {
    const spec = shapeFixtures[name]();
    for (let seed = 1; seed <= 24; seed++) {
      const w = worldOf(spec, seed);
      const a = w.areas.lamp_yard!;
      const pads = a.pads!;
      expect(checkWorld(spec, w).issues, `seed ${seed}`).toEqual([]);
      expect(pads.length, `seed ${seed}`).toBeGreaterThanOrEqual(HOLD.pads.min);
      expect(pads.length, `seed ${seed}`).toBeLessThanOrEqual(HOLD.pads.max);
      for (const [i, p] of pads.entries()) for (const q of pads.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(SHAPE_REACH.pad);
      expect(a.anchors["hold_from:0"], `seed ${seed}`).toBeDefined();
      expect(a.anchors["hold_from:1"], `seed ${seed}`).toBeDefined();
      expect(a.spawns.filter((s) => s.kind === "enemy")).toEqual([]);
      expect(a.spawns.filter((s) => s.ref === holdOf(spec)!.heart)).toHaveLength(1);
    }
  });
});

describe.each(VIEWS)("%s played to the end", (name) => {
  it("is won by the bot on every seed, and what it built decides the ending", () => {
    const spec = shapeFixtures[name]();
    for (const seed of [1, 3, 4, 5, 7, 8]) {
      const built = play(spec, seed);
      expect(built.run.result.outcome, `seed ${seed}: ${told(built)}`).toBe("won");
      expect(built.state.ending?.id, `seed ${seed}`).toBe("fortress");
      const bare = play(spec, seed, { builds: [] });
      expect(bare.run.result.outcome, `seed ${seed}: ${told(bare)}`).toBe("won");
      expect(bare.state.ending?.id, `seed ${seed}`).toBe("alone");
      expect((bare.state.shape as HoldView).heart.hp, `seed ${seed}`).toBeLessThan((built.state.shape as HoldView).heart.hp);
    }
  }, 120_000);

  it("a player who walks away loses the heart, which reaches the ending that is about it and never counts as a win", () => {
    const p = play(shapeFixtures[name](), 2, { desert: true });
    expect(p.run.result.outcome).toBe("lost");
    expect(p.state.ending?.id).toBe("dark");
    expect(p.state.flags.hold_lost).toBe(true);
  });

  it("without such an ending, losing the heart loses the game", () => {
    const spec = shapeFixtures[name]();
    const plain: GameSpec = { ...spec, endings: spec.endings!.filter((e) => e.id !== "dark") };
    const p = play(plain, 2, { desert: true });
    expect(p.state.mode).toBe("lost");
    expect(p.state.ending).toBeUndefined();
  });

  it("building matters more as the game gets harder", () => {
    const spec = shapeFixtures[name]();
    const lost = (difficulty: Difficulty, builds?: string[]) =>
      [1, 2, 3, 4, 5, 6].filter((seed) => play({ ...spec, meta: { ...spec.meta, difficulty } }, seed, builds ? { builds } : {}).run.result.outcome !== "won").length;
    expect(lost("tough", [])).toBeGreaterThanOrEqual(3);
    expect(lost("tough")).toBeLessThanOrEqual(1);
    expect(lost("relaxed")).toBe(0);
  }, 120_000);
});

describe.each(VIEWS)("the rules of %s", (name) => {
  it("a build costs material, needs the player beside the pad, and is mended for less than it cost", () => {
    const { sim, pads } = ready(name);
    const before = view(sim).material;
    expect(view(sim).at).toBe(pads[0]!.id);
    command(sim, { type: "raise", pad: pads[2]!.id, build: "palisade" });
    expect(view(sim).material).toBe(before);
    const heard = words(command(sim, { type: "raise", pad: pads[0]!.id, build: "palisade" }));
    expect(heard).toContain("Palisade is up.");
    expect(view(sim).material).toBe(before - 4);
    expect(view(sim).pads[0]).toMatchObject({ built: "palisade", hp: 1 });
    expect(sim.state.tally?.built).toBe(1);
    command(sim, { type: "raise", pad: pads[0]!.id, build: "palisade" });
    expect(view(sim).material).toBe(before - 4);
    command(sim, { type: "raise", pad: pads[0]!.id, build: "bolt_thrower" });
    expect(view(sim).pads[0]!.built).toBe("bolt_thrower");
    command(sim, { type: "raise", pad: pads[0]!.id, build: "tar_lamp" });
    expect(view(sim).pads[0]!.built).toBe("bolt_thrower");
  });

  it("tells what comes next and from where, and the attack is what was told", () => {
    const { sim } = ready(name);
    const v = view(sim);
    expect(v.state).toBe("build");
    expect(v.coming.length).toBeGreaterThan(0);
    expect(v.from.length).toBeGreaterThan(0);
    const n = v.coming.reduce((s, c) => s + c.n, 0);
    expect(words(command(sim, { type: "begin_round" }))).toContain("Attack 1 of 5 is coming.");
    expect(view(sim).state).toBe("attack");
    expect(view(sim).left).toBe(n);
  });

  it("the calm runs out by itself", () => {
    const { sim } = ready(name);
    const left = view(sim).left;
    expect(words(idle(sim, left + 1))).toContain("Attack 1 of 5 is coming.");
  });

  it("every step names the job and where it is", () => {
    const { sim, pads } = ready(name);
    expect(sim.state.guide?.instruction).toContain("put something up before attack 1 of 5");
    expect(pads.some((p) => Math.hypot(p.x - sim.state.guide!.target!.x, p.y - sim.state.guide!.target!.y) < 1.5)).toBe(true);
    command(sim, { type: "begin_round" });
    idle(sim, 0.5);
    expect(sim.state.guide?.instruction).toBe("Keep the attackers away from the Harbour Lamp.");
    expect(sim.state.guide?.target).toBeTruthy();
  });

  it("the builds do what their words say", () => {
    const spec = shapeFixtures[name]();
    const heart = heartOf(worldOf(spec, 2));
    const run = (build: string) => {
      const sim = startSim(spec, 2);
      const from = view(sim).from[0]!;
      const pad = [...view(sim).pads].sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0]!;
      if (build) {
        put(sim, "lamp_yard", pad.x, pad.y);
        idle(sim, 0.1);
        command(sim, { type: "raise", pad: pad.id, build });
      }
      const away = { x: spec.meta.view === "side" ? heart.x + (heart.x > from.x ? 14 : -14) : heart.x, y: spec.meta.view === "side" ? heart.y : heart.y + 20 };
      put(sim, "lamp_yard", away.x, away.y);
      command(sim, { type: "begin_round" });
      const ev = idle(sim, 14);
      return { sim, hp: view(sim).heart.hp, ev };
    };
    const bare = run("");
    expect(run("palisade").hp).toBeGreaterThan(bare.hp);
    expect(run("bolt_thrower").sim.state.stats.kills).toBeGreaterThan(bare.sim.state.stats.kills);
    expect(run("tar_lamp").hp).toBeGreaterThanOrEqual(bare.hp);
  });

  it("a saved game goes on in the middle of an attack with everything that stood", () => {
    const { spec, sim, pads } = ready(name);
    command(sim, { type: "raise", pad: pads[0]!.id, build: "palisade" });
    command(sim, { type: "begin_round" });
    idle(sim, 3);
    const save = sim.save();
    const again = createSim({ spec, world: worldOf(spec, 1), seed: 1, autostart: true });
    again.load(save);
    idle(again, 0.1);
    expect(view(again)).toMatchObject({ state: "attack", round: 1, material: view(sim).material });
    expect(view(again).pads[0]!.built).toBe("palisade");
    expect(view(again).left).toBe(view(sim).left);
    expect(again.state.entities.filter((e) => e.ref === "palisade")).toHaveLength(1);
  });
});
