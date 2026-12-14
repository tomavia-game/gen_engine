/**
 * A conversation's advance_quest belongs to the stage current when it opened (#35), and a
 * collect stage counts what was already handed in for a later stage of the quest (#37).
 */
import { describe, expect, it } from "vitest";
import type { Action, Dialogue, GameSpec, Quest } from "@gen/spec";
import type { Game } from "../game";
import { spawnNpc } from "../spawn";
import { run } from "../testing";
import { bareSpec, game, OPEN_TOP, world } from "../test-utils";
import { advanceDialogue, interactNpc } from "./dialogue";
import { giveItem } from "./items";
import { completeStage, tryDeliver } from "./quests";

const quest = (stages: Quest["stages"], extra: Partial<Quest> = {}): Quest => ({
  id: "q", title: "Q", desc: "", main: true, auto: true, rewards: [], next: "", stages, ...extra,
});
type Obj = Quest["stages"][number]["objective"];
const stage = (o: Omit<Obj, "to"> & { to?: string }): Quest["stages"][number] => ({ text: "Do it", objective: { to: "", ...o } as Obj, then: [] });
const act = (d: string, ref: string): Action => ({ do: d, ref, text: "", n: 0 } as Action);
const qd = (g: Game) => g.d.quests.find((q) => q.id === "q")!;

/** Ode's conversation: two nodes, each with its own actions. */
function odeTalk(first: Action[], second: Action[] = []): Dialogue {
  return {
    id: "ode_talk",
    starts: [{ node: "a", if: [] }],
    nodes: [
      { id: "a", who: "postmaster_ode", text: "Go and see.", do: first, choices: [], next: "b" },
      { id: "b", who: "postmaster_ode", text: "Off you go.", do: second, choices: [], next: "end" },
    ],
  } as unknown as Dialogue;
}

function setup(quests: Quest[], dlg: Dialogue): Game {
  const spec: GameSpec = bareSpec("top", (s) => {
    s.quests = quests;
    s.dialogues = [dlg];
    s.player.items = [];
  });
  const g = game(spec, world({ map: OPEN_TOP }, "top"));
  run(g, 2);
  return g;
}

/** Talk to Ode and read the conversation to its end. */
function talkToOde(g: Game): void {
  const e = spawnNpc(g, "postmaster_ode", g.player.x + 1, g.player.y)!;
  interactNpc(g, e);
  for (let i = 0; i < 5 && g.d.dialogue; i++) advanceDialogue(g);
  expect(g.d.dialogue).toBeNull();
  e.alive = false;
}

describe("a conversation's advance_quest passes the stage current when it opened, once (#35)", () => {
  it("talking to the person a talk stage names passes that stage only, not the boss after it", () => {
    const g = setup([quest([stage({ type: "talk", ref: "postmaster_ode", n: 1 }), stage({ type: "defeat", ref: "the_unread", n: 1 })])],
      odeTalk([act("advance_quest", "q")]));
    talkToOde(g);
    expect(qd(g).state).toBe("active");
    expect(qd(g).stage).toBe(1);
  });

  it("talking again during a survive stage does not pass it", () => {
    const g = setup([quest([stage({ type: "talk", ref: "postmaster_ode", n: 1 }), stage({ type: "survive", ref: "", n: 30 }), stage({ type: "talk", ref: "baker_fen", n: 1 })])],
      odeTalk([act("advance_quest", "q")]));
    talkToOde(g);
    expect(qd(g).stage).toBe(1);
    talkToOde(g);
    expect(qd(g).stage).toBe(1);
    expect(qd(g).state).toBe("active");
  });

  it("a conversation with someone no stage names still passes a collect stage current at open, once per conversation", () => {
    const g = setup([quest([
      stage({ type: "collect", ref: "letter_fen", n: 1 }),
      stage({ type: "collect", ref: "letter_sedge", n: 1 }),
      stage({ type: "collect", ref: "letter_miller", n: 1 }),
    ])], odeTalk([act("advance_quest", "q")], [act("advance_quest", "q")]));
    talkToOde(g);
    expect(qd(g).stage).toBe(1);
    talkToOde(g);
    expect(qd(g).stage).toBe(2);
  });

  it("a quest started in the conversation whose talk stage passes at once does not also lose its next stage", () => {
    const g = setup([quest([stage({ type: "talk", ref: "postmaster_ode", n: 1 }), stage({ type: "collect", ref: "letter_fen", n: 1 })], { auto: false })],
      odeTalk([act("start_quest", "q"), act("advance_quest", "q")]));
    talkToOde(g);
    expect(qd(g).state).toBe("active");
    expect(qd(g).stage).toBe(1);
  });

  it("a quest started in the conversation at a stage the talk does not pass is advanced once", () => {
    const g = setup([quest([
      stage({ type: "collect", ref: "letter_fen", n: 1 }),
      stage({ type: "collect", ref: "letter_sedge", n: 1 }),
      stage({ type: "collect", ref: "letter_miller", n: 1 }),
    ], { auto: false })], odeTalk([act("start_quest", "q"), act("advance_quest", "q")], [act("advance_quest", "q")]));
    talkToOde(g);
    expect(qd(g).stage).toBe(1);
  });
});

describe("an early hand-in counts toward the find stage before it (#37)", () => {
  it("collect X, deliver X: X handed over while an earlier stage is current; both stages pass when reached", () => {
    const g = setup([quest([
      stage({ type: "talk", ref: "postmaster_ode", n: 1 }),
      stage({ type: "collect", ref: "letter_fen", n: 1 }),
      stage({ type: "deliver", ref: "letter_fen", to: "baker_fen", n: 1 }),
    ])], odeTalk([]));
    giveItem(g, "letter_fen", 1);
    tryDeliver(g, "baker_fen");
    expect(g.state.player.inventory.letter_fen ?? 0).toBe(0);
    expect(qd(g).stage).toBe(0);
    talkToOde(g);
    expect(qd(g).state).toBe("done");
  });

  it("an early hand-in of one of two counts as one: the find stage still asks for the second", () => {
    const g = setup([quest([
      stage({ type: "talk", ref: "postmaster_ode", n: 1 }),
      stage({ type: "collect", ref: "letter_fen", n: 2 }),
      stage({ type: "deliver", ref: "letter_fen", to: "baker_fen", n: 2 }),
    ])], odeTalk([]));
    giveItem(g, "letter_fen", 1);
    tryDeliver(g, "baker_fen");
    talkToOde(g);
    expect(qd(g).stage).toBe(1);
    expect(qd(g).progress).toBe(1);
    giveItem(g, "letter_fen", 1);
    run(g, 2);
    expect(qd(g).stage).toBe(2);
    tryDeliver(g, "baker_fen");
    expect(qd(g).state).toBe("done");
  });

  it("meeting the person hands the item in before their conversation opens, so a node that would take it never runs", () => {
    // Round B's detective hotel: Lucy's "broken" node takes the Pawn Ticket when the player holds it.
    const dlg = {
      id: "ode_talk",
      starts: [{ node: "broken", if: [{ test: "has_item", ref: "letter_fen", op: "ge", n: 1 }] }, { node: "a", if: [] }],
      nodes: [
        { id: "broken", who: "postmaster_ode", text: "That is mine.", do: [act("take_item", "letter_fen"), act("set_flag", "ode_broken")], choices: [], next: "end" },
        { id: "a", who: "postmaster_ode", text: "Go and see.", do: [], choices: [], next: "end" },
      ],
    } as unknown as Dialogue;
    (dlg.nodes[0]!.do[0] as { n: number }).n = 1;
    const g = setup([quest([
      stage({ type: "defeat", ref: "the_unread", n: 1 }),
      stage({ type: "collect", ref: "letter_fen", n: 1 }),
      stage({ type: "deliver", ref: "letter_fen", to: "postmaster_ode", n: 1 }),
    ])], dlg);
    giveItem(g, "letter_fen", 1);
    talkToOde(g);
    expect(g.state.player.inventory.letter_fen ?? 0).toBe(0);
    expect(qd(g).got?.[2]).toBe(1);
    expect(g.d.state.flags.ode_broken ?? false).toBe(false);
    completeStage(g, "q");
    run(g, 2);
    expect(qd(g).state).toBe("done");
  });
});
