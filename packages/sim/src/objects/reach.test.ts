/**
 * #28: who answers E in a regional game. Talking needs no exact facing (any side within reach
 * works), and between two people in reach the nearer one answers unless the other is the one
 * the next step is about.
 */
import { describe, expect, it } from "vitest";
import { Button, type Spawn } from "@gen/spec";
import type { Entity } from "../entity";
import { run } from "../testing";
import { bareSpec, FLAT_SIDE, game, world } from "../test-utils";

const ROOM_TOP = `
  ##############################
  #............................#
  #............................#
  #...P........................#
  #............................#
  #............................#
  ##############################`;
/** Where `P` puts the player in ROOM_TOP. */
const PX = 4.5, PY = 3.5;

const npc = (uid: string, ref: string, x: number, y: number): Spawn => ({ uid, kind: "npc", ref, x, y });
const talkTo = (ref: string) => (s: ReturnType<typeof bareSpec>) => {
  s.quests = [{
    id: "main", title: "The Route", desc: "", main: true, auto: true, next: "", rewards: [],
    stages: [{ text: "Talk", objective: { type: "talk", ref, to: "", n: 1 }, then: [] }],
  }];
};

function press(g: ReturnType<typeof game>): string[] {
  run(g, 2);
  run(g, 1, { buttons: Button.Interact });
  run(g, 2);
  return g.d.talked.slice();
}

describe("talking in a regional game (#28)", () => {
  it("works from any side of the person, without facing them", () => {
    for (const [dx, dy] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const) {
      const g = game(bareSpec("top"), world({ map: ROOM_TOP, spawns: [npc("fen", "baker_fen", PX + dx, PY + dy)] }, "top"));
      expect(press(g), `${dx},${dy}`).toEqual(["baker_fen"]);
    }
  });

  it("works on either side in side view", () => {
    for (const dx of [1.2, -1.2]) {
      const g = game(bareSpec("side"), world({ map: FLAT_SIDE, spawns: [npc("n", "old_tamsin", 2.5 + dx, 11)] }));
      expect(press(g), `dx ${dx}`).toEqual(["old_tamsin"]);
    }
  });

  it("with two people in reach, the nearer one answers", () => {
    const spawns = [npc("fen", "baker_fen", PX + 0.8, PY), npc("ode", "postmaster_ode", PX, PY + 1.4)];
    const g = game(bareSpec("top"), world({ map: ROOM_TOP, spawns }, "top"));
    expect(press(g)).toEqual(["baker_fen"]);
  });

  it("the person the next step is about answers over a nearer one", () => {
    const spawns = [npc("fen", "baker_fen", PX + 0.8, PY), npc("ode", "postmaster_ode", PX, PY + 1.4)];
    const g = game(bareSpec("top", talkTo("postmaster_ode")), world({ map: ROOM_TOP, spawns }, "top"));
    run(g, 2);
    const ode = (g.state.entities as Entity[]).find((e) => e.ref === "postmaster_ode")!;
    expect(g.state.guide?.target?.entity).toBe(ode.id);
    expect(press(g)).toEqual(["postmaster_ode"]);
  });
});

describe("a press with nothing in reach (SIM_PRESS_ENDS)", () => {
  const talked = (sim: number | undefined, wait: number) => {
    const spec = bareSpec("top", (s) => { if (sim) s.meta.sim = sim; });
    const g = game(spec, world({ map: ROOM_TOP, spawns: [npc("fen", "baker_fen", PX + 6, PY)] }, "top"));
    run(g, 2);
    run(g, 1, { buttons: Button.Interact });
    run(g, wait);
    g.player.x = PX + 5;
    run(g, 3);
    return g.d.talked.slice();
  };

  it("is forgotten after the input buffer, so nothing the player walks past later takes it", () => {
    expect(talked(4, 60)).toEqual([]);
    expect(talked(4, 1)).toEqual(["baker_fen"]);
  });

  it("still waits in a game proved under earlier rules", () => {
    expect(talked(undefined, 60)).toEqual(["baker_fen"]);
    expect(talked(3, 60)).toEqual(["baker_fen"]);
  });
});
