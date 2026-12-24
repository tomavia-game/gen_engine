import { describe, expect, it } from "vitest";
import { SIM_DEFEAT_LEFT, type GameSpec } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { kill } from "../combat/damage";
import { run } from "../testing";
import { bareSpec, game, OPEN_TOP, world } from "../test-utils";

const enemies = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive);
const qd = (g: Game) => g.d.quests[0]!;

function hunt(sim: number, placed: number, n: number, edit: (s: GameSpec) => void = () => {}) {
  let foe = "";
  const spec = bareSpec("top", (s) => {
    s.meta.sim = sim;
    foe = s.enemies[0]!.id;
    for (const e of s.enemies) e.minion = "";
    for (const r of s.regions) delete (r as { waves?: unknown }).waves;
    s.rules = [];
    s.dialogues = [];
    s.quests = [{ id: "q", title: "Q", desc: "", main: true, auto: true, rewards: [], next: "", stages: [
      { text: "Go on", objective: { type: "choice", ref: "ready", to: "", n: 1 }, then: [] },
      { text: "Defeat them", objective: { type: "defeat", ref: foe, to: "", n }, then: [] },
      { text: "Rest", objective: { type: "choice", ref: "never", to: "", n: 1 }, then: [] },
    ] }] as GameSpec["quests"];
    edit(s);
  });
  const g = game(spec, world({ map: OPEN_TOP, spawns: Array.from({ length: placed }, (_, i) => ({ uid: `e${i}`, kind: "enemy" as const, ref: foe, x: 6.5 + i, y: 3.5 })) }, "top"));
  run(g, 2);
  return {
    g, foe,
    slay: (k: number) => { for (const e of enemies(g).slice(0, k)) kill(g, e, g.player.id); run(g, 30); },
    begin: () => { g.state.flags.ready = true; run(g, 30); },
  };
}

describe("a step that asks for foes the player already beat", () => {
  it("passes when none are left", () => {
    const h = hunt(SIM_DEFEAT_LEFT, 2, 1);
    h.slay(2);
    h.begin();
    expect(qd(h.g).stage).toBe(2);
  });

  it("asks only for those still there when too few are left", () => {
    const h = hunt(SIM_DEFEAT_LEFT, 3, 2);
    h.slay(2);
    h.begin();
    expect([qd(h.g).stage, qd(h.g).progress]).toEqual([1, 1]);
    h.slay(1);
    expect(qd(h.g).stage).toBe(2);
  });

  it("still asks for new ones when enough are left", () => {
    const h = hunt(SIM_DEFEAT_LEFT, 4, 2);
    h.slay(2);
    h.begin();
    expect([qd(h.g).stage, qd(h.g).progress]).toEqual([1, 0]);
  });

  it("waits when a rule can still send more", () => {
    const h = hunt(SIM_DEFEAT_LEFT, 2, 1, (s) => {
      s.rules = [{ id: "more", on: "flag_set", ref: "call", if: [], once: true, do: [{ do: "spawn_enemy", ref: s.enemies[0]!.id, n: 1, at: "", text: "" }] }] as unknown as GameSpec["rules"];
    });
    h.slay(2);
    h.begin();
    expect([qd(h.g).stage, qd(h.g).progress]).toEqual([1, 0]);
  });

  it("a game proved under an older version plays as before", () => {
    const h = hunt(SIM_DEFEAT_LEFT - 1, 2, 1);
    h.slay(2);
    h.begin();
    expect([qd(h.g).stage, qd(h.g).progress]).toEqual([1, 0]);
  });
});
