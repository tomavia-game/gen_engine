import { describe, expect, it } from "vitest";
import type { Entity } from "../entity";
import { kill } from "../combat/damage";
import { asciiWorld, run } from "../testing";
import { bareSpec, game, OPEN_TOP } from "../test-utils";

/** Issue #68: a boss listed as a dormant spawn in a wave region arrives when the last wave is cleared. */
describe("a boss after the waves", () => {
  function setup() {
    const spec = bareSpec("top", (s) => {
      const r = s.regions.find((x) => x.id === "marsh_road")!;
      r.waves = { count: 2, seconds: 30 };
      r.enemies = [{ enemy: "mill_rat", weight: 1 }];
    });
    const w = asciiWorld({ view: "top", id: "marsh_road", map: OPEN_TOP, legend: {} });
    w.areas.marsh_road!.spawns.push(
      { uid: "w1_e1", kind: "enemy", ref: "marsh_slime", x: 4.5, y: 3.5, dormant: true },
      { uid: "w2_e2", kind: "enemy", ref: "ink_moth", x: 24.5, y: 8.5, dormant: true },
      { uid: "boss1", kind: "boss", ref: "the_unread", x: 20.5, y: 6.5, dormant: true },
    );
    const g = game(spec, w);
    g.d.pl.godMode = true;
    return g;
  }
  const alive = (g: ReturnType<typeof setup>, kind: string) => (g.state.entities as Entity[]).filter((e) => e.kind === kind && e.alive);

  it("is absent while the waves run and appears, with its intro, once the last wave is cleared", () => {
    const g = setup();
    for (let wave = 1; wave <= 2; wave++) {
      run(g, 240);
      expect(alive(g, "boss"), `wave ${wave}`).toEqual([]);
      for (const e of alive(g, "enemy")) kill(g, e, g.player.id);
    }
    run(g, 10);
    const [boss] = alive(g, "boss");
    expect(boss?.ref).toBe("the_unread");
    run(g, 30);
    expect(boss!.boss!.st).not.toBe("dormant");
  });

  it("is not there when the area loads", () => {
    const g = setup();
    // The boss spawn is not instantiated on area load while the waves are still to come.
    expect(alive(g, "boss")).toEqual([]);
  });
});
