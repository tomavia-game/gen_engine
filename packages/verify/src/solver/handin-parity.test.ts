/**
 * Hand-ins in the solver and the sim agree (review of stream L, minor 3). The same small games run
 * through the sim (interactNpc, giveItem, the quest update) and the solver (Engine.talk, give, the
 * stage settling) step by step; after every step each quest's stage, each deliver stage's hand-ins
 * and the bag must be the same. A drift in either (tryDeliver / handedInLater in
 * packages/sim/src/logic/quests.ts, handIn / handed / handedLater in search.ts) fails here.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec, Quest } from "@gen/spec";
import { bareSpec, game, OPEN_TOP, world } from "@gen/sim/test-utils";
import { run } from "@gen/sim/testing";
import { spawnNpc } from "@gen/sim/spawn";
import { interactNpc } from "@gen/sim/logic/dialogue";
import { giveItem } from "@gen/sim/logic/items";
import type { Game } from "@gen/sim/game";
import { buildModel } from "./model";
import { Engine } from "./search";
import { S } from "./state";

type Obj = Quest["stages"][number]["objective"];
const st = (type: Obj["type"], ref: string, n = 1, to = ""): Quest["stages"][number] => ({ text: "Do it", objective: { type, ref, n, to } as Obj, then: [] });
const quest = (id: string, stages: Quest["stages"]): Quest => ({ id, title: id, desc: "", main: true, auto: true, rewards: [], next: "", stages } as Quest);
type Step = { give: string; n?: number } | { talk: string };
const ITEMS = ["letter_fen", "letter_sedge"];

function specOf(quests: Quest[]): GameSpec {
  return bareSpec("top", (s) => {
    s.quests = quests;
    s.dialogues = [];
    for (const n of s.npcs) { n.dialogue = ""; n.shop = []; }
    s.player.items = [];
  });
}

function simView(g: Game, spec: GameSpec) {
  return {
    stages: Object.fromEntries(spec.quests.map((q) => { const d = g.d.quests.find((x) => x.id === q.id)!; return [q.id, d.state === "done" ? q.stages.length : d.stage]; })),
    got: Object.fromEntries(spec.quests.flatMap((q) => Object.entries(g.d.quests.find((x) => x.id === q.id)!.got ?? {}).filter(([, v]) => v > 0).map(([i, v]) => [`${q.id}#${i}`, v]))),
    bag: Object.fromEntries(ITEMS.map((i) => [i, g.d.state.player.inventory[i] ?? 0])),
  };
}

function solverView(s: S, spec: GameSpec) {
  return {
    stages: Object.fromEntries(spec.quests.map((q) => [q.id, s.quests.get(q.id)!])),
    got: Object.fromEntries([...s.got].filter(([, v]) => v > 0)),
    bag: Object.fromEntries(ITEMS.map((i) => [i, s.count(i)])),
  };
}

function play(quests: Quest[], steps: Step[]): void {
  const spec = specOf(quests);
  const g = game(spec, world({ map: OPEN_TOP }, "top"));
  run(g, 2);
  const e = new Engine(buildModel(spec));
  const settle = (x: S): S => (e as unknown as { settleStages(s: S): S[] }).settleStages(x)[0]!;
  let s = new S();
  for (const q of spec.quests) s = e.startQuest(s, q.id)[0]!;
  s = settle(s);
  expect(solverView(s, spec)).toEqual(simView(g, spec));
  for (const step of steps) {
    if ("give" in step) {
      giveItem(g, step.give, step.n ?? 1);
      s = e.give(s, step.give, step.n ?? 1)[0]!;
    } else {
      const npc = spawnNpc(g, step.talk, g.player.x + 1, g.player.y)!;
      interactNpc(g, npc);
      npc.alive = false;
      s = e.talk(s, step.talk)[0]!;
    }
    run(g, 2);
    s = settle(s);
    expect(solverView(s, spec), JSON.stringify(step)).toEqual(simView(g, spec));
  }
}

describe("the solver hands items in as the sim does", () => {
  it("an early hand-in for the next deliver stage, which the find stage before it counts", () => {
    play([quest("q", [st("talk", "postmaster_ode"), st("collect", "letter_fen"), st("deliver", "letter_fen", 1, "baker_fen")])],
      [{ give: "letter_fen" }, { talk: "baker_fen" }, { talk: "postmaster_ode" }]);
  });

  it("an early hand-in for a deliver stage two ahead", () => {
    play([quest("q", [st("talk", "postmaster_ode"), st("talk", "hermit_sedge"), st("deliver", "letter_fen", 1, "baker_fen")])],
      [{ give: "letter_fen" }, { talk: "baker_fen" }, { talk: "postmaster_ode" }, { talk: "hermit_sedge" }]);
  });

  it("a find stage of two counts one handed in early and waits for the second", () => {
    play([quest("q", [st("talk", "postmaster_ode"), st("collect", "letter_fen", 2), st("deliver", "letter_fen", 2, "baker_fen")])],
      [{ give: "letter_fen" }, { talk: "baker_fen" }, { talk: "postmaster_ode" }, { give: "letter_fen" }, { talk: "baker_fen" }]);
  });

  it("an item handed in early for one quest is gone for another quest's find stage", () => {
    play([
      quest("q1", [st("talk", "postmaster_ode"), st("deliver", "letter_fen", 1, "baker_fen")]),
      quest("q2", [st("talk", "hermit_sedge"), st("collect", "letter_fen")]),
    ], [{ give: "letter_fen" }, { talk: "baker_fen" }, { talk: "hermit_sedge" }, { talk: "postmaster_ode" }]);
  });

  it("two deliver stages to two people: each takes its own item, early or current", () => {
    play([quest("q", [st("talk", "postmaster_ode"), st("deliver", "letter_sedge", 1, "hermit_sedge"), st("deliver", "letter_fen", 1, "baker_fen")])],
      [{ give: "letter_fen" }, { give: "letter_sedge" }, { talk: "baker_fen" }, { talk: "postmaster_ode" }, { talk: "hermit_sedge" }]);
  });
});
