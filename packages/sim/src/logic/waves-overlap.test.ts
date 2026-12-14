/** #137: overlapping waves each clear on their own; a rule keyed to wave N fires once when wave N is down. */
import { describe, expect, it } from "vitest";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { kill } from "../combat/damage";
import { asciiWorld, run } from "../testing";
import { bareSpec, game, OPEN_TOP } from "../test-utils";

function setup(): Game {
  const spec = bareSpec("top", (s) => {
    const r = s.regions.find((x) => x.id === "marsh_road")!;
    r.waves = { count: 3, seconds: 5 };
    r.enemies = [{ enemy: "marsh_slime", weight: 1 }];
    s.rules = [1, 2, 3].map((n) => ({ id: `w${n}`, on: "wave_cleared", ref: "", n, if: [], do: [{ do: "set_flag", ref: `cleared_${n}`, n: 0, at: "", text: "" }], once: true } as never));
  });
  const g = game(spec, asciiWorld({ view: "top", id: "marsh_road", map: OPEN_TOP, legend: {} }));
  g.d.pl.godMode = true;
  return g;
}
const killIds = (g: Game, ids: number[]) => { for (const id of ids) { const e = g.get(id) as Entity | undefined; if (e?.alive) kill(g, e, g.player.id); } };

describe("overlapping waves (#137)", () => {
  it("wave 2 cleared while wave 1 still has enemies fires the wave-2 rule; wave 1 fires its own later; the count follows", () => {
    const g = setup();
    for (let i = 0; i < 2000 && (g.d.wave?.n ?? 0) < 2; i++) run(g, 1);
    const w = g.d.wave!;
    expect(w.n).toBe(2);
    expect(w.by?.[1]?.length).toBeGreaterThan(0);
    const two = w.by![2]!.slice();
    killIds(g, two);
    run(g, 30);
    expect({ cleared: g.d.wavesCleared, by: g.d.wave?.by, alive: two.map((id) => g.get(id)?.alive) }).toMatchObject({ cleared: 1 });
    expect(g.state.flags.cleared_2).toBe(true);
    expect(g.state.flags.cleared_1).toBeFalsy();
    expect(g.d.wavesCleared).toBe(1);
    killIds(g, g.d.wave!.by![1]!);
    run(g, 30);
    expect(g.state.flags.cleared_1).toBe(true);
    expect(g.d.wavesCleared).toBe(2);
    // The last wave still comes and clears once.
    for (let i = 0; i < 2000 && (g.d.wave?.n ?? 0) < 3; i++) run(g, 1);
    killIds(g, g.d.wave!.by![3]!);
    run(g, 30);
    expect(g.state.flags.cleared_3).toBe(true);
    expect(g.d.wavesCleared).toBe(3);
    expect(g.d.wave).toBeNull();
  });
});
