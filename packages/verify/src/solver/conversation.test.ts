/**
 * A conversation's advance_quest belongs to the stage current when it opened, and never passes a
 * stage that must be played (#35): the solver models what the sim does, and the stored study
 * games advance one stage per greeting.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { Game } from "@gen/sim";
import { advanceDialogue, chooseDialogue, interactNpc } from "@gen/sim/logic/dialogue";
import { giveItem } from "@gen/sim/logic/items";
import { spawnNpc } from "@gen/sim/spawn";
import { run } from "@gen/sim/testing";
import { buildWorld } from "@gen/worldgen";
import { buildModel } from "./model";
import { search, trace } from "./search";
import { fixture, make } from "../testkit";

describe("solver: a conversation's advance_quest (#35)", () => {
  /** Lanternfox's route cut to: talk to Ode, then the boss; every line Fen says carries advance_quest. */
  function chatty(): GameSpec {
    const s = fixture("top_lanternfox");
    const route = s.quests.find((q) => q.id === "the_route")!;
    route.stages = [route.stages[0]!, route.stages[route.stages.length - 1]!];
    const fen = s.dialogues.find((d) => d.id === "fen_talk")!;
    for (const n of fen.nodes) n.do.push(make.action({ do: "advance_quest", ref: "the_route" }));
    return s;
  }

  it("talking to someone again never passes a boss stage", () => {
    const r = search(buildModel(chatty()));
    const wins = r.winning.filter((i) => r.nodes[i]!.s.won === 1);
    expect(wins.length).toBeGreaterThan(0);
    for (const w of wins) expect(trace(r.nodes, w)).toContain("defeat boss the_unread");
  });

  it("the talk stage of the person spoken to passes once; their greeting's advance_quest is spent", () => {
    const s = chatty();
    s.dialogues.find((d) => d.id === "ode_talk")!.nodes[0]!.do.push(make.action({ do: "advance_quest", ref: "the_route" }));
    // Fen says nothing that advances now: only Ode's greeting could.
    for (const n of s.dialogues.find((d) => d.id === "fen_talk")!.nodes) n.do = n.do.filter((a) => a.do !== "advance_quest");
    // A second talk stage after the first: a greeting passing two stages would skip it.
    const route = s.quests.find((q) => q.id === "the_route")!;
    route.stages.splice(1, 0, { ...route.stages[0]!, objective: { ...route.stages[0]!.objective, ref: "baker_fen" } });
    const r = search(buildModel(s));
    const fromStart = r.nodes.filter((n) => n.label === "talk to postmaster_ode" && r.nodes[n.parent]?.s.quests.get("the_route") === 0);
    expect(fromStart.length).toBeGreaterThan(0);
    for (const n of fromStart) expect(n.s.quests.get("the_route")).toBe(1);
    expect(r.winning.some((i) => r.nodes[i]!.s.won === 1)).toBe(true);
  });
});

/** The study bundles whose greeting passed two stages (docs/study/2026-12-14/bundles). */
const BUNDLES = ["drowned-archive", "pumpkin-watch", "hotel-heron"];
const ROOT = new URL("../../../../docs/study/2026-12-14/bundles/", import.meta.url);

function play(name: string): { g: Game; spec: GameSpec } {
  const b = JSON.parse(readFileSync(new URL(`${name}.json`, ROOT), "utf8")) as { spec: GameSpec; balance: Record<string, number> };
  const spec = b.spec;
  const g = new Game({ spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed, autostart: true, balance: b.balance });
  for (let i = 0; i < 600 && g.d.state.mode !== "playing"; i++) run(g, 1);
  expect(g.d.state.mode).toBe("playing");
  return { g, spec };
}

/** Talk to someone (spawned beside the player) and read the conversation to its end. */
function talk(g: Game, npcId: string): void {
  const npc = spawnNpc(g, npcId, g.player.x + 1, g.player.y)!;
  interactNpc(g, npc);
  for (let i = 0; i < 40 && g.d.dialogue; i++) {
    if (g.d.state.dialogue?.choices.length) chooseDialogue(g, Math.max(0, g.d.state.dialogue.choices.findIndex((c) => c.enabled)));
    else advanceDialogue(g);
  }
  npc.alive = false;
}

describe("stored games: talking to the first person advances exactly one stage (#35)", () => {
  for (const name of BUNDLES) {
    it(name, () => {
      const { g, spec } = play(name);
      const q = g.d.quests.find((x) => x.state === "active")!;
      const st = spec.quests.find((x) => x.id === q.id)!.stages[q.stage]!.objective;
      expect(st.type).toBe("talk");
      const before = q.stage;
      talk(g, st.ref);
      expect(q.stage).toBe(before + 1);
    });
  }
});

describe("stored game: the Fake Pearl handed to Mrs. Hale before its stage (#37)", () => {
  it("hotel-heron: the find and bring stages pass when the quest reaches them", () => {
    const { g } = play("hotel-heron");
    const q = g.d.quests.find((x) => x.id === "find_the_pearls")!;
    // The pearl found first, in Lady Vane's room, then Mrs. Hale spoken to: she takes it at once.
    giveItem(g, "fake_pearl", 1);
    talk(g, "mrs_hale");
    expect(g.d.state.player.inventory.fake_pearl ?? 0).toBe(0);
    expect(q.stage).toBe(1);
    giveItem(g, "torn_glove", 1);
    run(g, 2);
    talk(g, "lady_vane");
    // Find the Fake Pearl and bring it to Mrs. Hale both pass: the next stage is the ledger page.
    expect(q.stage).toBe(5);
  });
});
