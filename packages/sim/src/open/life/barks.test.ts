/** Barks (Npc.barks, L1): range, conditions, the interval, facing, never during dialogue. */
import { describe, expect, it } from "vitest";
import { LIFE, type GameSpec, type SimEvent } from "@gen/spec";
import type { Game } from "../../game";
import { interactNpc } from "../../logic/dialogue";
import { spawnNpc } from "../../spawn";
import { ROAD_Y, lifeGame, lifeSpec, secs, stand, step } from "./testkit";

const X = 100;

function barkSpec(barks: NonNullable<GameSpec["npcs"][number]["barks"]>, withLife = true): GameSpec {
  return lifeSpec({}, (s) => {
    s.npcs.find((n) => n.id === "dix_halloran")!.barks = barks;
    if (!withLife) delete s.open!.life;
  });
}

const says = (ev: SimEvent[], id: number) => ev.filter((x): x is Extract<SimEvent, { t: "say" }> => x.t === "say" && x.id === id).map((x) => x.text);

function setup(spec: GameSpec, dist: number): { g: Game; id: number } {
  const g = lifeGame(spec);
  stand(g, X, ROAD_Y, 0);
  const e = spawnNpc(g, "dix_halloran", X + dist, ROAD_Y)!;
  e.dir = 0;
  return { g, id: e.id };
}

describe("barks", () => {
  it("a character within LIFE.barkRange calls out and turns to the player; not again before LIFE.barkEvery", () => {
    const { g, id } = setup(barkSpec([{ if: [], text: "Need a piece?" }]), LIFE.barkRange - 1);
    let ev = step(g, 10);
    expect(says(ev, id)).toEqual(["Need a piece?"]);
    expect(Math.cos(g.get(id)!.dir)).toBeLessThan(-0.9);
    ev = step(g, secs(LIFE.barkEvery - 5));
    expect(says(ev, id)).toEqual([]);
    ev = step(g, secs(8));
    expect(says(ev, id)).toEqual(["Need a piece?"]);
  });

  it("stays quiet beyond LIFE.barkRange", () => {
    const { g, id } = setup(barkSpec([{ if: [], text: "Need a piece?" }]), LIFE.barkRange + 1.5);
    expect(says(step(g, secs(3)), id)).toEqual([]);
  });

  it("says the first bark whose conditions hold", () => {
    const { g, id } = setup(barkSpec([{ if: [{ test: "flag", ref: "met", op: "is", n: 0 }], text: "Back again." }, { if: [], text: "Need a piece?" }]), 3);
    expect(says(step(g, 10), id)).toEqual(["Need a piece?"]);
    g.d.state.flags.met = true;
    expect(says(step(g, secs(LIFE.barkEvery + 1)), id)).toEqual(["Back again."]);
  });

  it("never during a dialogue", () => {
    const { g, id } = setup(barkSpec([{ if: [], text: "Need a piece?" }]), 1.2);
    interactNpc(g, g.get(id)!);
    expect(g.state.mode).toBe("dialogue");
    expect(says(step(g, 30), id)).toEqual([]);
  });

  it("work in a game without the life block, which keeps no life views", () => {
    const { g, id } = setup(barkSpec([{ if: [], text: "Need a piece?" }], false), 3);
    expect(says(step(g, 10), id)).toEqual(["Need a piece?"]);
    expect(g.state.open!.nearby).toBeUndefined();
    expect(g.state.open!.event).toBeUndefined();
  });
});
